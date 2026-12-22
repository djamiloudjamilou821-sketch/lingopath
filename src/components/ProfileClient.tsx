"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  Flame,
  Zap,
  Award,
  Download,
  CheckCircle2,
  LogOut,
  Heart,
  HardDrive,
  Users,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { TactileButton } from "@/components/ui/TactileButton";
import {
  getQueuedSyncEvents,
  listOfflineCoursePacks,
  saveCoursePackOffline,
} from "@/lib/offline-db";
import type { Course, OfflineCoursePack, Profile } from "@/types/database";

interface ProfileClientProps {
  profile: Profile;
  courses: Course[];
  completedLessonsCount: number;
}

export function ProfileClient({
  profile,
  courses,
  completedLessonsCount,
}: ProfileClientProps) {
  const router = useRouter();
  const [downloading, setDownloading] = useState(false);
  const [cacheMessage, setCacheMessage] = useState<string | null>(null);
  const [cachedCourseIds, setCachedCourseIds] = useState<Set<string>>(new Set());
  const [queuedCount, setQueuedCount] = useState(0);

  const activeCourse =
    courses.find((c) => c.id === profile.active_course_id) || courses[0];

  useEffect(() => {
    listOfflineCoursePacks().then((packs) => {
      setCachedCourseIds(new Set(packs.map((p) => p.course.id)));
    });
    getQueuedSyncEvents().then((events) => setQueuedCount(events.length));
  }, []);

  const handleDownloadCourse = async () => {
    if (!activeCourse) return;
    setDownloading(true);
    setCacheMessage(null);
    try {
      const res = await fetch(`/api/courses/${activeCourse.id}/offline-pack`);
      if (!res.ok) {
        setCacheMessage("Could not download course. Please check your connection.");
        return;
      }
      const pack = (await res.json()) as OfflineCoursePack;
      await saveCoursePackOffline(pack);
      setCachedCourseIds((prev) => new Set(Array.from(prev).concat(activeCourse.id)));
      const lessonTotal = pack.units.reduce((acc, u) => acc + u.lessons.length, 0);
      setCacheMessage(
        `Saved ${activeCourse.name} (${pack.units.length} units, ${lessonTotal} lessons) for offline use!`
      );
    } catch {
      setCacheMessage("Download failed. Make sure you are online.");
    } finally {
      setDownloading(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push("/");
    router.refresh();
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      {/* Header Card */}
      <div className="flex flex-col items-center gap-4 rounded-3xl border-2 border-slate-200 bg-white p-6 text-center shadow-tactile-card sm:flex-row sm:text-left">
        {profile.avatar_url ? (
          <img
            src={profile.avatar_url}
            alt={profile.username}
            className="h-20 w-20 rounded-full border-4 border-emerald-400 object-cover"
          />
        ) : (
          <div className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-500 text-2xl font-black text-white shadow-tactile-green">
            {profile.username.slice(0, 2).toUpperCase()}
          </div>
        )}
        <div className="flex-1">
          <h1 className="text-2xl font-black text-slate-800">{profile.username}</h1>
          <p className="mt-0.5 text-sm font-bold text-slate-500">
            Learning {activeCourse?.flag_emoji} {activeCourse?.name} ·{" "}
            {completedLessonsCount} lessons completed
          </p>
        </div>
        <TactileButton variant="outline" size="sm" onClick={handleSignOut}>
          <LogOut className="h-4 w-4" />
          Sign Out
        </TactileButton>
      </div>

      <Link
        href="/friends"
        className="flex items-center justify-between rounded-2xl border-2 border-slate-200 bg-white px-5 py-4 shadow-tactile-card transition-colors hover:border-sky-300"
      >
        <span className="flex items-center gap-3 text-sm font-extrabold text-slate-700">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-100 text-sky-600">
            <Users className="h-5 w-5" />
          </span>
          Find and manage friends
        </span>
        <span className="text-lg font-black text-slate-400">›</span>
      </Link>

      {/* Stats Grid */}
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-tactile-card">
          <Flame className="h-6 w-6 fill-amber-400 text-amber-500" />
          <p className="mt-2 text-2xl font-black text-slate-800">
            {profile.current_streak}
          </p>
          <p className="text-xs font-extrabold uppercase text-slate-400">
            Day Streak
          </p>
        </div>
        <div className="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-tactile-card">
          <Zap className="h-6 w-6 fill-sky-400 text-sky-500" />
          <p className="mt-2 text-2xl font-black text-slate-800">
            {profile.total_xp}
          </p>
          <p className="text-xs font-extrabold uppercase text-slate-400">
            Total XP
          </p>
        </div>
        <div className="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-tactile-card">
          <Award className="h-6 w-6 text-emerald-500" />
          <p className="mt-2 text-2xl font-black text-slate-800">
            {profile.longest_streak}
          </p>
          <p className="text-xs font-extrabold uppercase text-slate-400">
            Best Streak
          </p>
        </div>
        <div className="rounded-2xl border-2 border-slate-200 bg-white p-4 shadow-tactile-card">
          <Heart className="h-6 w-6 fill-coral-500 text-coral-500" />
          <p className="mt-2 text-2xl font-black text-slate-800">
            {profile.hearts}/5
          </p>
          <p className="text-xs font-extrabold uppercase text-slate-400">
            Hearts
          </p>
        </div>
      </section>

      {/* Offline Cache Manager */}
      <section className="rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-tactile-card space-y-4">
        <div className="flex items-start gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-sky-100 text-sky-600">
            <HardDrive className="h-6 w-6" />
          </div>
          <div>
            <h2 className="text-lg font-black text-slate-800">
              Offline Cache Management
            </h2>
            <p className="text-sm font-semibold text-slate-500">
              Save lessons on your device so you can keep practicing without internet.
              Pending sync queue: <span className="font-extrabold text-slate-700">{queuedCount}</span> item(s).
            </p>
          </div>
        </div>

        {cacheMessage && (
          <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">
            {cacheMessage}
          </div>
        )}

        <TactileButton
          variant="blue"
          size="lg"
          fullWidth
          disabled={downloading || !activeCourse}
          onClick={handleDownloadCourse}
        >
          <Download className="h-5 w-5" />
          {downloading
            ? "Downloading Course..."
            : "Download active course for offline use"}
        </TactileButton>

        {/* Course Overview */}
        <div className="grid grid-cols-2 gap-2.5 pt-2 sm:grid-cols-3">
          {courses.map((c) => {
            const isCached = cachedCourseIds.has(c.id);
            const isActive = c.id === activeCourse?.id;
            return (
              <div
                key={c.id}
                className="flex items-center justify-between gap-2 rounded-2xl border-2 border-slate-100 bg-slate-50 px-3 py-2.5"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-xl">{c.flag_emoji}</span>
                  <span className="truncate text-xs font-extrabold text-slate-700">
                    {c.name}
                  </span>
                </div>
                {isCached ? (
                  <CheckCircle2
                    className="h-4 w-4 shrink-0 text-emerald-500"
                    aria-label="Cached offline"
                  />
                ) : isActive ? (
                  <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-sky-400" />
                ) : null}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
