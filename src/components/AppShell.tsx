"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Home, Sparkles, Trophy, Target, Users, User } from "lucide-react";
import { TopBar } from "@/components/TopBar";
import type { Course, Profile } from "@/types/database";
import { cn } from "@/lib/utils";

const NAV_ITEMS = [
  { href: "/learn", label: "Learn", icon: Home },
  { href: "/ai-practice", label: "AI Lab", icon: Sparkles },
  { href: "/leaderboards", label: "Ranks", icon: Trophy },
  { href: "/quests", label: "Quests", icon: Target },
  { href: "/friends", label: "Friends", icon: Users },
  { href: "/profile", label: "Profile", icon: User },
];

interface AppShellProps {
  profile: Profile;
  courses: Course[];
  children: React.ReactNode;
}

export function AppShell({ profile, courses, children }: AppShellProps) {
  const pathname = usePathname();

  const isLessonScreen = pathname.startsWith("/lesson/");
  if (isLessonScreen) {
    return <div className="min-h-screen bg-white">{children}</div>;
  }

  return (
    <div className="min-h-screen bg-slate-50 md:pl-60">
      {/* Desktop Side Navigation */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-60 flex-col border-r-2 border-slate-200 bg-white px-4 py-6 md:flex">
        <Link
          href="/learn"
          className="mb-8 flex items-center gap-2.5 px-3 text-2xl font-black tracking-tight text-emerald-500"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500 text-xl text-white shadow-tactile-green">
            🦉
          </span>
          LingoPath
        </Link>

        <nav className="flex flex-1 flex-col gap-2">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active = pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className={cn(
                  "flex items-center gap-3.5 rounded-2xl border-2 px-4 py-3 text-sm font-extrabold uppercase tracking-wide transition-colors",
                  active
                    ? "border-sky-300 bg-sky-50 text-sky-500"
                    : "border-transparent text-slate-600 hover:bg-slate-100"
                )}
              >
                <Icon className={cn("h-5 w-5", active && "text-sky-500")} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto rounded-2xl border-2 border-slate-200 bg-slate-50 p-3.5 text-xs font-bold text-slate-500">
          Offline-ready PWA. Progress syncs automatically when you reconnect.
        </div>
      </aside>

      <TopBar profile={profile} courses={courses} />

      <main className="mx-auto max-w-4xl px-4 pb-24 pt-6 md:pb-12">
        {children}
      </main>

      {/* Mobile Bottom Tab Navigation */}
      <nav className="fixed inset-x-0 bottom-0 z-40 flex items-center justify-around border-t-2 border-slate-200 bg-white px-1 py-2 md:hidden">
        {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
          const active = pathname === href || pathname.startsWith(`${href}/`);
          return (
            <Link
              key={href}
              href={href}
              className={cn(
                "flex flex-col items-center gap-0.5 rounded-xl px-2 py-1.5 text-[10px] font-extrabold uppercase tracking-wide transition-colors",
                active
                  ? "bg-sky-50 text-sky-500"
                  : "text-slate-500 hover:text-slate-700"
              )}
            >
              <Icon className="h-5 w-5" />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}