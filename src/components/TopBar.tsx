"use client";

import React, { useEffect, useState } from "react";
import { Flame, Zap, Heart, Wifi, WifiOff, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import { CourseSwitcher } from "@/components/CourseSwitcher";
import { flushSyncQueue, getQueuedSyncEvents } from "@/lib/offline-db";
import type { Course, Profile } from "@/types/database";
import { cn } from "@/lib/utils";

interface TopBarProps {
  profile: Profile;
  courses: Course[];
}

export function TopBar({ profile, courses }: TopBarProps) {
  const [online, setOnline] = useState<boolean | null>(null);
  const [queuedCount, setQueuedCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const router = useRouter();

  useEffect(() => {
    setOnline(navigator.onLine);
    const refreshQueue = () => {
      getQueuedSyncEvents().then((events) => setQueuedCount(events.length));
    };
    refreshQueue();

    const onOnline = () => {
      setOnline(true);
      refreshQueue();
    };
    const onOffline = () => {
      setOnline(false);
      refreshQueue();
    };

    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    window.addEventListener("lingopath:queue-updated", refreshQueue);

    return () => {
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      window.removeEventListener("lingopath:queue-updated", refreshQueue);
    };
  }, []);

  const handleManualSync = async () => {
    if (online !== true || syncing) return;
    setSyncing(true);
    try {
      const result = await flushSyncQueue();
      const events = await getQueuedSyncEvents();
      setQueuedCount(events.length);
      if (result.synced > 0) router.refresh();
    } finally {
      setSyncing(false);
    }
  };

  return (
    <header className="sticky top-0 z-30 border-b-2 border-slate-200 bg-white/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-1.5 px-2 py-2 sm:gap-2 sm:px-4 sm:py-3">
        <CourseSwitcher
          courses={courses}
          activeCourseId={profile.active_course_id}
        />

        <div className="flex items-center gap-0.5 sm:gap-3">
          {/* Streak */}
          <div
            className="flex items-center gap-0.5 rounded-lg px-1 py-1 text-xs font-extrabold text-amber-500 sm:gap-1 sm:px-2 sm:text-sm"
            title={`Current streak: ${profile.current_streak} days`}
          >
            <Flame className="h-5 w-5 fill-amber-400 text-amber-500" />
            <span>{profile.current_streak}</span>
          </div>

          {/* Total XP */}
          <div
            className="flex items-center gap-0.5 rounded-lg px-1 py-1 text-xs font-extrabold text-sky-500 sm:gap-1 sm:px-2 sm:text-sm"
            title={`Total XP: ${profile.total_xp}`}
          >
            <Zap className="h-5 w-5 fill-sky-400 text-sky-500" />
            <span>{profile.total_xp}</span>
          </div>

          {/* Hearts */}
          <div
            className="flex items-center gap-0.5 rounded-lg px-1 py-1 text-xs font-extrabold text-coral-500 sm:gap-1 sm:px-2 sm:text-sm"
            title={`Hearts: ${profile.hearts} / 5`}
          >
            <Heart className="h-5 w-5 fill-coral-500 text-coral-500" />
            <span>{profile.hearts}</span>
          </div>

          {/* Online / Offline sync badge */}
          <button
            type="button"
            onClick={handleManualSync}
            className={cn(
              "flex items-center gap-1.5 rounded-full border-2 px-2.5 py-1 text-xs font-extrabold transition-colors",
              online === true
                ? queuedCount > 0
                  ? "border-amber-300 bg-amber-50 text-amber-600"
                  : "border-emerald-200 bg-emerald-50 text-emerald-600"
                : online === false
                  ? "border-slate-300 bg-slate-100 text-slate-600"
                  : "border-slate-200 bg-slate-50 text-slate-500"
            )}
            title={
              online === true
                ? queuedCount > 0
                  ? `${queuedCount} offline event(s) waiting to sync`
                  : "Online & synced"
                : online === false
                  ? "Offline mode — progress queued locally"
                  : "Checking connection..."
            }
          >
            {syncing ? (
              <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            ) : online === true ? (
              <Wifi className="h-3.5 w-3.5" />
            ) : online === false ? (
              <WifiOff className="h-3.5 w-3.5" />
            ) : (
              <Wifi className="h-3.5 w-3.5" />
            )}
            <span className="hidden md:inline">
              {online === true
                ? queuedCount > 0
                  ? `Sync (${queuedCount})`
                  : "Synced"
                : online === false
                  ? queuedCount > 0
                    ? `Offline (${queuedCount})`
                    : "Offline"
                  : "Checking"}
            </span>
          </button>
        </div>
      </div>
    </header>
  );
}
