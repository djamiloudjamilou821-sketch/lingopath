import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { todayIsoDate } from "@/lib/utils";

const claimSchema = z.object({
  quest_id: z.string().uuid(),
});

export async function POST(request: Request) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json();
  const parsed = claimSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid quest_id" }, { status: 400 });
  }

  const questDate = todayIsoDate();
  const { data: quest } = await supabase
    .from("daily_quests")
    .select("id, xp_bonus")
    .eq("id", parsed.data.quest_id)
    .single();

  if (!quest) {
    return NextResponse.json({ error: "Quest not found" }, { status: 404 });
  }

  const { data: progress } = await supabase
    .from("user_quest_progress")
    .select("id, completed, claimed")
    .eq("user_id", user.id)
    .eq("quest_id", quest.id)
    .eq("quest_date", questDate)
    .single();

  if (!progress || !progress.completed) {
    return NextResponse.json({ error: "Quest not completed yet" }, { status: 400 });
  }

  if (progress.claimed) {
    return NextResponse.json({ error: "Reward already claimed" }, { status: 409 });
  }

  await supabase
    .from("user_quest_progress")
    .update({ claimed: true, updated_at: new Date().toISOString() })
    .eq("id", progress.id);

  const { data: profile } = await supabase
    .from("profiles")
    .select("total_xp, active_course_id")
    .eq("id", user.id)
    .single();

  const newTotalXp = (profile?.total_xp || 0) + quest.xp_bonus;

  await supabase
    .from("profiles")
    .update({ total_xp: newTotalXp })
    .eq("id", user.id);

  await supabase.from("weekly_xp_logs").insert({
    user_id: user.id,
    course_id: profile?.active_course_id || null,
    xp_earned: quest.xp_bonus,
    source: "quest_bonus",
    client_event_id: `quest:${user.id}:${quest.id}:${questDate}`,
  });

  return NextResponse.json({
    claimed: true,
    xp_bonus: quest.xp_bonus,
    total_xp: newTotalXp,
  });
}
