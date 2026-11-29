import {
  enqueueMutation,
  getCachedResponse,
  listConflicts,
  listMutations,
  logConflict,
  offlineId,
  putCachedResponse,
  removeConflict,
  removeMutation,
  updateMutation,
  type ConflictRecord,
  type QueuedMutation,
  type SerializedBody,
} from "./db";

export const OFFLINE_SYNC_EVENT = "offline:sync";

export type OfflineSyncState = {
  status: "idle" | "queued" | "syncing" | "synced" | "error";
  pending: number;
  conflicts: number;
  applied: number;
  failed: number;
  message?: string;
};

const CONTENT = /^(profile|resume|booking\/settings|projects|labs|experience|skills|education|certifications|social-links|contact-subjects|meeting-types)(\/|$)/;
const SINGLETONS = new Set(["profile", "resume", "booking/settings"]);

let syncing: Promise<OfflineSyncState> | null = null;

function emit(state: OfflineSyncState) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent(OFFLINE_SYNC_EVENT, { detail: state }));
}

export async function offlineState(message?: string): Promise<OfflineSyncState> {
  try {
    const [pending, conflicts] = await Promise.all([listMutations(), listConflicts()]);
    return {
      status: message ? "error" : pending.length ? "queued" : "idle",
      pending: pending.length,
      conflicts: conflicts.length,
      applied: 0,
      failed: 0,
      message,
    };
  } catch {
    return { status: "idle", pending: 0, conflicts: 0, applied: 0, failed: 0 };
  }
}

export function isOffline() {
  return typeof navigator !== "undefined" && !navigator.onLine;
}

export function isCacheableGet(path: string) {
  return CONTENT.test(path) && !path.startsWith("resume/import") && !path.includes("preview");
}

export function isQueueable(path: string, method: string) {
  if (!CONTENT.test(path)) return false;
  const verb = method.toUpperCase();
  if (verb === "POST" && path.endsWith("/reorder")) return true;
  if (verb === "PUT" && SINGLETONS.has(path)) return true;
  if (verb === "PATCH" && /^[^/]+\/\d+$/.test(path)) return true;
  return false;
}

export function getPath(path: string) {
  if (path.endsWith("/reorder")) return path.slice(0, -"/reorder".length);
  if (SINGLETONS.has(path)) return path;
  const match = path.match(/^([^/]+\/\d+)$/);
  return match ? match[1] : path;
}

function versionOf(data: unknown): string | undefined {
  if (!data || typeof data !== "object") return undefined;
  const value = (data as Record<string, unknown>).updated_at;
  return typeof value === "string" ? value : undefined;
}

function serializeBody(body: unknown): SerializedBody | null {
  if (body === undefined) return null;
  if (typeof FormData !== "undefined" && body instanceof FormData) {
    return { kind: "form", entries: Array.from(body.entries()) as [string, string | Blob][] };
  }
  return { kind: "json", value: body };
}

function deserializeBody(body: SerializedBody | null): BodyInit | undefined {
  if (!body) return undefined;
  if (body.kind === "form") {
    const form = new FormData();
    body.entries.forEach(([key, value]) => form.append(key, value));
    return form;
  }
  return JSON.stringify(body.value);
}

function bodyFields(body: SerializedBody | null): Record<string, unknown> {
  if (!body || body.kind !== "json" || !body.value || typeof body.value !== "object") return {};
  return body.value as Record<string, unknown>;
}

function labelFor(path: string, method: string) {
  const name = path.split("/")[0].replace(/-/g, " ");
  const action = method === "PATCH" || method === "PUT" ? "Edit" : method === "DELETE" ? "Delete" : "Update";
  return `${action} ${name}`;
}

export async function queueOfflineMutation(path: string, method: string, body: unknown, baseSnapshot?: unknown): Promise<unknown> {
  const entry: QueuedMutation = {
    id: offlineId("op"),
    key: offlineId("idem"),
    method: method.toUpperCase(),
    path,
    body: serializeBody(body),
    label: labelFor(path, method),
    createdAt: Date.now(),
    attempts: 0,
    baseSnapshot,
  };
  await enqueueMutation(entry);
  emit(await offlineState());
  return optimisticResult(entry);
}

function optimisticResult(entry: QueuedMutation): unknown {
  if (entry.method === "POST" && entry.path.endsWith("/reorder")) {
    return Array.isArray(entry.baseSnapshot) ? entry.baseSnapshot : [];
  }
  if (entry.body?.kind === "json") {
    const base =
      entry.baseSnapshot && typeof entry.baseSnapshot === "object" && !Array.isArray(entry.baseSnapshot)
        ? (entry.baseSnapshot as Record<string, unknown>)
        : {};
    return { ...base, ...(entry.body.value as Record<string, unknown>), offline: true };
  }
  return { offline: true };
}

async function fetchCurrent(path: string): Promise<unknown | null> {
  try {
    const res = await fetch(`/admin-api/${path}`, { cache: "no-store", headers: { Accept: "application/json" } });
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

async function recordConflict(entry: QueuedMutation, current: unknown) {
  if (!current || typeof current !== "object" || !entry.baseSnapshot || typeof entry.baseSnapshot !== "object") return;
  const base = entry.baseSnapshot as Record<string, unknown>;
  const fields = Object.keys(bodyFields(entry.body));
  const changed = Object.keys(base).some((key) => !fields.includes(key) && JSON.stringify(base[key]) !== JSON.stringify((current as Record<string, unknown>)[key]));
  if (!changed) return;
  const conflict: ConflictRecord = {
    id: offlineId("conflict"),
    path: entry.path,
    label: entry.label,
    baseVersion: versionOf(entry.baseSnapshot),
    serverVersion: versionOf(current),
    baseSnapshot: entry.baseSnapshot,
    serverSnapshot: current,
    resolvedAt: Date.now(),
  };
  await logConflict(conflict);
}

async function rememberResponse(entry: QueuedMutation, data: unknown) {
  if (!data || typeof data !== "object" || Array.isArray(data)) return;
  await putCachedResponse({
    key: getPath(entry.path),
    data,
    version: versionOf(data),
    savedAt: Date.now(),
  });
}

export function syncOfflineQueue(): Promise<OfflineSyncState> {
  if (syncing) return syncing;
  syncing = runSync().finally(() => {
    syncing = null;
  });
  return syncing;
}

async function runSync(): Promise<OfflineSyncState> {
  const state: OfflineSyncState = { status: "syncing", pending: 0, conflicts: 0, applied: 0, failed: 0 };
  if (isOffline()) return { ...state, status: "idle", message: "Waiting for a connection." };
  const queue = await listMutations();
  state.pending = queue.length;
  emit(state);
  if (!queue.length) {
    const fresh = await offlineState();
    emit(fresh);
    return fresh;
  }

  const collections = new Set<string>();
  for (const entry of queue) {
    collections.add(getPath(entry.path));
    try {
      if (entry.method === "PATCH" || entry.method === "PUT") {
        const current = await fetchCurrent(entry.path);
        const before = (await listConflicts()).length;
        await recordConflict(entry, current);
        if ((await listConflicts()).length > before) state.conflicts += 1;
      }
      const headers: Record<string, string> = { Accept: "application/json", "Idempotency-Key": entry.key };
      if (entry.body?.kind === "json") headers["Content-Type"] = "application/json";
      const res = await fetch(`/admin-api/${entry.path}`, {
        method: entry.method,
        headers,
        body: deserializeBody(entry.body),
        cache: "no-store",
      });
      if (res.status === 401) {
        window.dispatchEvent(new Event("admin:session-expired"));
        state.message = "Sign in again to sync your changes.";
        break;
      }
      if (!res.ok) {
        entry.attempts += 1;
        entry.lastError = `${res.status} ${res.statusText}`.trim();
        await updateMutation(entry);
        state.message = `Some changes could not be synced (${res.status}).`;
        break;
      }
      const data = res.status === 204 ? null : await res.json().catch(() => null);
      await rememberResponse(entry, data);
      await removeMutation(entry.id);
      state.applied += 1;
      emit(state);
    } catch (error) {
      entry.attempts += 1;
      entry.lastError = error instanceof Error ? error.message : "Connection lost";
      await updateMutation(entry);
      state.message = "Connection lost. Your changes are saved and will sync later.";
      break;
    }
  }

  for (const path of collections) {
    if (path.includes("/")) continue;
    const res = await fetch(`/admin-api/${path}`, { cache: "no-store" }).catch(() => null);
    if (res?.ok) {
      const data = await res.json().catch(() => null);
      if (data) await putCachedResponse({ key: path, data, savedAt: Date.now() });
    }
  }

  const final = await offlineState(state.message);
  emit({ ...final, status: state.applied || state.conflicts ? "synced" : final.status, applied: state.applied, conflicts: state.conflicts });
  return { ...final, status: state.applied || state.conflicts ? "synced" : final.status, applied: state.applied, conflicts: state.conflicts };
}

export async function dismissConflict(id: string) {
  await removeConflict(id);
  emit(await offlineState());
}
