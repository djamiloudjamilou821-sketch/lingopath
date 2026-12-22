"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  X,
  Heart,
  Volume2,
  Turtle,
  CheckCircle2,
  XCircle,
  Trophy,
  Flame,
  Zap,
  Target,
  Sparkles,
} from "lucide-react";
import { TactileButton } from "@/components/ui/TactileButton";
import { OutOfHeartsModal } from "@/components/OutOfHeartsModal";
import {
  playCorrectSound,
  playLessonCompleteSound,
  playWrongSound,
  speakText,
} from "@/lib/audio";
import {
  enqueueSyncEvent,
  findCachedLessonOffline,
  flushSyncQueue,
} from "@/lib/offline-db";
import { cn, normalizeAnswer } from "@/lib/utils";
import type { Exercise, LessonPack } from "@/types/database";

interface LessonEngineProps {
  initialLesson: LessonPack | null;
  lessonId: string;
  initialHearts: number;
  initialStreak: number;
}

type FeedbackState = "idle" | "correct" | "wrong";

export function LessonEngine({
  initialLesson,
  lessonId,
  initialHearts,
  initialStreak,
}: LessonEngineProps) {
  const router = useRouter();
  const [lesson, setLesson] = useState<LessonPack | null>(initialLesson);
  const [loadingOffline, setLoadingOffline] = useState(!initialLesson);
  const [hearts, setHearts] = useState(Math.max(1, initialHearts));
  const [heartsLost, setHeartsLost] = useState(0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<string>("");
  const [selectedTiles, setSelectedTiles] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<FeedbackState>("idle");
  const [correctCount, setCorrectCount] = useState(0);
  const [showOutOfHearts, setShowOutOfHearts] = useState(false);
  const [completed, setCompleted] = useState(false);
  const [syncStatus, setSyncStatus] = useState<"syncing" | "synced" | "offline">("syncing");
  const [earnedXp, setEarnedXp] = useState(0);
  const [updatedStreak, setUpdatedStreak] = useState(initialStreak);

  // Native language guide + AI Tutor explanation state
  const [nativeLanguage, setNativeLanguage] = useState("English");
  const [lastUserAnswer, setLastUserAnswer] = useState("");
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);
  const [explaining, setExplaining] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("lingopath_native_language");
    if (saved) setNativeLanguage(saved);
  }, []);

  const handleNativeLanguageChange = (lang: string) => {
    setNativeLanguage(lang);
    localStorage.setItem("lingopath_native_language", lang);
  };

  useEffect(() => {
    if (initialLesson) return;
    findCachedLessonOffline(lessonId).then((cached) => {
      if (cached) {
        setLesson({
          ...cached.lesson,
          unit_title: cached.unitTitle,
          course_id: cached.course.id,
          course_code: cached.course.code,
          course_name: cached.course.name,
          exercises: cached.exercises,
        });
      }
      setLoadingOffline(false);
    });
  }, [initialLesson, lessonId]);

  const exercises = lesson?.exercises || [];
  const currentExercise: Exercise | undefined = exercises[currentIndex];
  const progressPercent = exercises.length
    ? Math.round(((completed ? exercises.length : currentIndex) / exercises.length) * 100)
    : 0;

  const shuffledWordTiles = useMemo(() => {
    if (!currentExercise || currentExercise.type !== "word_bank") return [];
    const options = Array.isArray(currentExercise.options_json)
      ? currentExercise.options_json
      : [];
    return [...options].map((word, idx) => ({ word, key: idx }));
  }, [currentExercise]);

  const resetInputs = () => {
    setSelectedOption("");
    setSelectedTiles([]);
    setFeedback("idle");
    setAiExplanation(null);
  };

  const canCheck = (() => {
    if (!currentExercise || feedback !== "idle") return false;
    if (currentExercise.type === "word_bank") return selectedTiles.length > 0;
    return selectedOption.trim().length > 0;
  })();

  const handleCheck = () => {
    if (!currentExercise || !canCheck) return;

    const userAnswer =
      currentExercise.type === "word_bank"
        ? selectedTiles.map((idx) => shuffledWordTiles[idx]?.word || "").join(" ")
        : selectedOption;

    setLastUserAnswer(userAnswer);

    const isCorrect =
      normalizeAnswer(userAnswer) === normalizeAnswer(currentExercise.correct_answer);

    if (isCorrect) {
      playCorrectSound();
      setFeedback("correct");
      setCorrectCount((prev) => prev + 1);
    } else {
      playWrongSound();
      setFeedback("wrong");
      setHeartsLost((prev) => prev + 1);
      setHearts((prev) => {
        const next = Math.max(0, prev - 1);
        if (next === 0) {
          setTimeout(() => setShowOutOfHearts(true), 650);
        }
        return next;
      });
    }
  };

  const handleExplain = async () => {
    if (!currentExercise || !lesson || explaining) return;
    setExplaining(true);
    setAiExplanation(null);
    try {
      const res = await fetch("/api/ai/explain", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: currentExercise.prompt,
          userAnswer: lastUserAnswer,
          correctAnswer: currentExercise.correct_answer,
          targetLanguage: lesson.course_name,
          nativeLanguage,
        }),
      });
      const data = await res.json();
      setAiExplanation(
        data.explanation || data.error || "Could not load explanation right now."
      );
    } catch {
      setAiExplanation("Connect to the internet to ask the AI tutor.");
    } finally {
      setExplaining(false);
    }
  };

  const finishLesson = async (finalCorrectCount: number) => {
    if (!lesson) return;
    playLessonCompleteSound();

    const accuracy = exercises.length
      ? Math.round((finalCorrectCount / exercises.length) * 100)
      : 100;
    const bonusXp = accuracy === 100 ? 10 : 0;
    const xpTotal = lesson.xp_reward + bonusXp;
    setEarnedXp(xpTotal);
    setCompleted(true);

    const event = {
      client_event_id: `lesson:${lesson.id}:${Date.now()}:${Math.random().toString(36).slice(2, 8)}`,
      type: "lesson_complete" as const,
      lesson_id: lesson.id,
      course_id: lesson.course_id,
      xp_earned: xpTotal,
      score_percent: accuracy,
      hearts_lost: heartsLost,
      completed_at: new Date().toISOString(),
    };

    await enqueueSyncEvent(event);

    if (navigator.onLine) {
      setSyncStatus("syncing");
      const res = await flushSyncQueue();
      if (res.synced > 0) {
        setSyncStatus("synced");
        setUpdatedStreak((prev) => Math.max(prev, 1));
      } else {
        setSyncStatus("offline");
      }
    } else {
      setSyncStatus("offline");
    }
  };

  const handleContinue = () => {
    if (hearts === 0) {
      setShowOutOfHearts(true);
      return;
    }

    if (currentIndex + 1 >= exercises.length) {
      finishLesson(correctCount);
      return;
    }

    setCurrentIndex((prev) => prev + 1);
    resetInputs();
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.matches("input, textarea, select")) return;

      if (
        feedback === "idle" &&
        currentExercise &&
        (currentExercise.type === "multiple_choice" ||
          currentExercise.type === "fill_in_the_blank")
      ) {
        const optionIndex = Number(event.key) - 1;
        const options = Array.isArray(currentExercise.options_json)
          ? currentExercise.options_json
          : [];
        if (
          /^[1-4]$/.test(event.key) &&
          optionIndex >= 0 &&
          optionIndex < options.length
        ) {
          event.preventDefault();
          setSelectedOption(String(options[optionIndex]));
        }
      }

      if (
        feedback === "idle" &&
        currentExercise?.type === "word_bank" &&
        /^[1-4]$/.test(event.key)
      ) {
        const tileIndex = Number(event.key) - 1;
        const availableTile = shuffledWordTiles[tileIndex];
        if (availableTile && !selectedTiles.includes(availableTile.key)) {
          event.preventDefault();
          setSelectedTiles((previous) => [...previous, availableTile.key]);
        }
      }

      if (event.key === "Enter") {
        event.preventDefault();
        if (feedback === "idle" && canCheck) {
          handleCheck();
        } else if (feedback !== "idle") {
          handleContinue();
        }
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  if (loadingOffline) {
    return (
      <div className="flex min-h-screen items-center justify-center p-6 text-center">
        <p className="text-lg font-extrabold text-slate-500">Loading lesson...</p>
      </div>
    );
  }

  if (!lesson || exercises.length === 0) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <h1 className="text-2xl font-black text-slate-800">Lesson not available</h1>
        <p className="max-w-sm text-sm font-semibold text-slate-500">
          Connect to the internet or download this course in Profile for offline practice.
        </p>
        <TactileButton variant="green" onClick={() => router.push("/learn")}>
          Back to Learn Path
        </TactileButton>
      </div>
    );
  }

  if (completed) {
    const accuracy = Math.round((correctCount / exercises.length) * 100);
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-white px-4 py-10">
        <div className="w-full max-w-md text-center animate-bounce-in">
          <div className="mx-auto mb-5 flex h-24 w-24 items-center justify-center rounded-full bg-amber-100">
            <Trophy className="h-12 w-12 text-amber-500" />
          </div>
          <h1 className="text-3xl font-black text-amber-500">Lesson Complete!</h1>
          <p className="mt-2 text-sm font-bold text-slate-500">
            {lesson.course_name} · {lesson.title}
          </p>

          <div className="mt-8 grid grid-cols-3 gap-3">
            <div className="rounded-2xl border-2 border-amber-300 bg-amber-50 p-4">
              <Zap className="mx-auto h-6 w-6 text-amber-500" />
              <p className="mt-1 text-xl font-black text-amber-600">+{earnedXp}</p>
              <p className="text-[11px] font-extrabold uppercase text-amber-600/80">
                Total XP
              </p>
            </div>
            <div className="rounded-2xl border-2 border-emerald-300 bg-emerald-50 p-4">
              <Target className="mx-auto h-6 w-6 text-emerald-500" />
              <p className="mt-1 text-xl font-black text-emerald-600">{accuracy}%</p>
              <p className="text-[11px] font-extrabold uppercase text-emerald-600/80">
                Accuracy
              </p>
            </div>
            <div className="rounded-2xl border-2 border-sky-300 bg-sky-50 p-4">
              <Flame className="mx-auto h-6 w-6 text-sky-500" />
              <p className="mt-1 text-xl font-black text-sky-600">{updatedStreak}d</p>
              <p className="text-[11px] font-extrabold uppercase text-sky-600/80">
                Streak
              </p>
            </div>
          </div>

          <p className="mt-6 text-xs font-bold text-slate-400">
            {syncStatus === "synced"
              ? "Synced to your Supabase profile."
              : syncStatus === "syncing"
                ? "Syncing your progress..."
                : "Saved offline — will sync automatically when you reconnect."}
          </p>

          <div className="mt-6">
            <TactileButton
              variant="green"
              size="lg"
              fullWidth
              onClick={() => {
                router.push("/learn");
                router.refresh();
              }}
            >
              Continue Learning
            </TactileButton>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-white">
      {/* Top Progress Bar */}
      <header className="mx-auto flex w-full max-w-3xl items-center gap-3 px-4 py-5">
        <button
          type="button"
          onClick={() => router.push("/learn")}
          className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          aria-label="Exit lesson"
        >
          <X className="h-6 w-6" />
        </button>

        <div className="h-4 flex-1 overflow-hidden rounded-full bg-slate-200">
          <div
            className="h-full rounded-full bg-emerald-500 transition-all duration-500 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        <select
          value={nativeLanguage}
          onChange={(e) => handleNativeLanguageChange(e.target.value)}
          className="hidden rounded-xl border-2 border-slate-200 bg-white px-2.5 py-1.5 text-xs font-extrabold text-slate-600 sm:block"
          aria-label="Guide language"
          title="AI explanation language"
        >
          <option value="English">Guide: English</option>
          <option value="French">Guide: French</option>
          <option value="Hausa">Guide: Hausa</option>
          <option value="Zarma">Guide: Zarma</option>
          <option value="Spanish">Guide: Spanish</option>
          <option value="Mandarin Chinese">Guide: Mandarin</option>
        </select>

        <div className="flex items-center gap-1.5 font-extrabold text-coral-500">
          <Heart className="h-6 w-6 fill-coral-500 text-coral-500" />
          <span className="text-lg">{hearts}</span>
        </div>
      </header>

      {/* Main Exercise Area */}
      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col justify-center px-4 pb-44 pt-4">
        {currentExercise && (
          <div className="space-y-6">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-sky-500">
                {currentExercise.type === "multiple_choice"
                  ? "Select the correct answer"
                  : currentExercise.type === "word_bank"
                    ? "Tap the words in order"
                    : "Fill in the blank"}
              </p>
              <h1 className="mt-2 text-2xl font-black text-slate-800 sm:text-3xl">
                {currentExercise.prompt}
              </h1>
              {currentExercise.translation_hint && (
                <p className="mt-1.5 text-sm font-semibold text-slate-400">
                  Hint: {currentExercise.translation_hint}
                </p>
              )}
            </div>

            {/* Audio / TTS Controls */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  speakText(currentExercise.audio_text, lesson.course_code, false)
                }
                className="tactile-press flex items-center gap-2 rounded-2xl border-2 border-sky-400 bg-sky-500 px-4 py-2.5 text-sm font-extrabold text-white shadow-tactile-blue"
              >
                <Volume2 className="h-5 w-5" />
                Listen
              </button>
              <button
                type="button"
                onClick={() =>
                  speakText(currentExercise.audio_text, lesson.course_code, true)
                }
                className="tactile-press flex items-center gap-2 rounded-2xl border-2 border-slate-200 bg-white px-4 py-2.5 text-sm font-extrabold text-sky-600 shadow-tactile-card hover:bg-sky-50"
              >
                <Turtle className="h-5 w-5" />
                Slow
              </button>
            </div>

            {/* Exercise Type: Multiple Choice OR Fill-in-the-Blank */}
            {(currentExercise.type === "multiple_choice" ||
              currentExercise.type === "fill_in_the_blank") && (
              <div
                className={cn(
                  "grid gap-3",
                  currentExercise.type === "multiple_choice"
                    ? "grid-cols-1 sm:grid-cols-2"
                    : "grid-cols-2 sm:grid-cols-4"
                )}
              >
                {(currentExercise.options_json || []).map((option, idx) => {
                  const selected = selectedOption === option;
                  return (
                    <button
                      key={`${option}-${idx}`}
                      type="button"
                      disabled={feedback !== "idle"}
                      onClick={() => setSelectedOption(option)}
                      className={cn(
                        "tactile-press rounded-2xl border-2 p-4 text-left text-base font-bold transition-colors",
                        currentExercise.type === "fill_in_the_blank" && "text-center",
                        selected
                          ? "border-sky-400 bg-sky-50 text-sky-700 shadow-tactile-blue"
                          : "border-slate-200 bg-white text-slate-700 shadow-tactile-card hover:bg-slate-50"
                      )}
                    >
                      {currentExercise.type === "multiple_choice" && (
                        <span className="mr-2.5 inline-flex h-7 w-7 items-center justify-center rounded-lg border-2 border-slate-200 text-xs font-extrabold text-slate-400">
                          {idx + 1}
                        </span>
                      )}
                      {option}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Exercise Type: Word-Bank Translation */}
            {currentExercise.type === "word_bank" && (
              <div className="space-y-6">
                <div className="flex min-h-[72px] flex-wrap items-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-3">
                  {selectedTiles.length === 0 ? (
                    <span className="px-2 text-sm font-bold text-slate-400">
                      Tap tiles below to build your answer...
                    </span>
                  ) : (
                    selectedTiles.map((tileIdx) => {
                      const tile = shuffledWordTiles[tileIdx];
                      return (
                        <button
                          key={`chosen-${tileIdx}`}
                          type="button"
                          disabled={feedback !== "idle"}
                          onClick={() =>
                            setSelectedTiles((prev) =>
                              prev.filter((idx) => idx !== tileIdx)
                            )
                          }
                          className="tactile-press rounded-xl border-2 border-sky-300 bg-sky-50 px-3.5 py-2 text-sm font-extrabold text-sky-700 shadow-tactile-card"
                        >
                          {tile?.word}
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="flex flex-wrap justify-center gap-2.5">
                  {shuffledWordTiles.map((tile) => {
                    const isUsed = selectedTiles.includes(tile.key);
                    return (
                      <button
                        key={`bank-${tile.key}`}
                        type="button"
                        disabled={isUsed || feedback !== "idle"}
                        onClick={() =>
                          setSelectedTiles((prev) => [...prev, tile.key])
                        }
                        className={cn(
                          "tactile-press rounded-xl border-2 px-4 py-2.5 text-sm font-extrabold transition-colors",
                          isUsed
                            ? "border-slate-200 bg-slate-200 text-transparent shadow-none"
                            : "border-slate-200 bg-white text-slate-700 shadow-tactile-card hover:bg-slate-50"
                        )}
                      >
                        {tile.word}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Bottom Check / Feedback Drawer */}
      <footer
        className={cn(
          "fixed inset-x-0 bottom-0 z-30 border-t-2 px-4 py-5 transition-colors",
          feedback === "idle" && "border-slate-200 bg-white",
          feedback === "correct" && "border-emerald-300 bg-emerald-100",
          feedback === "wrong" && "border-coral-300 bg-coral-100"
        )}
      >
        <div className="mx-auto flex max-w-3xl flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3">
            {feedback === "correct" && (
              <>
                <CheckCircle2 className="h-10 w-10 shrink-0 text-emerald-600" />
                <div>
                  <p className="text-lg font-black text-emerald-700">Correct!</p>
                  <p className="text-sm font-bold text-emerald-600">
                    Great work - keep going!
                  </p>
                </div>
              </>
            )}
            {feedback === "wrong" && currentExercise && (
              <>
                <XCircle className="h-10 w-10 shrink-0 text-coral-600" />
                <div>
                  <p className="text-lg font-black text-coral-600">
                    Not quite (-1 Heart)
                  </p>
                  <p className="text-sm font-bold text-coral-600">
                    Correct answer:{" "}
                    <span className="underline">
                      {currentExercise.correct_answer}
                    </span>
                  </p>
                  <div className="mt-2 space-y-2">
                    <button
                      type="button"
                      onClick={handleExplain}
                      disabled={explaining}
                      className="inline-flex items-center gap-1.5 rounded-xl border-2 border-coral-300 bg-white px-3 py-1 text-xs font-extrabold text-coral-600 hover:bg-coral-50 disabled:opacity-60"
                    >
                      <Sparkles className="h-3.5 w-3.5" />
                      {explaining
                        ? "Thinking..."
                        : `Explain in ${nativeLanguage}`}
                    </button>
                    {aiExplanation && (
                      <p className="max-w-md rounded-xl border border-coral-200 bg-white/95 px-3 py-2 text-xs font-semibold leading-relaxed text-slate-700">
                        {aiExplanation}
                      </p>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="sm:min-w-[180px]">
            {feedback === "idle" ? (
              <TactileButton
                variant="green"
                size="lg"
                fullWidth
                disabled={!canCheck}
                onClick={handleCheck}
              >
                <span>Check</span>
                <kbd className="hidden rounded-md border border-white/40 px-1.5 py-0.5 text-[10px] font-black sm:inline">
                  Enter
                </kbd>
              </TactileButton>
            ) : (
              <TactileButton
                variant={feedback === "correct" ? "green" : "red"}
                size="lg"
                fullWidth
                onClick={handleContinue}
              >
                <span>Continue</span>
                <kbd className="hidden rounded-md border border-white/40 px-1.5 py-0.5 text-[10px] font-black sm:inline">
                  Enter
                </kbd>
              </TactileButton>
            )}
          </div>
        </div>
      </footer>

      <OutOfHeartsModal
        open={showOutOfHearts}
        onRefilled={() => {
          setHearts(5);
          setShowOutOfHearts(false);
        }}
        onExit={() => router.push("/learn")}
      />
    </div>
  );
}