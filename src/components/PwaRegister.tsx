"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { flushSyncQueue } from "@/lib/offline-db";

export function PwaRegister() {
  const router = useRouter();

  useEffect(() => {
    if (typeof window === "undefined") return;

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js")
        .catch(() => {
          // Non-fatal in development or unsupported browsers
        });

      const handleSwMessage = async (event: MessageEvent) => {
        if (event.data?.type === "TRIGGER_OFFLINE_SYNC") {
          const result = await flushSyncQueue();
          if (result.synced > 0) router.refresh();
        }
      };

      navigator.serviceWorker.addEventListener("message", handleSwMessage);

      const handleOnline = async () => {
        const result = await flushSyncQueue();
        if (result.synced > 0) {
          router.refresh();
        }
      };

      window.addEventListener("online", handleOnline);

      // Try flushing any pending offline events on initial load if online
      if (navigator.onLine) {
        flushSyncQueue().then((result) => {
          if (result.synced > 0) router.refresh();
        });
      }

      return () => {
        navigator.serviceWorker.removeEventListener("message", handleSwMessage);
        window.removeEventListener("online", handleOnline);
      };
    }

    const handleOnline = async () => {
      const result = await flushSyncQueue();
      if (result.synced > 0) router.refresh();
    };
    window.addEventListener("online", handleOnline);
    return () => window.removeEventListener("online", handleOnline);
  }, [router]);

  return null;
}
