import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { Exercise, Lesson, UnitWithLessons } from "@/types/database";

export async function GET(
  _request: Request,
  context: { params: { courseId: string } }
) {
  const { courseId } = context.params;
  const supabase = createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { data: course, error: courseErr } = await supabase
    .from("courses")
    .select("id, code, name, flag_emoji, description")
    .eq("id", courseId)
    .single();

  if (courseErr || !course) {
    return NextResponse.json({ error: "Course not found" }, { status: 404 });
  }

  const { data: unitsData } = await supabase
    .from("units")
    .select("id, course_id, order_index, title, description")
    .eq("course_id", courseId)
    .order("order_index", { ascending: true });

  const unitIds = (unitsData || []).map((u) => u.id);
  const { data: lessonsData } = unitIds.length
    ? await supabase
        .from("lessons")
        .select("id, unit_id, order_index, title, xp_reward")
        .in("unit_id", unitIds)
        .order("order_index", { ascending: true })
    : { data: [] as Lesson[] };

  const lessonIds = (lessonsData || []).map((l) => l.id);
  const { data: exercisesData } = lessonIds.length
    ? await supabase
        .from("exercises")
        .select(
          "id, lesson_id, order_index, type, prompt, correct_answer, options_json, translation_hint, audio_text"
        )
        .in("lesson_id", lessonIds)
        .order("order_index", { ascending: true })
    : { data: [] as Exercise[] };

  const units: UnitWithLessons[] = (unitsData || []).map((unit) => ({
    ...unit,
    lessons: (lessonsData || []).filter((l) => l.unit_id === unit.id),
  }));

  const exercisesByLesson: Record<string, Exercise[]> = {};
  for (const ex of exercisesData || []) {
    if (!exercisesByLesson[ex.lesson_id]) {
      exercisesByLesson[ex.lesson_id] = [];
    }
    exercisesByLesson[ex.lesson_id].push(ex as Exercise);
  }

  return NextResponse.json({
    course,
    units,
    exercisesByLesson,
    downloadedAt: new Date().toISOString(),
  });
}
