"use client";

import { type MouseEvent, useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, BarChart, Clock, Globe, InboxIcon, MapPin, Search, Trash, XIcon, Zap } from "@/components/ui/Icons";
import { Markdown } from "@/components/site/assistant/markdown";
import { adminFetch, type ApiError } from "@/lib/admin/client";
import { type LiveStatus, useLiveSocket } from "@/lib/admin/useLiveSocket";
import { countryName, flag } from "./analytics/format";
import { useFeedback } from "./Feedback";

/** Approximate, from the visitor's connection (never an IP address). Empty when unknown. */
type Place = { country_code: string; country: string; city: string };

type Outcome = "answered" | "truncated" | "declined" | "error";

type Summary = {
  days: number;
  questions: number;
  conversations: number;
  answered: number;
  declined: number;
  truncated: number;
  errors: number;
  avg_duration_ms: number;
  input_tokens: number;
  output_tokens: number;
  per_day: { day: string; questions: number }[];
  countries: { country_code: string; country: string; questions: number }[];
};

type Conversation = Place & {
  key: string;
  first_question: string;
  last_question: string;
  questions: number;
  issues: number;
  outcome: Outcome;
  started_at: string;
  last_at: string;
};

type Exchange = Place & {
  id: number;
  question: string;
  answer: string;
  outcome: Outcome;
  model: string;
  input_tokens: number | null;
  output_tokens: number | null;
  duration_ms: number | null;
  created_at: string;
};

type Page = { count: number; page: number; page_size: number; results: Conversation[] };

const PERIODS = [7, 30, 90, 365] as const;

const OUTCOMES: Record<Outcome, { label: string; tone: string }> = {
  answered: { label: "Answered", tone: "is-live" },
  truncated: { label: "Cut off", tone: "is-warn" },
  declined: { label: "Declined", tone: "is-warn" },
  error: { label: "Error", tone: "is-error" },
};

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });
const shortDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "short" });
const time = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" });
const seconds = (ms: number | null) => (ms == null ? "–" : `${(ms / 1000).toFixed(1)} s`);
const percent = (part: number, whole: number) => (whole ? `${Math.round((part / whole) * 100)}%` : "–");
const compact = (n: number) => new Intl.NumberFormat(undefined, { notation: "compact" }).format(n);

function OutcomeBadge({ outcome }: { outcome: Outcome }) {
  const { label, tone } = OUTCOMES[outcome];
  return <span className={`adm-badge ${tone}`}>{label}</span>;
}

const placeName = (p: Place) => [p.city, p.country || (p.country_code && countryName(p.country_code))].filter(Boolean).join(", ");

/** Flag and "City, Country" for where a chat came from. */
function Location({ place, compact = false }: { place: Place; compact?: boolean }) {
  const name = placeName(place);
  if (!name) return compact ? null : <span className="adm-chat-place is-unknown">Location unknown</span>;
  return (
    <span className="adm-chat-place" title={`Approximate location: ${name}`}>
      <span aria-hidden="true">{flag(place.country_code)}</span>
      <span>{name}</span>
    </span>
  );
}

/** The countries most questions came from; click one to show only its conversations. */
function Countries({ summary, active, onPick }: { summary: Summary; active: string; onPick: (code: string) => void }) {
  const total = summary.countries.reduce((n, c) => n + c.questions, 0);
  return (
    <section className="adm-card adm-chat-countries" aria-labelledby="adm-chat-countries-title">
      <h2 id="adm-chat-countries-title">
        <Globe size={15} /> Top countries
      </h2>
      {summary.countries.length === 0 ? (
        <p className="adm-muted">No locations yet.</p>
      ) : (
        <ul>
          {summary.countries.map((c) => {
            const id = c.country_code || c.country; // older widgets sent only the country name
            return (
              <li key={id}>
                <button type="button" className={id === active ? "is-active" : undefined} aria-pressed={id === active} onClick={() => onPick(id === active ? "" : id)}>
                  <span aria-hidden="true">{flag(c.country_code)}</span>
                  <span className="adm-chat-country-name">{c.country || countryName(c.country_code)}</span>
                  <span className="adm-chat-country-count">{c.questions}</span>
                  <span className="adm-chat-country-bar" style={{ width: `${(c.questions / Math.max(total, 1)) * 100}%` }} aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** Questions per day as a small bar chart, with the numbers available to screen readers. */
function Activity({ summary }: { summary: Summary }) {
  const max = Math.max(1, ...summary.per_day.map((d) => d.questions));
  if (!summary.per_day.length) return null;
  return (
    <figure className="adm-card adm-chat-activity">
      <figcaption>Questions per day</figcaption>
      <ol aria-label="Questions per day">
        {summary.per_day.map((d) => (
          <li key={d.day} title={`${shortDate(d.day)}: ${d.questions}`}>
            <span style={{ height: `${Math.max(6, (d.questions / max) * 100)}%` }} aria-hidden="true" />
            <span className="visually-hidden">
              {shortDate(d.day)}: {d.questions} question{d.questions === 1 ? "" : "s"}
            </span>
          </li>
        ))}
      </ol>
    </figure>
  );
}

/** Whether new chats appear on their own, and how many arrived while the page was open. */
function LiveBadge({ status, fresh }: { status: LiveStatus; fresh: number }) {
  const text = status === "live" ? (fresh ? `Live · ${fresh} new` : "Live") : status === "connecting" ? "Connecting…" : "Offline · checking every 30 s";
  return (
    <span className={`adm-chat-live is-${status}`} role="status" title="New questions appear here as visitors ask them">
      <span className="adm-chat-live-dot" aria-hidden="true" />
      {text}
    </span>
  );
}

const FALLBACK_POLL_MS = 30_000;
const FRESH_MS = 8_000;

/**
 * What visitors asked the site's AI assistant: totals for a period, conversations grouped by chat
 * session (search, issues filter, pages), and the full transcript of the open conversation.
 */
export default function ChatLogs() {
  const { toast, confirm } = useFeedback();
  const [days, setDays] = useState<number>(30);
  const [filter, setFilter] = useState<"all" | "issues">("all");
  const [country, setCountry] = useState("");
  const [query, setQuery] = useState("");
  const [search, setSearch] = useState("");
  const [summary, setSummary] = useState<Summary | null>(null);
  const [page, setPage] = useState<Page | null>(null);
  const [items, setItems] = useState<Conversation[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [exchanges, setExchanges] = useState<Exchange[] | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const [arrived, setArrived] = useState(0);

  // Wait for a pause in typing before searching.
  useEffect(() => {
    const id = window.setTimeout(() => setSearch(query.trim()), 300);
    return () => window.clearTimeout(id);
  }, [query]);

  const load = useCallback(
    async (pageNumber: number) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ days: String(days), page: String(pageNumber) });
        if (search) params.set("q", search);
        if (filter === "issues") params.set("outcome", "issues");
        if (country) params.set("country", country);
        const [nextSummary, nextPage] = await Promise.all([
          pageNumber === 1 ? adminFetch<Summary>(`assistant/summary/?days=${days}`) : Promise.resolve(null),
          adminFetch<Page>(`assistant/conversations/?${params}`),
        ]);
        if (nextSummary) setSummary(nextSummary);
        setPage(nextPage);
        setItems((prev) => (pageNumber === 1 ? nextPage.results : [...prev, ...nextPage.results]));
        setError("");
      } catch (e) {
        setError((e as ApiError).message);
      } finally {
        setLoading(false);
      }
    },
    [days, search, filter, country],
  );

  useEffect(() => {
    void load(1);
  }, [load]);

  // ---------- real time ----------
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  const loadTranscript = useCallback(async (key: string) => {
    const data = await adminFetch<{ exchanges: Exchange[] }>(`assistant/conversations/${encodeURIComponent(key)}/`);
    if (selectedRef.current === key) setExchanges(data.exchanges);
  }, []);

  /** Reload totals and the newest conversations without a spinner, keeping pages already shown. */
  const refresh = useCallback(async () => {
    const params = new URLSearchParams({ days: String(days), page: "1" });
    if (search) params.set("q", search);
    if (filter === "issues") params.set("outcome", "issues");
    if (country) params.set("country", country);
    try {
      const [nextSummary, first] = await Promise.all([
        adminFetch<Summary>(`assistant/summary/?days=${days}`),
        adminFetch<Page>(`assistant/conversations/?${params}`),
      ]);
      setSummary(nextSummary);
      setPage((prev) => (prev && prev.page > 1 ? { ...prev, count: first.count } : first));
      setItems((prev) => {
        const top = new Set(first.results.map((c) => c.key));
        return [...first.results, ...prev.filter((c) => !top.has(c.key))];
      });
    } catch {
      // The next event or poll tries again; a live update must never interrupt reading.
    }
  }, [days, search, filter, country]);

  const pending = useRef<{ keys: Set<string>; timer?: number }>({ keys: new Set() });
  const status = useLiveSocket((message) => {
    if (message.type !== "chat" || typeof message.key !== "string") return;
    const batch = pending.current;
    batch.keys.add(message.key);
    window.clearTimeout(batch.timer);
    // Several answers can land at once: wait a moment, then refresh once for all of them.
    batch.timer = window.setTimeout(() => {
      const keys = [...batch.keys];
      batch.keys = new Set();
      void refresh();
      setArrived((n) => n + keys.length);
      setFresh((prev) => new Set([...prev, ...keys]));
      window.setTimeout(() => setFresh((prev) => new Set([...prev].filter((k) => !keys.includes(k)))), FRESH_MS);
      const open = selectedRef.current;
      if (open && keys.includes(open)) void loadTranscript(open).catch(() => undefined);
    }, 400);
  });

  useEffect(() => () => window.clearTimeout(pending.current.timer), []);

  // Without the live connection, check for new chats now and then while the page is on screen.
  useEffect(() => {
    if (status === "live") return;
    const id = window.setInterval(() => {
      if (document.visibilityState !== "visible") return;
      void refresh();
      const open = selectedRef.current;
      if (open) void loadTranscript(open).catch(() => undefined);
    }, FALLBACK_POLL_MS);
    return () => window.clearInterval(id);
  }, [status, refresh, loadTranscript]);

  useEffect(() => {
    if (!selected) return setExchanges(null);
    let active = true;
    setExchanges(null);
    adminFetch<{ exchanges: Exchange[] }>(`assistant/conversations/${encodeURIComponent(selected)}/`)
      .then((data) => active && setExchanges(data.exchanges))
      .catch((e: ApiError) => active && toast(e.message, "error"));
    return () => {
      active = false;
    };
  }, [selected, toast]);

  async function remove(conversation: Conversation) {
    const ok = await confirm({
      title: "Delete this conversation?",
      message: `All ${conversation.questions} question${conversation.questions === 1 ? "" : "s"} and answers will be removed.`,
      confirmLabel: "Delete",
      danger: true,
    });
    if (!ok) return;
    try {
      await adminFetch(`assistant/conversations/${encodeURIComponent(conversation.key)}/`, { method: "DELETE" });
      setItems((all) => all.filter((c) => c.key !== conversation.key));
      setSelected(null);
      toast("Conversation deleted.");
      void load(1);
    } catch (e) {
      toast((e as ApiError).message, "error");
    }
  }

  async function removeAll() {
    const ok = await confirm({
      title: "Delete all AI chat logs?",
      message: "Every question and answer ever logged, from all periods, will be removed. This can't be undone.",
      confirmLabel: "Delete all",
      danger: true,
    });
    if (!ok) return;
    try {
      const { deleted } = await adminFetch<{ deleted: number }>("assistant/conversations/", { method: "DELETE" });
      setItems([]);
      setSelected(null);
      toast(`Deleted ${deleted} chat log${deleted === 1 ? "" : "s"}.`);
      void load(1);
    } catch (e) {
      toast((e as ApiError).message, "error");
    }
  }

  // Links in answers point at the public site: open them in a new tab, never leave the dashboard.
  function openLinksInNewTab(e: MouseEvent<HTMLElement>) {
    const link = (e.target as HTMLElement).closest("a");
    if (!link) return;
    e.preventDefault();
    window.open(link.href, "_blank", "noopener,noreferrer");
  }

  const current = items.find((c) => c.key === selected) ?? null;
  const issues = summary ? summary.declined + summary.truncated + summary.errors : 0;
  const more = page ? page.page * page.page_size < page.count : false;
  const countryLabel = country.length === 2 ? countryName(country) : country; // a code, or a name

  return (
    <>
      <header className="adm-page-head">
        <div>
          <h1>
            AI chats <LiveBadge status={status} fresh={arrived} />
          </h1>
          <p>
            What visitors asked &ldquo;Ask Merci&rsquo;s AI&rdquo;, how it answered and roughly where they were. Locations are
            approximate, from the connection; no IP address is stored.
          </p>
        </div>
        <div className="adm-page-actions">
          <div className="adm-segmented" role="tablist" aria-label="Period">
            {PERIODS.map((d) => (
              <button key={d} type="button" role="tab" aria-selected={days === d} onClick={() => setDays(d)}>
                {d === 365 ? "1 year" : `${d} days`}
              </button>
            ))}
          </div>
          <button type="button" className="button button-secondary button-sm adm-text-danger" onClick={removeAll}>
            <Trash size={15} /> Delete all
          </button>
        </div>
      </header>

      {error && <div className="adm-alert is-error">{error}</div>}

      <div className="adm-card adm-kpis adm-chat-kpis">
        <div className="adm-kpi">
          <span className="adm-kpi-label">
            <InboxIcon size={15} /> Conversations
          </span>
          <strong>{summary?.conversations ?? "–"}</strong>
          <span className="adm-kpi-note">{summary ? `${summary.questions} question${summary.questions === 1 ? "" : "s"}` : " "}</span>
        </div>
        <div className="adm-kpi">
          <span className="adm-kpi-label">
            <BarChart size={15} /> Answered
          </span>
          <strong>{summary ? percent(summary.answered, summary.questions) : "–"}</strong>
          <span className="adm-kpi-note">{summary ? `${summary.answered} of ${summary.questions}` : " "}</span>
        </div>
        <div className={`adm-kpi${issues ? " is-highlight" : ""}`}>
          <span className="adm-kpi-label">
            <AlertCircle size={15} /> Needs a look
          </span>
          <strong>{summary ? issues : "–"}</strong>
          <span className="adm-kpi-note">
            {summary ? `${summary.declined} declined · ${summary.truncated} cut off · ${summary.errors} error${summary.errors === 1 ? "" : "s"}` : " "}
          </span>
        </div>
        <div className="adm-kpi">
          <span className="adm-kpi-label">
            <Clock size={15} /> Average answer
          </span>
          <strong>{summary ? seconds(summary.avg_duration_ms) : "–"}</strong>
          <span className="adm-kpi-note">
            <Zap size={12} /> {summary ? `${compact(summary.input_tokens + summary.output_tokens)} tokens` : " "}
          </span>
        </div>
      </div>

      {summary && (
        <div className="adm-chat-insights">
          <Activity summary={summary} />
          <Countries summary={summary} active={country} onPick={setCountry} />
        </div>
      )}

      <div className="adm-list-toolbar adm-chat-toolbar">
        <label className="adm-search">
          <Search size={16} />
          <input
            type="search"
            placeholder="Search questions and answers"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            aria-label="Search questions and answers"
          />
        </label>
        <div className="adm-segmented" role="tablist" aria-label="Show">
          <button type="button" role="tab" aria-selected={filter === "all"} onClick={() => setFilter("all")}>
            All
          </button>
          <button type="button" role="tab" aria-selected={filter === "issues"} onClick={() => setFilter("issues")}>
            Needs a look {issues > 0 && <span className="adm-nav-badge">{issues}</span>}
          </button>
        </div>
        {country && (
          <button type="button" className="adm-chat-chip" onClick={() => setCountry("")} aria-label={`Stop filtering by ${countryLabel}`}>
            <span aria-hidden="true">{flag(country)}</span> {countryLabel} <XIcon size={13} />
          </button>
        )}
      </div>

      <div className="adm-card adm-inbox">
        <div className="adm-inbox-list">
          <ul aria-label="Conversations">
            {!page && !error && <li className="adm-muted adm-inbox-empty">Loading…</li>}
            {page && items.length === 0 && (
              <li className="adm-inbox-empty">
                <InboxIcon size={28} />
                <span>{search || filter === "issues" || country ? "No conversations match." : "No questions in this period yet."}</span>
              </li>
            )}
            {items.map((c) => (
              <li key={c.key}>
                <button
                  type="button"
                  className={`adm-inbox-item${c.key === selected ? " is-active" : ""}${fresh.has(c.key) ? " is-fresh" : ""}`}
                  onClick={() => setSelected(c.key)}
                  aria-current={c.key === selected ? "true" : undefined}
                >
                  <span className="adm-inbox-top">
                    <strong>
                      {c.questions} question{c.questions === 1 ? "" : "s"}
                      {fresh.has(c.key) && <span className="adm-chat-new">New</span>}
                    </strong>
                    <time dateTime={c.last_at}>{shortDate(c.last_at)}</time>
                  </span>
                  <span className="adm-inbox-subject">{c.first_question}</span>
                  <span className="adm-chat-item-foot">
                    <OutcomeBadge outcome={c.outcome} />
                    <Location place={c} compact />
                  </span>
                  {c.questions > 1 && <span className="adm-inbox-preview">Last: {c.last_question}</span>}
                </button>
              </li>
            ))}
          </ul>
          {more && (
            <button type="button" className="button button-secondary button-sm adm-chat-more" onClick={() => load((page?.page ?? 1) + 1)} disabled={loading}>
              {loading ? "Loading…" : "Show more"}
            </button>
          )}
        </div>

        <article className="adm-inbox-view" aria-live="polite">
          {current ? (
            <>
              <header>
                <h2>{current.first_question}</h2>
                <p>
                  {current.questions} question{current.questions === 1 ? "" : "s"} · {dateTime(current.started_at)}
                  {current.last_at !== current.started_at && ` – ${time(current.last_at)}`}
                </p>
                <p className="adm-chat-from">
                  <MapPin size={14} /> <Location place={current} />
                </p>
              </header>
              <div className="adm-chat-transcript" onClick={openLinksInNewTab}>
                {!exchanges && <p className="adm-muted">Loading…</p>}
                {exchanges?.map((x) => (
                  <section key={x.id} className="adm-chat-turn">
                    <p className="adm-chat-question">
                      <span className="visually-hidden">Visitor: </span>
                      {x.question}
                    </p>
                    <div className="adm-chat-answer">
                      <span className="visually-hidden">Assistant: </span>
                      {x.answer ? <Markdown text={x.answer} onLink={() => {}} /> : <p className="adm-muted">No answer was given.</p>}
                    </div>
                    <p className="adm-chat-meta">
                      <OutcomeBadge outcome={x.outcome} />
                      <time dateTime={x.created_at}>{time(x.created_at)}</time>
                      <span>{seconds(x.duration_ms)}</span>
                      {x.input_tokens != null && <span>{compact((x.input_tokens ?? 0) + (x.output_tokens ?? 0))} tokens</span>}
                      {x.model && <span>{x.model}</span>}
                    </p>
                  </section>
                ))}
              </div>
              <footer>
                <button type="button" className="button button-secondary button-sm adm-text-danger" onClick={() => remove(current)}>
                  <Trash size={15} /> Delete conversation
                </button>
              </footer>
            </>
          ) : (
            <div className="adm-inbox-placeholder">
              <InboxIcon size={32} />
              <p>Select a conversation to read it.</p>
            </div>
          )}
        </article>
      </div>
    </>
  );
}
