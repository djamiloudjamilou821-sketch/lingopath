"use client";

import React, { useState } from "react";
import { Target, CheckCircle2, Zap, Gift } from "lucide-react";
import { useRouter } from "next/navigation";
import { TactileButton } from "@/components/ui/TactileButton";
import type { DailyQuestWithProgress } from "@/types/database";
import { cn } from "@/lib/utils";

interface QuestsClientProps {
  initialQuests: DailyQuestWithProgress[];
}

export function QuestsClient({ initialQuests }: QuestsClientProps) {
  const [quests, setQuests] = useState(initialQuests);
  const [claimingId, setClaimingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const router = useRouter();

  const handleClaim = async (questId: string) => {
    setClaimingId(questId);
    setMessage(null);
    try {
      const res = await fetch("/api/quests/claim", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ quest_id: questId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error || "Could not claim reward.");
        return;
      }
      setQuests((prev) =>
        prev.map((q) => (q.id === questId ? { ...q, claimed: true } : q))
      );
      setMessage(`Claimed +${data.xp_bonus} bonus XP!`);
      router.refresh();
    } catch {
      setMessage("Connect to the internet to claim your bonus XP.");
    } finally {
      setClaimingId(null);
    }
  };

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="rounded-3xl border-b-4 border-sky-600 bg-sky-500 px-6 py-6 text-white">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-sky-100">
              Resets Daily
            </p>
            <h1 className="mt-1 text-2xl font-black sm:text-3xl">
              Daily Quests
            </h1>
            <p className="mt-1 text-sm font-semibold text-sky-50">
              Hit your daily targets to claim bonus XP for the leaderboard.
            </p>
          </div>
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/20">
            <Target className="h-9 w-9 text-white" />
          </div>
        </div>
      </div>

      {message && (
        <div className="rounded-2xl border-2 border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-extrabold text-emerald-700">
          {message}
        </div>
      )}

      <div className="space-y-4">
        {quests.map((quest) => {
          const pct = Math.min(
            100,
            Math.round((quest.current_value / quest.target_value) * 100)
          );
          const readyToClaim = quest.completed && !quest.claimed;

          return (
            <div
              key={quest.id}
              className={cn(
                "rounded-3xl border-2 bg-white p-5 shadow-tactile-card",
                quest.claimed ? "border-emerald-200 bg-emerald-50/40" : "border-slate-200"
              )}
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex-1 space-y-2">
                  <div className="flex items-center gap-2">
                    <Zap className="h-5 w-5 fill-amber-400 text-amber-500" />
                    <h2 className="text-lg font-black text-slate-800">
                      {quest.title}
                    </h2>
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-extrabold text-amber-700">
                      +{quest.xp_bonus} XP
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-500">
                    {quest.description}
                  </p>

                  {/* Progress bar */}
                  <div className="pt-1">
                    <div className="mb-1 flex justify-between text-xs font-extrabold text-slate-400">
                      <span>Progress</span>
                      <span>
                        {quest.current_value} / {quest.target_value}
                      </span>
                    </div>
                    <div className="h-4 overflow-hidden rounded-full bg-slate-200">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all duration-500",
                          quest.completed ? "bg-emerald-500" : "bg-amber-400"
                        )}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>

                <div className="sm:ml-4 sm:min-w-[140px]">
                  {quest.claimed ? (
                    <div className="flex items-center justify-center gap-1.5 rounded-2xl border-2 border-emerald-200 bg-emerald-100 px-4 py-2.5 text-sm font-extrabold text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" />
                      Claimed
                    </div>
                  ) : readyToClaim ? (
                    <TactileButton
                      variant="gold"
                      size="md"
                      fullWidth
                      disabled={claimingId === quest.id}
                      onClick={() => handleClaim(quest.id)}
                    >
                      <Gift className="h-4 w-4" />
                      {claimingId === quest.id ? "Claiming..." : "Claim XP"}
                    </TactileButton>
                  ) : (
                    <div className="rounded-2xl border-2 border-slate-200 bg-slate-50 px-4 py-2.5 text-center text-xs font-extrabold uppercase text-slate-400">
                      In Progress
                    </div>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
