"use client";

import React, { useState } from "react";
import { Sparkles, WifiOff, Trophy, Volume2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { TactileButton } from "@/components/ui/TactileButton";

const LANGUAGES = [
  { flag: "🇪🇸", name: "Spanish", greeting: "¡Hola!" },
  { flag: "🇬🇧", name: "English", greeting: "Hello!" },
  { flag: "🇳🇬", name: "Hausa", greeting: "Sannu!" },
  { flag: "🇳🇪", name: "Zarma (Niger)", greeting: "Mate ni go?" },
  { flag: "🇨🇳", name: "Mandarin Chinese", greeting: "你好!" },
  { flag: "🇫🇷", name: "French", greeting: "Bonjour!" },
];

export function LandingLogin({ errorParam }: { errorParam?: string }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(
    errorParam === "auth_failed" ? "Google sign-in was cancelled or failed. Please try again." : null
  );

  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback?next=/learn`;
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: {
          redirectTo,
          queryParams: {
            prompt: "select_account",
          },
        },
      });
      if (oauthError) {
        setError(oauthError.message);
        setLoading(false);
      }
    } catch {
      setError("Could not start Google sign-in. Check your Supabase configuration.");
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-white">
      {/* Header */}
      <header className="mx-auto flex max-w-5xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2.5 text-2xl font-black tracking-tight text-emerald-500">
          <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-emerald-500 text-xl text-white shadow-tactile-green">
            🦉
          </span>
          LingoPath
        </div>
        <span className="rounded-full bg-sky-50 px-3 py-1 text-xs font-extrabold uppercase tracking-wider text-sky-600">
          6 Languages
        </span>
      </header>

      {/* Hero */}
      <main className="mx-auto grid max-w-5xl items-center gap-12 px-6 pb-20 pt-8 lg:grid-cols-2 lg:pt-14">
        <div className="text-center lg:text-left">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border-2 border-emerald-200 bg-emerald-50 px-4 py-1.5 text-xs font-extrabold uppercase tracking-wider text-emerald-600">
            <Sparkles className="h-4 w-4" />
            Fun, Free &amp; Offline-Ready
          </div>
          <h1 className="text-4xl font-black leading-tight text-slate-800 sm:text-5xl">
            The playful way to master{" "}
            <span className="text-emerald-500">6 languages</span>.
          </h1>
          <p className="mt-4 max-w-lg text-base font-semibold leading-relaxed text-slate-500 mx-auto lg:mx-0">
            Bite-sized interactive lessons with spoken audio, streaks, daily
            quests, weekly leaderboards, and offline caching so you can practice
            anywhere.
          </p>

          {error && (
            <div className="mt-5 rounded-2xl border-2 border-coral-200 bg-coral-50 px-4 py-3 text-sm font-bold text-coral-600">
              {error}
            </div>
          )}

          <div className="mt-8 flex flex-col gap-3 sm:max-w-sm mx-auto lg:mx-0">
            <TactileButton
              variant="green"
              size="lg"
              fullWidth
              onClick={handleGoogleSignIn}
              disabled={loading}
            >
              <svg className="h-5 w-5" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#ffffff"
                  d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27 3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10 5.35 0 9.25-3.67 9.25-9.09 0-1.15-.15-1.81-.15-1.81z"
                />
              </svg>
              {loading ? "Connecting..." : "Continue with Google"}
            </TactileButton>
            <p className="text-center text-xs font-semibold text-slate-400 lg:text-left">
              Your profile, streak, and XP are saved securely with Supabase Auth.
            </p>
          </div>
        </div>

        {/* Supported Languages Showcase Grid */}
        <div className="rounded-3xl border-2 border-slate-200 bg-slate-50 p-6 shadow-tactile-card">
          <p className="mb-4 text-xs font-extrabold uppercase tracking-wider text-slate-400">
            Choose a course anytime without losing progress
          </p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {LANGUAGES.map((lang) => (
              <div
                key={lang.name}
                className="flex flex-col items-center rounded-2xl border-2 border-slate-200 bg-white p-4 text-center shadow-tactile-card"
              >
                <span className="text-4xl">{lang.flag}</span>
                <span className="mt-2 text-sm font-extrabold text-slate-800">
                  {lang.name}
                </span>
                <span className="mt-0.5 text-xs font-bold text-emerald-600">
                  {lang.greeting}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-5 grid grid-cols-3 gap-2 text-center">
            <div className="rounded-xl bg-white p-2.5 border border-slate-200">
              <Volume2 className="mx-auto h-4 w-4 text-sky-500" />
              <p className="mt-1 text-[11px] font-extrabold text-slate-600">
                Cloud + Local TTS
              </p>
            </div>
            <div className="rounded-xl bg-white p-2.5 border border-slate-200">
              <WifiOff className="mx-auto h-4 w-4 text-amber-500" />
              <p className="mt-1 text-[11px] font-extrabold text-slate-600">
                Offline Sync
              </p>
            </div>
            <div className="rounded-xl bg-white p-2.5 border border-slate-200">
              <Trophy className="mx-auto h-4 w-4 text-emerald-500" />
              <p className="mt-1 text-[11px] font-extrabold text-slate-600">
                Weekly Ranks
              </p>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
