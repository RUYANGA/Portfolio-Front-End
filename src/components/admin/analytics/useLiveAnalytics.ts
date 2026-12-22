"use client";

import { useRef, useState } from "react";
import { useLiveSocket, type LiveStatus } from "@/lib/admin/useLiveSocket";
import type { LiveEvent, Presence } from "./format";

export type { LiveStatus };

const FEED_SIZE = 40;

/**
 * Live analytics over the dashboard's live socket: who is on the site now, and a feed of page
 * views and actions as they happen.
 *
 * `onActivity` is called for every new page view or action, so the caller can refresh totals.
 */
export function useLiveAnalytics(onActivity: () => void) {
  const [presence, setPresence] = useState<Presence | null>(null);
  const [feed, setFeed] = useState<LiveEvent[]>([]);
  const activity = useRef(onActivity);
  activity.current = onActivity;

  const status = useLiveSocket((message) => {
    if (message.type === "presence") {
      const data = message as unknown as Presence;
      setPresence({ visitors: data.visitors, pages: data.pages, at: data.at });
    } else if (message.type === "view" || message.type === "event") {
      const event = message as unknown as LiveEvent;
      setFeed((current) => [event, ...current.filter((e) => e.id !== event.id)].slice(0, FEED_SIZE));
      activity.current();
    }
  });

  return { status, presence, feed };
}
