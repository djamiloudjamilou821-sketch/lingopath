import { redirect } from "next/navigation";
import { WindingPath } from "@/components/WindingPath";
import { createClient } from "@/lib/supabase/server";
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
    .select("active_course_id")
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

  return (
    <WindingPath
      course={activeCourse}
      units={units}
      completedLessonIds={completedLessonIds}
    />
  );
}
