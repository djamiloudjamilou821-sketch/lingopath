"use client";

import React, { useState } from "react";
import { Search, UserPlus, Check, X, Flame, Zap, Users } from "lucide-react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { TactileButton } from "@/components/ui/TactileButton";
import type { FriendshipRow } from "@/types/database";

interface SearchResult {
  id: string;
  username: string;
  avatar_url: string | null;
  total_xp: number;
  current_streak: number;
}

interface FriendsClientProps {
  currentUserId: string;
  initialFriendships: FriendshipRow[];
}

export function FriendsClient({
  currentUserId,
  initialFriendships,
}: FriendsClientProps) {
  const [query, setQuery] = useState("");
  const [searching, setSearching] = useState(false);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [friendships, setFriendships] = useState<FriendshipRow[]>(initialFriendships);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const router = useRouter();

  const existingIds = new Set(
    friendships.map((f) => f.other_profile.id)
  );

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = query.trim();
    if (!trimmed) return;
    setSearching(true);
    setStatusMsg(null);
    try {
      const supabase = createClient();
      const { data } = await supabase
        .from("profiles")
        .select("id, username, avatar_url, total_xp, current_streak")
        .ilike("username", `%${trimmed}%`)
        .neq("id", currentUserId)
        .limit(12);
      setResults((data as SearchResult[]) || []);
    } finally {
      setSearching(false);
    }
  };

  const handleSendRequest = async (target: SearchResult) => {
    setStatusMsg(null);
    const supabase = createClient();
    const { data, error } = await supabase
      .from("friendships")
      .insert({
        requester_id: currentUserId,
        addressee_id: target.id,
        status: "pending",
      })
      .select("id, requester_id, addressee_id, status, created_at")
      .single();

    if (error) {
      setStatusMsg(
        error.code === "23505"
          ? "Friend request already exists."
          : error.message
      );
      return;
    }

    if (data) {
      setFriendships((prev) => [
        ...prev,
        {
          id: data.id,
          requester_id: data.requester_id,
          addressee_id: data.addressee_id,
          status: data.status,
          created_at: data.created_at,
          other_profile: target,
          direction: "outgoing",
        },
      ]);
      setStatusMsg(`Friend request sent to ${target.username}!`);
      router.refresh();
    }
  };

  const handleRespond = async (id: string, accept: boolean) => {
    const supabase = createClient();
    if (accept) {
      await supabase
        .from("friendships")
        .update({ status: "accepted" })
        .eq("id", id);
      setFriendships((prev) =>
        prev.map((f) => (f.id === id ? { ...f, status: "accepted" } : f))
      );
    } else {
      await supabase.from("friendships").delete().eq("id", id);
      setFriendships((prev) => prev.filter((f) => f.id !== id));
    }
    router.refresh();
  };

  const accepted = friendships.filter((f) => f.status === "accepted");
  const incoming = friendships.filter(
    (f) => f.status === "pending" && f.direction === "incoming"
  );
  const outgoing = friendships.filter(
    (f) => f.status === "pending" && f.direction === "outgoing"
  );

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div className="rounded-3xl border-b-4 border-emerald-600 bg-emerald-500 px-6 py-6 text-white">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-100">
              Social Learning
            </p>
            <h1 className="mt-1 text-2xl font-black sm:text-3xl">Friends</h1>
            <p className="mt-1 text-sm font-semibold text-emerald-50">
              Find friends by username and cheer on each other&apos;s streaks.
            </p>
          </div>
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-white/20">
            <Users className="h-9 w-9 text-white" />
          </div>
        </div>
      </div>

      {/* Search Form */}
      <form onSubmit={handleSearch} className="flex gap-2">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search username..."
            className="w-full rounded-2xl border-2 border-slate-200 bg-white py-3 pl-11 pr-4 text-sm font-bold text-slate-700 placeholder:text-slate-400 focus:border-sky-400 focus:outline-none"
          />
        </div>
        <TactileButton type="submit" variant="blue" disabled={searching}>
          {searching ? "..." : "Search"}
        </TactileButton>
      </form>

      {statusMsg && (
        <div className="rounded-2xl border-2 border-sky-200 bg-sky-50 px-4 py-3 text-sm font-bold text-sky-700">
          {statusMsg}
        </div>
      )}

      {/* Search Results */}
      {results.length > 0 && (
        <section className="rounded-3xl border-2 border-slate-200 bg-white p-5 shadow-tactile-card space-y-3">
          <h2 className="text-sm font-black uppercase tracking-wider text-slate-400">
            Search Results
          </h2>
          {results.map((user) => {
            const alreadyConnected = existingIds.has(user.id);
            return (
              <div
                key={user.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-3"
              >
                <div className="min-w-0">
                  <p className="truncate text-sm font-extrabold text-slate-800">
                    {user.username}
                  </p>
                  <p className="text-xs font-bold text-slate-500">
                    {user.total_xp} XP · {user.current_streak}d streak
                  </p>
                </div>
                {alreadyConnected ? (
                  <span className="rounded-xl bg-slate-200 px-3 py-1.5 text-xs font-extrabold text-slate-500">
                    Added
                  </span>
                ) : (
                  <TactileButton
                    variant="green"
                    size="sm"
                    onClick={() => handleSendRequest(user)}
                  >
                    <UserPlus className="h-4 w-4" />
                    Add
                  </TactileButton>
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* Incoming Requests */}
      {incoming.length > 0 && (
        <section className="rounded-3xl border-2 border-amber-200 bg-amber-50 p-5 space-y-3">
          <h2 className="text-sm font-black uppercase tracking-wider text-amber-700">
            Friend Requests ({incoming.length})
          </h2>
          {incoming.map((req) => (
            <div
              key={req.id}
              className="flex items-center justify-between gap-3 rounded-2xl bg-white p-3.5 shadow-sm"
            >
              <div>
                <p className="text-sm font-extrabold text-slate-800">
                  {req.other_profile.username}
                </p>
                <p className="text-xs font-bold text-slate-500">
                  {req.other_profile.total_xp} XP
                </p>
              </div>
              <div className="flex gap-2">
                <TactileButton
                  variant="green"
                  size="sm"
                  onClick={() => handleRespond(req.id, true)}
                >
                  <Check className="h-4 w-4" />
                </TactileButton>
                <TactileButton
                  variant="outline"
                  size="sm"
                  onClick={() => handleRespond(req.id, false)}
                >
                  <X className="h-4 w-4" />
                </TactileButton>
              </div>
            </div>
          ))}
        </section>
      )}

      {/* Accepted Friends */}
      <section className="rounded-3xl border-2 border-slate-200 bg-white p-5 shadow-tactile-card space-y-3">
        <h2 className="text-sm font-black uppercase tracking-wider text-slate-400">
          Your Friends ({accepted.length})
        </h2>
        {accepted.length === 0 ? (
          <p className="py-4 text-center text-sm font-bold text-slate-400">
            No friends yet—search by username above to connect!
          </p>
        ) : (
          <div className="space-y-2.5">
            {accepted.map((f) => (
              <div
                key={f.id}
                className="flex items-center justify-between gap-3 rounded-2xl border border-slate-100 bg-slate-50 p-3.5"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sky-500 text-xs font-black text-white">
                    {f.other_profile.username.slice(0, 2).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-extrabold text-slate-800">
                      {f.other_profile.username}
                    </p>
                    <p className="flex items-center gap-1 text-xs font-bold text-amber-500">
                      <Flame className="h-3.5 w-3.5 fill-amber-400" />
                      {f.other_profile.current_streak} day streak
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-1 rounded-xl bg-white px-3 py-1.5 text-sm font-black text-slate-700 border border-slate-200">
                  <Zap className="h-4 w-4 fill-sky-400 text-sky-500" />
                  {f.other_profile.total_xp}
                </div>
              </div>
            ))}
          </div>
        )}

        {outgoing.length > 0 && (
          <div className="pt-3 border-t border-slate-100">
            <p className="text-xs font-bold text-slate-400">
              Pending sent: {outgoing.map((o) => o.other_profile.username).join(", ")}
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
