"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Star, Lock, Check, Sparkles, Trophy } from "lucide-react";
import type { Course, UnitWithLessons } from "@/types/database";
import { getLocalCompletedLessonIds } from "@/lib/offline-db";
import { cn } from "@/lib/utils";

interface WindingPathProps {
  course: Course;
  units: UnitWithLessons[];
  completedLessonIds: string[];
}

const OFFSETS = [
  "translate-x-0",
  "translate-x-10 sm:translate-x-14",
  "translate-x-0",
  "-translate-x-10 sm:-translate-x-14",
];

const UNIT_COLORS = [
  { banner: "bg-emerald-500 border-emerald-600", node: "bg-emerald-500", shadow: "#46a302" },
  { banner: "bg-sky-500 border-sky-600", node: "bg-sky-500", shadow: "#1899d6" },
];

export function WindingPath({
  course,
  units,
  completedLessonIds,
}: WindingPathProps) {
  const [mergedCompleted, setMergedCompleted] = useState<Set<string>>(
    () => new Set(completedLessonIds)
  );

  useEffect(() => {
    const localIds = getLocalCompletedLessonIds();
    if (localIds.length > 0) {
      setMergedCompleted(new Set([...completedLessonIds, ...localIds]));
    } else {
      setMergedCompleted(new Set(completedLessonIds));
    }
  }, [completedLessonIds]);

  // Flatten lessons to compute unlocked sequence
  const allLessons = units.flatMap((u) => u.lessons);
  const firstUncompletedIndex = allLessons.findIndex(
    (l) => !mergedCompleted.has(l.id)
  );

  const getStatus = (lessonId: string) => {
    if (mergedCompleted.has(lessonId)) return "completed" as const;
    const idx = allLessons.findIndex((l) => l.id === lessonId);
    if (firstUncompletedIndex === -1 || idx === firstUncompletedIndex) {
      return "active" as const;
    }
    return "locked" as const;
  };

  let globalNodeIndex = 0;

  return (
    <div className="mx-auto max-w-xl space-y-10 pb-8">
      {units.map((unit, unitIdx) => {
        const theme = UNIT_COLORS[unitIdx % UNIT_COLORS.length];
        return (
          <section key={unit.id} className="space-y-8">
            {/* Unit Banner */}
            <div
              className={cn(
                "rounded-3xl border-b-4 px-6 py-5 text-white shadow-sm",
                theme.banner
              )}
            >
              <p className="text-xs font-extrabold uppercase tracking-wider text-white/80">
                {course.flag_emoji} {course.name}
              </p>
              <h2 className="mt-1 text-xl font-black sm:text-2xl">
                {unit.title}
              </h2>
              <p className="mt-1 text-sm font-semibold text-white/90">
                {unit.description}
              </p>
              <p className="mt-3 text-xs font-black uppercase tracking-wider text-white">
                {unit.lessons.filter((lesson) => mergedCompleted.has(lesson.id)).length}/{unit.lessons.length} complete
              </p>
            </div>

            {/* Winding Vertical Path */}
            <div className="flex flex-col items-center gap-6 py-2">
              {unit.lessons.map((lesson) => {
                const status = getStatus(lesson.id);
                const offsetClass = OFFSETS[globalNodeIndex % OFFSETS.length];
                globalNodeIndex += 1;

                const nodeStyle = {
                  "--node-shadow":
                    status === "completed"
                      ? "#d9a400"
                      : status === "active"
                        ? theme.shadow
                        : "#cbd5e1",
                } as React.CSSProperties;

                const nodeInner = (
                  <div
                    className={cn(
                      "relative flex flex-col items-center transition-transform",
                      offsetClass
                    )}
                  >
                    {status === "active" && (
                      <span className="mb-2 inline-flex items-center gap-1 rounded-xl border-2 border-slate-200 bg-white px-3 py-1 text-xs font-black uppercase tracking-wider text-emerald-600 shadow-tactile-card animate-bounce">
                        <Sparkles className="h-3.5 w-3.5" />
                        Start
                      </span>
                    )}

                    <div className="relative">
                      {status === "active" && (
                        <span
                          aria-hidden="true"
                          className="absolute -inset-2.5 rounded-full border-4 border-emerald-400/60 animate-pulse-ring"
                        />
                      )}
                      <div
                        style={nodeStyle}
                        className={cn(
                          "path-node-shadow flex h-20 w-20 items-center justify-center rounded-full text-white transition-all",
                          status === "completed" && "bg-amber-400",
                          status === "active" && theme.node,
                          status === "locked" && "bg-slate-200 text-slate-400 cursor-not-allowed"
                        )}
                      >
                        {status === "completed" ? (
                          <Check className="h-9 w-9 stroke-[3.5] text-white" />
                        ) : status === "active" ? (
                          <Star className="h-9 w-9 fill-white text-white" />
                        ) : (
                          <Lock className="h-8 w-8 text-slate-400" />
                        )}
                      </div>
                    </div>

                    <div className="mt-3 text-center">
                      <p
                        className={cn(
                          "text-sm font-extrabold",
                          status === "locked" ? "text-slate-400" : "text-slate-700"
                        )}
                      >
                        {lesson.title}
                      </p>
                      <p className="text-[11px] font-bold text-slate-400">
                        +{lesson.xp_reward} XP
                      </p>
                    </div>
                  </div>
                );

                if (status === "locked") {
                  return (
                    <div key={lesson.id} aria-disabled="true">
                      {nodeInner}
                    </div>
                  );
                }

                return (
                  <Link
                    key={lesson.id}
                    href={`/lesson/${lesson.id}`}
                    className="focus:outline-none"
                  >
                    {nodeInner}
                  </Link>
                );
              })}

              {unit.lessons.length > 0 && (() => {
                const unitComplete = unit.lessons.every((lesson) =>
                  mergedCompleted.has(lesson.id)
                );
                return (
                  <div className="flex translate-y-1 flex-col items-center">
                    <div
                      className={cn(
                        "path-node-shadow flex h-20 w-20 items-center justify-center rounded-2xl",
                        unitComplete
                          ? "bg-amber-400 text-white"
                          : "bg-slate-200 text-slate-400"
                      )}
                      style={
                        {
                          "--node-shadow": unitComplete ? "#d9a400" : "#cbd5e1",
                        } as React.CSSProperties
                      }
                      aria-label={
                        unitComplete
                          ? "Unit milestone complete"
                          : "Unit milestone locked"
                      }
                    >
                      {unitComplete ? (
                        <Trophy className="h-9 w-9 fill-white text-white" />
                      ) : (
                        <Lock className="h-8 w-8 text-slate-400" />
                      )}
                    </div>
                    <p className="mt-3 text-sm font-extrabold text-slate-600">
                      Unit Trophy
                    </p>
                  </div>
                );
              })()}
            </div>
          </section>
        );
      })}
    </div>
  );
}
