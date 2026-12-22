import { redirect } from "next/navigation";
import { FriendsClient } from "@/components/FriendsClient";
import { createClient } from "@/lib/supabase/server";
import type { FriendshipRow, FriendshipStatus } from "@/types/database";

export const dynamic = "force-dynamic";

export default async function FriendsPage() {
  const supabase = createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) redirect("/");

  const { data: rawFriendships } = await supabase
    .from("friendships")
    .select("id, requester_id, addressee_id, status, created_at")
    .or(`requester_id.eq.${user.id},addressee_id.eq.${user.id}`);

  const rows = rawFriendships || [];
  const otherIds = Array.from(
    new Set(
      rows.map((r) =>
        r.requester_id === user.id ? r.addressee_id : r.requester_id
      )
    )
  );

  const { data: otherProfiles } = otherIds.length
    ? await supabase
        .from("profiles")
        .select("id, username, avatar_url, total_xp, current_streak")
        .in("id", otherIds)
    : { data: [] };

  const profileMap = new Map(
    (otherProfiles || []).map((p) => [p.id, p])
  );

  const friendships: FriendshipRow[] = rows
    .map((r) => {
      const isOutgoing = r.requester_id === user.id;
      const otherId = isOutgoing ? r.addressee_id : r.requester_id;
      const other = profileMap.get(otherId);
      if (!other) return null;
      return {
        id: r.id,
        requester_id: r.requester_id,
        addressee_id: r.addressee_id,
        status: r.status as FriendshipStatus,
        created_at: r.created_at,
        other_profile: other,
        direction: isOutgoing ? "outgoing" : "incoming",
      } satisfies FriendshipRow;
    })
    .filter((f): f is FriendshipRow => f !== null);

  return (
    <FriendsClient
      currentUserId={user.id}
      initialFriendships={friendships}
    />
  );
}
