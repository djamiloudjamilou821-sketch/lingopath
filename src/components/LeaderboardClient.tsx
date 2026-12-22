"use client";

import React from "react";
import Link from "next/link";
import { Trophy, Flame, Zap, Medal, Users } from "lucide-react";
import type { LeaderboardEntry } from "@/types/database";
import { cn } from "@/lib/utils";

interface LeaderboardClientProps {
  entries: LeaderboardEntry[];
  currentUserId: string;
}

export function LeaderboardClient({
  entries,
  currentUserId,
}: LeaderboardClientProps) {
  const myRank = entries.findIndex((e) => e.user_id === currentUserId) + 1;

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <Link
        href="/friends"
        className="flex items-center justify-end gap-2 text-sm font-extrabold text-sky-600 hover:text-sky-700"
      >
        <Users className="h-4 w-4" />
        Friends
      </Link>
      <div className="rounded-3xl border-b-4 border-amber-500 bg-amber-400 px-6 py-6 text-slate-900">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-amber-900/70">
              Weekly League
            </p>
            <h1 className="mt-1 text-2xl font-black sm:text-3xl">
              Weekly Leaderboards
            </h1>
            <p className="mt-1 text-sm font-bold text-amber-900/80">
              {myRank > 0
                ? `You are currently ranked #${myRank} this week.`
                : "Complete a lesson to climb the weekly board!"}
            </p>
          </div>
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/80 shadow-sm">
            <Trophy className="h-9 w-9 text-amber-500" />
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-3xl border-2 border-slate-200 bg-white shadow-tactile-card">
        {entries.length === 0 ? (
          <div className="p-8 text-center text-sm font-bold text-slate-400">
            No weekly XP logs yet. Be the first on the board!
          </div>
        ) : (
          <ul className="divide-y-2 divide-slate-100">
            {entries.map((entry, idx) => {
              const rank = idx + 1;
              const isMe = entry.user_id === currentUserId;
              const initials = entry.username.slice(0, 2).toUpperCase();

              return (
                <li
                  key={entry.user_id}
                  className={cn(
                    "flex items-center justify-between gap-3 px-4 py-3.5 sm:px-6",
                    isMe && "bg-sky-50"
                  )}
                >
                  <div className="flex items-center gap-3 sm:gap-4 min-w-0">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center font-black text-slate-500">
                      {rank === 1 ? (
                        <Medal className="h-6 w-6 text-amber-400 fill-amber-300" />
                      ) : rank === 2 ? (
                        <Medal className="h-6 w-6 text-slate-400 fill-slate-300" />
                      ) : rank === 3 ? (
                        <Medal className="h-6 w-6 text-orange-400 fill-orange-300" />
                      ) : (
                        <span>{rank}</span>
                      )}
                    </div>

                    {entry.avatar_url ? (
                      <img
                        src={entry.avatar_url}
                        alt={entry.username}
                        className="h-10 w-10 shrink-0 rounded-full border-2 border-slate-200 object-cover"
                      />
                    ) : (
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-xs font-black text-white">
                        {initials}
                      </div>
                    )}

                    <div className="min-w-0">
                      <p
                        className={cn(
                          "truncate text-sm font-extrabold sm:text-base",
                          isMe ? "text-sky-700" : "text-slate-800"
                        )}
                      >
                        {entry.username} {isMe && "(You)"}
                      </p>
                      <p className="flex items-center gap-1 text-xs font-bold text-amber-500">
                        <Flame className="h-3.5 w-3.5 fill-amber-400" />
                        {entry.current_streak} day streak
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-sm font-black text-slate-700">
                    <Zap className="h-4 w-4 fill-sky-400 text-sky-500" />
                    {entry.weekly_xp} XP
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
