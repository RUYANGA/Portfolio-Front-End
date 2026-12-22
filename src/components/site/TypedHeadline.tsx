"use client";

import { useEffect, useState } from "react";

/** Default phrases, used when the headline contains the first one ("I build backend systems that…"). */
const DEFAULT_PHRASES = ["backend systems", "full-stack applications", "ML solutions"];

/**
 * "I build Backend & AI or Full-stack systems that…": the alternatives between the verb and the
 * noun ("Backend & AI", "Full-stack") are typed in turn, so the admin controls the phrases.
 */
const ALTERNATIVES =
  /^(.*?\b(?:build|create|develop|design|ship|make)\s+)(.+?)\s+or\s+(.+?)(\s+(?:systems|applications|apps|solutions|platforms|products|software)\b.*)$/i;

type Parts = { before: string; phrases: string[]; after: string };

/** Splits the headline into the fixed text and the phrases to type, or null to show it as-is. */
export function typedParts(headline: string): Parts | null {
  const match = headline.match(ALTERNATIVES);
  if (match) {
    const [, before, first, second, after] = match;
    return { before, phrases: [first, second], after };
  }
  const start = headline.toLowerCase().indexOf(DEFAULT_PHRASES[0]);
  if (start < 0) return null;
  const phrases = [headline.slice(start, start + DEFAULT_PHRASES[0].length), ...DEFAULT_PHRASES.slice(1)];
  return { before: headline.slice(0, start), phrases, after: headline.slice(start + DEFAULT_PHRASES[0].length) };
}

const TYPE_MS = 65;
const DELETE_MS = 35;
const HOLD_MS = 1800;
const GAP_MS = 350;

/**
 * Hero headline with a typing effect on one phrase: "I build Backend & AI systems that…" →
 * "I build Full-stack systems that…" for a headline written as "A or B systems", otherwise
 * "I build backend systems that…" → "…full-stack applications…" → "…ML solutions…".
 *
 * - The full sentence stays in the DOM for screen readers and search engines.
 * - A hidden copy with the longest phrase reserves the space, so the layout never jumps.
 * - Visitors who prefer reduced motion see the plain headline.
 * - A headline (edited in the admin) that matches neither form renders as-is.
 */
export default function TypedHeadline({ headline, id, className, style }: { headline: string; id?: string; className?: string; style?: React.CSSProperties }) {
  const parts = typedParts(headline);
  const phrases = parts?.phrases ?? [];
  const key = phrases.join("|");
  const [text, setText] = useState(phrases[0] ?? "");
  const [animate, setAnimate] = useState(false);

  useEffect(() => {
    const PHRASES = key ? key.split("|") : [];
    if (!PHRASES.length || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    setText(PHRASES[0]);
    setAnimate(true);
    let index = 0;
    let chars = PHRASES[0].length;
    let deleting = true;
    let timer: ReturnType<typeof setTimeout>;

    const tick = () => {
      const phrase = PHRASES[index];
      if (deleting) {
        chars -= 1;
        setText(phrase.slice(0, chars));
        if (chars === 0) {
          deleting = false;
          index = (index + 1) % PHRASES.length;
          timer = setTimeout(tick, GAP_MS);
          return;
        }
        timer = setTimeout(tick, DELETE_MS);
      } else {
        const next = PHRASES[index];
        chars += 1;
        setText(next.slice(0, chars));
        if (chars === next.length) {
          deleting = true;
          timer = setTimeout(tick, HOLD_MS);
          return;
        }
        timer = setTimeout(tick, TYPE_MS);
      }
    };

    timer = setTimeout(tick, HOLD_MS + 600); // let the page-entry animation finish first
    return () => clearTimeout(timer);
  }, [key]);

  if (!parts) {
    return (
      <h1 id={id} className={className} style={style}>
        {headline}
      </h1>
    );
  }

  const { before, after } = parts;
  // Only the last letter and the caret are kept together, so long phrases still wrap on phones.
  const head = text.slice(0, -1);
  const last = text.slice(-1);

  return (
    <h1 id={id} className={`${className ?? ""} typed-headline`} style={style}>
      <span className="visually-hidden">{headline}</span>
      {/* One hidden copy per phrase reserves the tallest version, so nothing below moves while typing. */}
      {phrases.map((phrase) => (
        <span key={phrase} className="typed-ghost" aria-hidden="true">
          {before}
          <span className="typed-phrase">{phrase}</span>
          {after}
        </span>
      ))}
      <span className="typed-live" aria-hidden="true">
        {before}
        <span className="typed-phrase">{head}</span>
        <span className="typed-word">
          <span className="typed-phrase">{last}</span>
          {animate && <span className="typed-caret" />}
        </span>
        {after}
      </span>
    </h1>
  );
}
