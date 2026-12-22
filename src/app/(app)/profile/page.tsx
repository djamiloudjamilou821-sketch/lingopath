import { redirect } from "next/navigation";
import { ProfileClient } from "@/components/ProfileClient";
import { createClient } from "@/lib/supabase/server";
import type { Course, Profile } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function ProfilePage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/");

  const [{ data: profile }, { data: courses }, { count: completedCount }] =
    await Promise.all([
      supabase
        .from("profiles")
        .select(
          "id, username, avatar_url, total_xp, current_streak, longest_streak, hearts, last_active_date, active_course_id"
        )
        .eq("id", user.id)
        .single(),
      supabase
        .from("courses")
        .select("id, code, name, flag_emoji, description")
        .order("name", { ascending: true }),
      supabase
        .from("user_progress")
        .select("id", { count: "exact", head: true })
        .eq("user_id", user.id),
    ]);

  if (!profile) redirect("/");

  return (
    <ProfileClient
      profile={profile as Profile}
      courses={(courses as Course[]) || []}
      completedLessonsCount={completedCount || 0}
    />
  );
}
