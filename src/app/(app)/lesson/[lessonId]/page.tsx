import { redirect } from "next/navigation";
import { LessonEngine } from "@/components/LessonEngine";
import { createClient } from "@/lib/supabase/server";
import type { Exercise, LessonPack } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function LessonPage({
  params,
}: {
  params: { lessonId: string };
}) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/");

  const { data: profile } = await supabase
    .from("profiles")
    .select("hearts, current_streak")
    .eq("id", user.id)
    .maybeSingle();

  const { data: lessonRow } = await supabase
    .from("lessons")
    .select("id, unit_id, order_index, title, xp_reward")
    .eq("id", params.lessonId)
    .maybeSingle();

  let lessonPack: LessonPack | null = null;

  if (lessonRow) {
    const { data: unitRow } = await supabase
      .from("units")
      .select("id, title, course_id")
      .eq("id", lessonRow.unit_id)
      .maybeSingle();

    const { data: courseRow } = unitRow
      ? await supabase
          .from("courses")
          .select("id, code, name")
          .eq("id", unitRow.course_id)
          .maybeSingle()
      : { data: null };

    const { data: exercisesData } = await supabase
      .from("exercises")
      .select(
        "id, lesson_id, order_index, type, prompt, correct_answer, options_json, translation_hint, audio_text"
      )
      .eq("lesson_id", lessonRow.id)
      .order("order_index", { ascending: true });

    if (unitRow && courseRow) {
      lessonPack = {
        ...lessonRow,
        unit_title: unitRow.title,
        course_id: courseRow.id,
        course_code: courseRow.code,
        course_name: courseRow.name,
        exercises: (exercisesData as Exercise[]) || [],
      };
    }
  }

  return (
    <LessonEngine
      initialLesson={lessonPack}
      lessonId={params.lessonId}
      initialHearts={profile?.hearts ?? 5}
      initialStreak={profile?.current_streak ?? 0}
    />
  );
}
