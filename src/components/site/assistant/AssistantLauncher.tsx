"use client";

import dynamic from "next/dynamic";
import { useCallback, useRef, useState } from "react";
import "@/styles/assistant.css";

// The panel's code loads only when a visitor shows interest (hover, focus or click),
// so the chat adds almost nothing to the page's first load.
const ChatPanel = dynamic(() => import("./ChatPanel"), { ssr: false });

export default function AssistantLauncher({ apiUrl, name }: { apiUrl: string; name: string }) {
  const [loaded, setLoaded] = useState(false);
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const preload = () => setLoaded(true);
  const close = useCallback(() => {
    setOpen(false);
    button.current?.focus();
  }, []);

  return (
    <>
      <button
        ref={button}
        type="button"
        className="assistant-launcher"
        aria-haspopup="dialog"
        aria-expanded={open}
        onMouseEnter={preload}
        onFocus={preload}
        onTouchStart={preload}
        onClick={() => {
          setLoaded(true);
          setOpen(true);
        }}
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z" />
          <path d="M8.5 11h.01M12 11h.01M15.5 11h.01" />
        </svg>
        <span className="assistant-launcher-label">Ask {name}&rsquo;s AI</span>
      </button>
      {loaded && <ChatPanel apiUrl={apiUrl} name={name} open={open} onClose={close} />}
    </>
  );
}
