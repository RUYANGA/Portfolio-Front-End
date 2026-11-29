"use client";

import { useEffect } from "react";

export default function ServiceWorker() {
  useEffect(() => {
    const devEnabled = process.env.NEXT_PUBLIC_PWA_DEV === "1";
    if (!("serviceWorker" in navigator) || (process.env.NODE_ENV !== "production" && !devEnabled)) return;
    let timer: number | undefined;
    navigator.serviceWorker
      .register("/sw.js", { updateViaCache: "none" })
      .then((registration) => {
        void registration.update();
        timer = window.setInterval(() => void registration.update(), 60 * 60 * 1000);
      })
      .catch(() => {});
    return () => window.clearInterval(timer);
  }, []);

  return null;
}
