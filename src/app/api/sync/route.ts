import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { computeUpdatedStreak, todayIsoDate } from "@/lib/utils";

const eventSchema = z.object({
  client_event_id: z.string().min(4).max(120),
  type: z.literal("lesson_complete"),
  lesson_id: z.string().uuid(),
  course_id: z.string().uuid(),
  xp_earned: z.number().int().min(1).max(200),
  score_percent: z.number().int().min(0).max(100),
  hearts_lost: z.number().int().min(0).max(5).default(0),
  completed_at: z.string().datetime().optional(),
});

const syncBodySchema = z.object({
  events: z.array(eventSchema).min(1).max(50),
});

export async function POST(request: Request) {
  try {
    const supabase = createClient();
    const {
      data: { user },
      error: authError,
    } = await supabase.auth.getUser();

    if (authError || !user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = syncBodySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid sync payload", details: parsed.error.flatten() },
        { status: 400 }
      );
    }

    const { data: profile, error: profileErr } = await supabase
      .from("profiles")
      .select("id, total_xp, current_streak, longest_streak, hearts, last_active_date")
      .eq("id", user.id)
      .single();

    if (profileErr || !profile) {
      return NextResponse.json({ error: "Profile not found" }, { status: 404 });
    }

    const { data: quests } = await supabase
      .from("daily_quests")
      .select("id, metric, target_value");

    let totalXpDelta = 0;
    let lessonsDelta = 0;
    let perfectLessonsDelta = 0;
    let heartsDelta = 0;
    let streakState = {
      current_streak: profile.current_streak,
      longest_streak: profile.longest_streak,
      last_active_date: profile.last_active_date,
    };

    const syncedIds: string[] = [];

    for (const event of parsed.data.events) {
      // Idempotency check using weekly_xp_logs.client_event_id
      const { data: existingLog } = await supabase
        .from("weekly_xp_logs")
        .select("id")
        .eq("client_event_id", event.client_event_id)
        .maybeSingle();

      if (existingLog) {
        syncedIds.push(event.client_event_id);
        continue;
      }

      const completedAt = event.completed_at || new Date().toISOString();
      const eventDate = completedAt.slice(0, 10);

      // Record weekly XP log
      const { error: logErr } = await supabase.from("weekly_xp_logs").insert({
        user_id: user.id,
        course_id: event.course_id,
        xp_earned: event.xp_earned,
        source: "lesson",
        client_event_id: event.client_event_id,
        created_at: completedAt,
      });

      if (logErr) {
        // Unique conflict means already synced
        if (logErr.code === "23505") {
          syncedIds.push(event.client_event_id);
          continue;
        }
        return NextResponse.json({ error: logErr.message }, { status: 500 });
      }

      // Upsert user_progress keeping best score
      const { data: prevProgress } = await supabase
        .from("user_progress")
        .select("id, score_percent")
        .eq("user_id", user.id)
        .eq("lesson_id", event.lesson_id)
        .maybeSingle();

      if (!prevProgress) {
        await supabase.from("user_progress").insert({
          user_id: user.id,
          lesson_id: event.lesson_id,
          score_percent: event.score_percent,
          completed_at: completedAt,
        });
      } else if (event.score_percent >= prevProgress.score_percent) {
        await supabase
          .from("user_progress")
          .update({
            score_percent: event.score_percent,
            completed_at: completedAt,
          })
          .eq("id", prevProgress.id);
      }

      totalXpDelta += event.xp_earned;
      lessonsDelta += 1;
      if (event.score_percent === 100) perfectLessonsDelta += 1;
      heartsDelta += event.hearts_lost;
      streakState = computeUpdatedStreak(
        streakState.current_streak,
        streakState.longest_streak,
        streakState.last_active_date,
        eventDate
      );

      syncedIds.push(event.client_event_id);
    }

    const updatedHearts = Math.max(0, Math.min(5, profile.hearts - heartsDelta));
    const updatedXp = profile.total_xp + totalXpDelta;

    if (totalXpDelta > 0 || heartsDelta > 0) {
      await supabase
        .from("profiles")
        .update({
          total_xp: updatedXp,
          current_streak: streakState.current_streak,
          longest_streak: streakState.longest_streak,
          last_active_date: streakState.last_active_date,
          hearts: updatedHearts,
        })
        .eq("id", user.id);
    }

    // Update daily quest progress for today
    const questDate = todayIsoDate();
    if (quests && (totalXpDelta > 0 || lessonsDelta > 0)) {
      for (const quest of quests) {
        const increment =
          quest.metric === "xp"
            ? totalXpDelta
            : quest.metric === "lessons"
              ? lessonsDelta
              : perfectLessonsDelta;

        if (increment <= 0) continue;

        const { data: existingQP } = await supabase
          .from("user_quest_progress")
          .select("id, current_value, completed, claimed")
          .eq("user_id", user.id)
          .eq("quest_id", quest.id)
          .eq("quest_date", questDate)
          .maybeSingle();

        if (!existingQP) {
          const nextVal = Math.min(quest.target_value, increment);
          await supabase.from("user_quest_progress").insert({
            user_id: user.id,
            quest_id: quest.id,
            quest_date: questDate,
            current_value: nextVal,
            completed: nextVal >= quest.target_value,
            claimed: false,
          });
        } else {
          const nextVal = Math.min(quest.target_value, existingQP.current_value + increment);
          await supabase
            .from("user_quest_progress")
            .update({
              current_value: nextVal,
              completed: existingQP.completed || nextVal >= quest.target_value,
              updated_at: new Date().toISOString(),
            })
            .eq("id", existingQP.id);
        }
      }
    }

    return NextResponse.json({
      syncedIds,
      total_xp: updatedXp,
      current_streak: streakState.current_streak,
      longest_streak: streakState.longest_streak,
      hearts: updatedHearts,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Sync failed" },
      { status: 500 }
    );
  }
}
