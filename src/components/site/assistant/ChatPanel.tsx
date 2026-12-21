"use client";

import { type FormEvent, type KeyboardEvent, useEffect, useId, useRef, useState } from "react";
import { XIcon } from "@/components/ui/Icons";
import { Markdown } from "./markdown";

type Message = { role: "user" | "assistant"; content: string };
type Visitor = { time_zone: string; city: string; country: string; country_code: string };

/**
 * Where the visitor is, so the assistant can give dates and times in their local time: the
 * browser's time zone plus the approximate city and country from /geo. Best effort: anything
 * missing is just left out, and it never delays a question by more than a moment.
 */
function locate(): Promise<Visitor> {
  let time_zone = "";
  try {
    time_zone = Intl.DateTimeFormat().resolvedOptions().timeZone ?? "";
  } catch {
    /* very old browsers */
  }
  type Place = { city?: string; country?: string; country_code?: string };
  const place: Promise<Place> = fetch("/geo", { cache: "no-store" })
    .then((res) => (res.ok ? (res.json() as Promise<Place>) : {}))
    .catch(() => ({}));
  const timeout = new Promise<Place>((resolve) => setTimeout(() => resolve({}), 1500));
  return Promise.race([place, timeout]).then((p) => ({
    time_zone,
    city: p.city ?? "",
    country: p.country ?? "",
    country_code: p.country_code ?? "",
  }));
}
type Stored = { sessionId: string; messages: Message[] };

const STORAGE_KEY = "assistant-chat-v1";
const MAX_CHARS = 500;
const FAILED = "Sorry, I couldn't answer that just now. Please try again in a moment, or use the contact form.";

function newSessionId(): string {
  try {
    return crypto.randomUUID().replace(/-/g, "");
  } catch {
    return `${Date.now()}${Math.random().toString(36).slice(2)}`;
  }
}

function load(): Stored {
  try {
    const data = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "null") as Stored | null;
    if (data && typeof data.sessionId === "string" && Array.isArray(data.messages)) return data;
  } catch {
    /* storage blocked or corrupt: start fresh */
  }
  return { sessionId: newSessionId(), messages: [] };
}

function save(data: Stored) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    /* private mode or full storage: the chat still works, it just isn't kept */
  }
}

type Props = { apiUrl: string; name: string; open: boolean; onClose: () => void };

export default function ChatPanel({ apiUrl, name, open, onClose }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLTextAreaElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const abort = useRef<AbortController | null>(null);
  const visitor = useRef<Promise<Visitor> | null>(null);
  const titleId = useId();
  const noticeId = useId();

  const [state, setState] = useState<Stored>(() => load());
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const { messages, sessionId } = state;

  const starters = [
    `What's ${name}'s backend experience?`,
    `Tell me about ${name}'s projects`,
    "Which AWS projects has he done?",
    `How can I hire or book a call with ${name}?`,
  ];

  // Open and close the native dialog: it traps focus, makes the page inert and closes on Esc.
  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    if (open && !el.open) {
      el.showModal();
      document.documentElement.classList.add("has-modal");
      requestAnimationFrame(() => input.current?.focus());
    } else if (!open && el.open) {
      el.close();
    }
  }, [open]);

  useEffect(() => {
    const el = dialog.current;
    if (!el) return;
    const handleClose = () => {
      document.documentElement.classList.remove("has-modal");
      onClose();
    };
    el.addEventListener("close", handleClose);
    return () => el.removeEventListener("close", handleClose);
  }, [onClose]);

  useEffect(() => () => document.documentElement.classList.remove("has-modal"), []);

  useEffect(() => save(state), [state]);

  // Keep the newest message in view while it streams.
  useEffect(() => {
    const el = list.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, busy, error]);

  const setMessages = (update: (m: Message[]) => Message[]) =>
    setState((s) => ({ ...s, messages: update(s.messages) }));

  async function send(text: string) {
    const question = text.trim().slice(0, MAX_CHARS);
    if (!question || busy) return;
    const history: Message[] = [...messages.filter((m) => m.content), { role: "user", content: question }];
    setState((s) => ({ ...s, messages: [...history, { role: "assistant", content: "" }] }));
    setDraft("");
    setError("");
    setBusy(true);
    const controller = new AbortController();
    abort.current = controller;
    let answer = "";

    try {
      visitor.current ??= locate(); // once per page: the place doesn't change mid-visit
      const where = await visitor.current;
      const res = await fetch(`${apiUrl.replace(/\/$/, "")}/api/assistant/chat/`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
        body: JSON.stringify({ messages: history, session_id: sessionId, visitor: where }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        const data = (await res.json().catch(() => ({}))) as { detail?: string };
        throw new Error(data.detail || FAILED);
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buffer = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += value;
        const events = buffer.split("\n\n");
        buffer = events.pop() ?? "";
        for (const raw of events) {
          const line = raw.split("\n").find((l) => l.startsWith("data: "));
          if (!line) continue;
          const event = JSON.parse(line.slice(6)) as { type: string; text?: string; message?: string };
          if (event.type === "delta" && event.text) {
            answer += event.text;
            const current = answer;
            setMessages((m) => [...m.slice(0, -1), { role: "assistant", content: current }]);
          } else if (event.type === "error") {
            throw new Error(event.message || FAILED);
          }
        }
      }
      if (!answer) throw new Error(FAILED);
    } catch (e) {
      if (controller.signal.aborted) return;
      // Keep any partial answer; drop an empty placeholder.
      if (!answer) setMessages((m) => (m.at(-1)?.role === "assistant" && !m.at(-1)?.content ? m.slice(0, -1) : m));
      setError(e instanceof TypeError ? "The assistant couldn't be reached. Check your connection and try again." : (e as Error).message);
    } finally {
      if (abort.current === controller) {
        abort.current = null;
        setBusy(false);
      }
    }
  }

  function reset() {
    abort.current?.abort();
    abort.current = null;
    setBusy(false);
    setError("");
    setDraft("");
    setState({ sessionId: newSessionId(), messages: [] });
    input.current?.focus();
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void send(draft);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void send(draft);
    }
  }

  // Links to this site close the panel so the visitor sees where they land.
  const onLink = (href: string) => {
    if (href.startsWith("/") || href.startsWith("#")) dialog.current?.close();
  };

  const waiting = busy && messages.at(-1)?.role === "assistant" && !messages.at(-1)?.content;

  return (
    <dialog
      ref={dialog}
      id="assistant-panel"
      className="assistant-panel"
      aria-labelledby={titleId}
      onClick={(e) => e.target === e.currentTarget && dialog.current?.close()}
    >
      <div className="assistant-inner">
        <header className="assistant-head">
          <div>
            <h2 id={titleId}>Ask about {name}</h2>
            <p>Answers come from this portfolio.</p>
          </div>
          <div className="assistant-head-actions">
            <button type="button" className="assistant-icon-button" onClick={reset}
              aria-label="Start a new chat" title="Start a new chat" disabled={!messages.length && !busy}>
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
                strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path d="M3 3v5h5" />
              </svg>
            </button>
            <button type="button" className="assistant-icon-button" onClick={() => dialog.current?.close()}
              aria-label="Close chat" title="Close">
              <XIcon size={18} />
            </button>
          </div>
        </header>

        <div ref={list} className="assistant-messages" role="log" aria-live="polite" aria-busy={busy}
          aria-label="Conversation">
          {!messages.length && (
            <div className="assistant-empty">
              <p>Hi! I can answer questions about {name}&rsquo;s experience, projects, skills and how to work with him.</p>
              <ul className="assistant-starters" aria-label="Suggested questions">
                {starters.map((q) => (
                  <li key={q}>
                    <button type="button" onClick={() => void send(q)}>{q}</button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {messages.map((m, i) =>
            m.role === "user" ? (
              <div key={i} className="assistant-msg is-user">
                <span className="visually-hidden">You: </span>
                {m.content}
              </div>
            ) : m.content ? (
              <div key={i} className="assistant-msg is-bot">
                <span className="visually-hidden">Assistant: </span>
                <Markdown text={m.content} onLink={onLink} streaming={busy && i === messages.length - 1} />
              </div>
            ) : null,
          )}
          {waiting && (
            <div className="assistant-typing" role="status">
              <span /><span /><span />
              <span className="visually-hidden">The assistant is typing…</span>
            </div>
          )}
          {error && <p className="assistant-error" role="alert">{error}</p>}
        </div>

        <form className="assistant-form" onSubmit={onSubmit}>
          <label htmlFor="assistant-input" className="visually-hidden">Your question</label>
          <textarea
            id="assistant-input"
            ref={input}
            rows={1}
            value={draft}
            maxLength={MAX_CHARS}
            placeholder={`Ask about ${name}'s work…`}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
            aria-describedby={noticeId}
          />
          <button type="submit" className="assistant-send" disabled={busy || !draft.trim()} aria-label="Send question">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
              strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </button>
        </form>
        <p id={noticeId} className="assistant-notice">
          AI answers may be imperfect. <a href="/#contact" onClick={() => dialog.current?.close()}>Contact {name}</a> to confirm.
          {draft.length > MAX_CHARS - 80 && <span> {MAX_CHARS - draft.length} characters left.</span>}
        </p>
      </div>
    </dialog>
  );
}
