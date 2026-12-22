import { redirect } from "next/navigation";
import { QuestsClient } from "@/components/QuestsClient";
import { createClient } from "@/lib/supabase/server";
import { todayIsoDate } from "@/lib/utils";
import type { DailyQuest, DailyQuestWithProgress } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function QuestsPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/");

  const questDate = todayIsoDate();

  const { data: questsData } = await supabase
    .from("daily_quests")
    .select("id, code, title, description, metric, target_value, xp_bonus")
    .order("target_value", { ascending: true });

  const { data: progressData } = await supabase
    .from("user_quest_progress")
    .select("quest_id, current_value, completed, claimed")
    .eq("user_id", user.id)
    .eq("quest_date", questDate);

  const progressMap = new Map(
    (progressData || []).map((p) => [p.quest_id, p])
  );

  const merged: DailyQuestWithProgress[] = ((questsData as DailyQuest[]) || []).map(
    (quest) => {
      const p = progressMap.get(quest.id);
      return {
        ...quest,
        current_value: p?.current_value ?? 0,
        completed: p?.completed ?? false,
        claimed: p?.claimed ?? false,
      };
    }
  );

  return <QuestsClient initialQuests={merged} />;
}
