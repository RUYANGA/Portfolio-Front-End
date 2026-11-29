"use client";

import { useEffect, useState } from "react";
import { WifiOff } from "@/components/ui/Icons";

export default function OfflineNotice() {
  const [offline, setOffline] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const sync = () => {
      const isOffline = !navigator.onLine;
      setOffline(isOffline);
      if (!isOffline) setDismissed(false);
    };

    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);

  if (!offline || dismissed) return null;

  return (
    <div className="offline-notice" role="alert" aria-live="assertive">
      <div className="offline-card">
        <div className="offline-icon" aria-hidden="true">
          <WifiOff size={28} />
        </div>
        <h2 className="offline-title">You&apos;re offline</h2>
        <p className="offline-copy">
          Showing the last saved version of the site. Everything you&apos;ve already visited is still available here, and it will update automatically when you reconnect.
        </p>
        <div className="offline-actions">
          <button type="button" className="button button-primary" onClick={() => window.location.reload()}>
            Try again
          </button>
          <button type="button" className="button button-secondary" onClick={() => setDismissed(true)}>
            Continue offline
          </button>
        </div>
      </div>
    </div>
  );
}
