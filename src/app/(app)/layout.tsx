import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { createClient } from "@/lib/supabase/server";
import type { Course, Profile } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function AppLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/");
  }

  const { data: coursesData } = await supabase
    .from("courses")
    .select("id, code, name, flag_emoji, description")
    .order("name", { ascending: true });

  const courses: Course[] = (coursesData as Course[]) || [];

  let { data: profileData } = await supabase
    .from("profiles")
    .select(
      "id, username, avatar_url, total_xp, current_streak, longest_streak, hearts, last_active_date, active_course_id"
    )
    .eq("id", user.id)
    .maybeSingle();

  // Safety fallback if profile trigger hasn't populated yet
  if (!profileData) {
    const fallbackName =
      (user.user_metadata?.full_name as string | undefined)
        ?.toLowerCase()
        .replace(/[^a-z0-9_]/g, "")
        .slice(0, 16) || `learner_${user.id.slice(0, 6)}`;

    const defaultCourseId = courses[0]?.id || null;
    const { data: inserted } = await supabase
      .from("profiles")
      .upsert({
        id: user.id,
        username: `${fallbackName}_${user.id.slice(0, 4)}`,
        avatar_url: (user.user_metadata?.avatar_url as string | undefined) || null,
        active_course_id: defaultCourseId,
        hearts: 5,
      })
      .select(
        "id, username, avatar_url, total_xp, current_streak, longest_streak, hearts, last_active_date, active_course_id"
      )
      .single();
    profileData = inserted;
  }

  const profile: Profile = (profileData as Profile) || {
    id: user.id,
    username: user.email?.split("@")[0] || "learner",
    avatar_url: null,
    total_xp: 0,
    current_streak: 0,
    longest_streak: 0,
    hearts: 5,
    last_active_date: null,
    active_course_id: courses[0]?.id || null,
  };

  return (
    <AppShell profile={profile} courses={courses}>
      {children}
    </AppShell>
  );
}
