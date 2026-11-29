"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Cloud, WifiOff } from "@/components/ui/Icons";
import { OFFLINE_SYNC_EVENT, dismissConflict, offlineState, syncOfflineQueue, type OfflineSyncState } from "@/lib/offline/admin-sync";
import { listConflicts, type ConflictRecord } from "@/lib/offline/db";

const IDLE: OfflineSyncState = { status: "idle", pending: 0, conflicts: 0, applied: 0, failed: 0 };

export default function OfflineSyncStatus() {
  const [state, setState] = useState<OfflineSyncState>(IDLE);
  const [online, setOnline] = useState(true);
  const [open, setOpen] = useState(false);
  const [conflicts, setConflicts] = useState<ConflictRecord[]>([]);

  useEffect(() => {
    let active = true;
    const refresh = async () => {
      const next = await offlineState();
      const rows = await listConflicts().catch(() => []);
      if (!active) return;
      setState(next);
      setConflicts(rows);
    };
    const onEvent = () => void refresh();
    const onOnline = () => {
      setOnline(true);
      void syncOfflineQueue().then(() => refresh());
    };
    const onOffline = () => {
      setOnline(false);
      void refresh();
    };
    setOnline(navigator.onLine);
    void refresh();
    if (navigator.onLine) void syncOfflineQueue().then(() => refresh());
    window.addEventListener(OFFLINE_SYNC_EVENT, onEvent);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    const timer = window.setInterval(() => {
      if (navigator.onLine) void syncOfflineQueue().then(() => refresh());
    }, 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
      window.removeEventListener(OFFLINE_SYNC_EVENT, onEvent);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
    };
  }, []);

  if (state.status === "idle" && !conflicts.length && online) return null;

  const label = !online
    ? `Offline${state.pending ? ` · ${state.pending} saved` : ""}`
    : state.status === "syncing"
      ? "Syncing…"
      : state.status === "synced"
        ? `Synced · ${state.applied}`
        : state.pending
          ? `${state.pending} saved change${state.pending === 1 ? "" : "s"}`
          : state.message
            ? "Sync paused"
            : "Offline ready";

  return (
    <div className="offsync">
      <button
        type="button"
        className={`offsync-badge${!online ? " is-offline" : ""}${state.status === "synced" ? " is-synced" : ""}`}
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
      >
        {!online ? <WifiOff size={15} /> : <Cloud size={15} />}
        <span>{label}</span>
        {state.conflicts > 0 && <span className="offsync-count">{state.conflicts}</span>}
      </button>
      {open && (
        <div className="offsync-panel" role="dialog" aria-label="Offline sync">
          <div className="offsync-panel-head">
            <strong>Offline sync</strong>
            <button type="button" className="adm-icon-btn" onClick={() => setOpen(false)} aria-label="Close">
              ×
            </button>
          </div>
          <p>
            {!online
              ? "Edits are saved on this device and will be sent when the connection returns."
              : state.message || `${state.pending} change${state.pending === 1 ? "" : "s"} waiting to sync.`}
          </p>
          {online && state.pending > 0 && state.status !== "syncing" && (
            <button type="button" className="button button-primary button-sm" onClick={() => void syncOfflineQueue()}>
              Sync now
            </button>
          )}
          {conflicts.length > 0 && (
            <div className="offsync-conflicts">
              <p className="offsync-conflicts-title">
                <AlertCircle size={14} /> Review overwritten changes
              </p>
              {conflicts.map((conflict) => (
                <div key={conflict.id} className="offsync-conflict">
                  <div>
                    <strong>{conflict.label}</strong>
                    <small>
                      {conflict.baseVersion && conflict.serverVersion ? `${conflict.baseVersion} → ${conflict.serverVersion}` : conflict.path}
                    </small>
                  </div>
                  <button
                    type="button"
                    className="button button-secondary button-sm"
                    onClick={() => void dismissConflict(conflict.id).then(() => setConflicts((rows) => rows.filter((row) => row.id !== conflict.id)))}
                  >
                    Dismiss
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
