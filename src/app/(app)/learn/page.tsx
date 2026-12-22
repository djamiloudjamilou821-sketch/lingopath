import { redirect } from "next/navigation";
import Link from "next/link";
import { Flame, Sparkles, Target, Trophy, Users, Zap } from "lucide-react";
import { WindingPath } from "@/components/WindingPath";
import { createClient } from "@/lib/supabase/server";
import { todayIsoDate } from "@/lib/utils";
import type { Course, Lesson, UnitWithLessons } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function LearnPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/");

  const { data: coursesData } = await supabase
    .from("courses")
    .select("id, code, name, flag_emoji, description")
    .order("name", { ascending: true });

  const courses: Course[] = (coursesData as Course[]) || [];

  const { data: profile } = await supabase
    .from("profiles")
    .select("active_course_id, current_streak, total_xp")
    .eq("id", user.id)
    .maybeSingle();

  const activeCourse =
    courses.find((c) => c.id === profile?.active_course_id) || courses[0];

  if (!activeCourse) {
    return (
      <div className="rounded-3xl border-2 border-slate-200 bg-white p-8 text-center">
        <h1 className="text-xl font-black text-slate-800">
          No courses seeded yet
        </h1>
        <p className="mt-2 text-sm font-semibold text-slate-500">
          Run <code className="rounded bg-slate-100 px-1.5 py-0.5">supabase/seed.sql</code> in your Supabase SQL Editor to load all 6 languages.
        </p>
      </div>
    );
  }

  const { data: unitsData } = await supabase
    .from("units")
    .select("id, course_id, order_index, title, description")
    .eq("course_id", activeCourse.id)
    .order("order_index", { ascending: true });

  const unitIds = (unitsData || []).map((u) => u.id);

  const { data: lessonsData } = unitIds.length
    ? await supabase
        .from("lessons")
        .select("id, unit_id, order_index, title, xp_reward")
        .in("unit_id", unitIds)
        .order("order_index", { ascending: true })
    : { data: [] as Lesson[] };

  const units: UnitWithLessons[] = (unitsData || []).map((unit) => ({
    ...unit,
    lessons: (lessonsData || []).filter((l) => l.unit_id === unit.id),
  }));

  const { data: progressData } = await supabase
    .from("user_progress")
    .select("lesson_id")
    .eq("user_id", user.id);

  const completedLessonIds = (progressData || []).map((p) => p.lesson_id);

  const [{ data: questsData }, { data: questProgress }, { data: leaderboard }] =
    await Promise.all([
      supabase
        .from("daily_quests")
        .select("id, title, target_value, xp_bonus")
        .order("target_value", { ascending: true })
        .limit(3),
      supabase
        .from("user_quest_progress")
        .select("quest_id, current_value, completed")
        .eq("user_id", user.id)
        .eq("quest_date", todayIsoDate()),
      supabase
        .from("weekly_leaderboard")
        .select("user_id, weekly_xp")
        .order("weekly_xp", { ascending: false })
        .limit(50),
    ]);

  const questProgressMap = new Map(
    (questProgress || []).map((progress) => [progress.quest_id, progress])
  );
  const rankIndex = (leaderboard || []).findIndex(
    (entry) => entry.user_id === user.id
  );
  const leagueRank = rankIndex >= 0 ? rankIndex + 1 : null;

  return (
    <div className="mx-auto grid max-w-5xl gap-8 lg:grid-cols-[minmax(0,560px)_300px] lg:items-start">
      <WindingPath
        course={activeCourse}
        units={units}
        completedLessonIds={completedLessonIds}
      />

      <aside className="hidden space-y-4 lg:block">
        <section className="rounded-3xl border-2 border-slate-200 bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-black text-slate-800">Daily Quests</h2>
            <Link
              href="/quests"
              className="text-xs font-black uppercase tracking-wide text-sky-600 hover:text-sky-700"
            >
              View all
            </Link>
          </div>
          <div className="mt-4 space-y-4">
            {(questsData || []).map((quest) => {
              const progress = questProgressMap.get(quest.id);
              const current = progress?.current_value ?? 0;
              const percent = Math.min(
                100,
                Math.round((current / quest.target_value) * 100)
              );
              return (
                <div key={quest.id}>
                  <div className="mb-1.5 flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-center gap-2">
                      <Target className="h-4 w-4 shrink-0 text-amber-500" />
                      <p className="truncate text-sm font-extrabold text-slate-700">
                        {quest.title}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-black text-amber-600">
                      +{quest.xp_bonus}
                    </span>
                  </div>
                  <div className="h-3 overflow-hidden rounded-full bg-slate-200">
                    <div
                      className="h-full rounded-full bg-amber-400"
                      style={{ width: `${percent}%` }}
                    />
                  </div>
                  <p className="mt-1 text-right text-[11px] font-bold text-slate-400">
                    {current}/{quest.target_value}
                  </p>
                </div>
              );
            })}
            {(questsData || []).length === 0 && (
              <p className="text-sm font-semibold text-slate-400">
                Daily quests will appear here.
              </p>
            )}
          </div>
        </section>

        <section className="grid grid-cols-2 gap-3">
          <div className="rounded-3xl border-2 border-slate-200 bg-white p-4">
            <Flame className="h-6 w-6 fill-amber-400 text-amber-500" />
            <p className="mt-2 text-2xl font-black text-slate-800">
              {profile?.current_streak ?? 0}
            </p>
            <p className="text-xs font-extrabold uppercase text-slate-400">
              Day streak
            </p>
          </div>
          <div className="rounded-3xl border-2 border-slate-200 bg-white p-4">
            <Zap className="h-6 w-6 fill-sky-400 text-sky-500" />
            <p className="mt-2 text-2xl font-black text-slate-800">
              {profile?.total_xp ?? 0}
            </p>
            <p className="text-xs font-extrabold uppercase text-slate-400">
              Total XP
            </p>
          </div>
        </section>

        <Link
          href="/leaderboards"
          className="block rounded-3xl border-2 border-slate-200 bg-white p-5 transition-colors hover:border-amber-300"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-amber-100">
              <Trophy className="h-6 w-6 text-amber-500" />
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                Weekly League
              </p>
              <p className="mt-0.5 text-lg font-black text-slate-800">
                {leagueRank ? `Rank #${leagueRank}` : "Join the league"}
              </p>
            </div>
          </div>
        </Link>

        <Link
          href="/ai-practice"
          className="block rounded-3xl border-b-4 border-sky-600 bg-sky-500 p-5 text-white"
        >
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/20">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-sky-100">
                AI Lab
              </p>
              <p className="mt-0.5 text-lg font-black">Practice with AI</p>
            </div>
          </div>
        </Link>

        <Link
          href="/friends"
          className="flex items-center gap-2 rounded-2xl px-3 py-2 text-sm font-extrabold text-slate-500 hover:bg-white"
        >
          <Users className="h-4 w-4" />
          Friends
        </Link>
      </aside>
    </div>
  );
}
