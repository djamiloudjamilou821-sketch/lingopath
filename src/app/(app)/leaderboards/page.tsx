import { redirect } from "next/navigation";
import { LeaderboardClient } from "@/components/LeaderboardClient";
import { createClient } from "@/lib/supabase/server";
import type { LeaderboardEntry } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function LeaderboardsPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/");

  const { data } = await supabase
    .from("weekly_leaderboard")
    .select("user_id, username, avatar_url, current_streak, total_xp, weekly_xp")
    .order("weekly_xp", { ascending: false })
    .limit(50);

  return (
    <LeaderboardClient
      entries={(data as LeaderboardEntry[]) || []}
      currentUserId={user.id}
    />
  );
}
