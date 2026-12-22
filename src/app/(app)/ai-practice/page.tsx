"use client";

import React, { useEffect, useState } from "react";
import {
  Sparkles,
  Volume2,
  Turtle,
  CheckCircle2,
  XCircle,
  Trophy,
  RefreshCw,
} from "lucide-react";
import { TactileButton } from "@/components/ui/TactileButton";
import {
  playCorrectSound,
  playLessonCompleteSound,
  playWrongSound,
  speakText,
} from "@/lib/audio";
import { cn, normalizeAnswer } from "@/lib/utils";

const LANGUAGES = [
  { code: "en", name: "English", flag: "🇬🇧" },
  { code: "fr", name: "French", flag: "🇫🇷" },
  { code: "ha", name: "Hausa", flag: "🇳🇪" },
  { code: "dje", name: "Zarma", flag: "🇳🇪" },
  { code: "es", name: "Spanish", flag: "🇪🇸" },
  { code: "zh", name: "Mandarin Chinese", flag: "🇨🇳" },
];

const QUICK_TOPICS = [
  "Basics & Greetings",
  "Numbers & Time",
  "Food & Market",
  "Family & Home",
  "Travel & Directions",
  "School & Work",
];

const LEVELS = [
  "Absolute Beginner",
  "Beginner",
  "Intermediate",
  "Advanced",
] as const;

interface GeneratedExercise {
  type: "multiple_choice" | "word_bank" | "fill_in_the_blank";
  prompt: string;
  correct_answer: string;
  options_json: string[];
  translation_hint?: string;
  audio_text: string;
}

export default function AiPracticePage() {
  const [nativeLanguage, setNativeLanguage] = useState("English");
  const [targetLanguage, setTargetLanguage] = useState("Spanish");
  const [level, setLevel] = useState<(typeof LEVELS)[number]>("Absolute Beginner");
  const [topic, setTopic] = useState("Basics & Greetings");

  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lessonTitle, setLessonTitle] = useState<string | null>(null);
  const [exercises, setExercises] = useState<GeneratedExercise[]>([]);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState("");
  const [selectedTiles, setSelectedTiles] = useState<number[]>([]);
  const [feedback, setFeedback] = useState<"idle" | "correct" | "wrong">("idle");
  const [correctCount, setCorrectCount] = useState(0);
  const [completed, setCompleted] = useState(false);

  const [lastUserAnswer, setLastUserAnswer] = useState("");
  const [explaining, setExplaining] = useState(false);
  const [aiExplanation, setAiExplanation] = useState<string | null>(null);

  useEffect(() => {
    const saved = localStorage.getItem("lingopath_native_language");
    if (saved) setNativeLanguage(saved);
  }, []);

  const targetCode =
    LANGUAGES.find((l) => l.name === targetLanguage)?.code || "en";

  const handleGenerate = async () => {
    if (!topic.trim()) return;
    if (nativeLanguage === targetLanguage) {
      setError("Pick two different languages for 'I speak' and 'I want to learn'.");
      return;
    }

    localStorage.setItem("lingopath_native_language", nativeLanguage);
    setGenerating(true);
    setError(null);
    setExercises([]);
    setCompleted(false);
    setCurrentIndex(0);
    setCorrectCount(0);
    setSelectedOption("");
    setSelectedTiles([]);
    setFeedback("idle");
    setAiExplanation(null);

    try {
      const res = await fetch("/api/ai/generate-lesson", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nativeLanguage,
          targetLanguage,
          level,
          topic: topic.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not generate lesson. Try again.");
        return;
      }
      setLessonTitle(data.title || topic);
      setExercises(data.exercises || []);
    } catch {
      setError("Network error while generating lesson.");
    } finally {
      setGenerating(false);
    }
  };

  const currentExercise = exercises[currentIndex];
  const canCheck = (() => {
    if (!currentExercise || feedback !== "idle") return false;
    if (currentExercise.type === "word_bank") return selectedTiles.length > 0;
    return selectedOption.trim().length > 0;
  })();

  const handleCheck = () => {
    if (!currentExercise || !canCheck) return;
    const userAnswer =
      currentExercise.type === "word_bank"
        ? selectedTiles
            .map((idx) => currentExercise.options_json[idx] || "")
            .join(" ")
        : selectedOption;
    setLastUserAnswer(userAnswer);

    if (
      normalizeAnswer(userAnswer) ===
      normalizeAnswer(currentExercise.correct_answer)
    ) {
      playCorrectSound();
      setFeedback("correct");
      setCorrectCount((c) => c + 1);
    } else {
      playWrongSound();
      setFeedback("wrong");
    }
  };

  const handleExplain = async () => {
    if (!currentExercise || explaining) return;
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
          targetLanguage,
          nativeLanguage,
        }),
      });
      const data = await res.json();
      setAiExplanation(data.explanation || data.error || "No explanation available.");
    } catch {
      setAiExplanation("Could not reach the AI tutor right now.");
    } finally {
      setExplaining(false);
    }
  };

  const handleContinue = () => {
    if (currentIndex + 1 >= exercises.length) {
      playLessonCompleteSound();
      setCompleted(true);
      return;
    }
    setCurrentIndex((i) => i + 1);
    setSelectedOption("");
    setSelectedTiles([]);
    setFeedback("idle");
    setAiExplanation(null);
  };

  // Setup screen
  if (exercises.length === 0) {
    return (
      <div className="mx-auto max-w-2xl space-y-6">
        <div className="rounded-3xl border-b-4 border-sky-600 bg-sky-500 px-6 py-6 text-white">
          <div className="flex items-center justify-between gap-4">
            <div>
              <p className="text-xs font-extrabold uppercase tracking-wider text-sky-100">
                Powered by Gemini AI
              </p>
              <h1 className="mt-1 text-2xl font-black sm:text-3xl">
                AI Lesson Generator
              </h1>
              <p className="mt-1 text-sm font-semibold text-sky-50">
                Unlimited beginner-to-advanced lessons guided in your native language.
              </p>
            </div>
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-white/20">
              <Sparkles className="h-8 w-8 text-white" />
            </div>
          </div>
        </div>

        <div className="space-y-5 rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-tactile-card">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-slate-400">
                I speak (Guide language)
              </label>
              <select
                value={nativeLanguage}
                onChange={(e) => setNativeLanguage(e.target.value)}
                className="w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 focus:border-sky-400 focus:outline-none"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.name}>
                    {l.flag} {l.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-slate-400">
                I want to learn
              </label>
              <select
                value={targetLanguage}
                onChange={(e) => setTargetLanguage(e.target.value)}
                className="w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 focus:border-sky-400 focus:outline-none"
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.name}>
                    {l.flag} {l.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Level
            </label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {LEVELS.map((lvl) => (
                <button
                  key={lvl}
                  type="button"
                  onClick={() => setLevel(lvl)}
                  className={cn(
                    "rounded-2xl border-2 px-3 py-2 text-xs font-extrabold transition-colors",
                    level === lvl
                      ? "border-sky-400 bg-sky-50 text-sky-600"
                      : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                  )}
                >
                  {lvl}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-extrabold uppercase tracking-wider text-slate-400">
              Topic (pick one or type your own)
            </label>
            <div className="mb-3 flex flex-wrap gap-2">
              {QUICK_TOPICS.map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTopic(t)}
                  className={cn(
                    "rounded-full border-2 px-3 py-1 text-xs font-extrabold transition-colors",
                    topic === t
                      ? "border-emerald-400 bg-emerald-50 text-emerald-700"
                      : "border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100"
                  )}
                >
                  {t}
                </button>
              ))}
            </div>
            <input
              type="text"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              placeholder="e.g., Ordering food at a market, Talking about engineering..."
              className="w-full rounded-2xl border-2 border-slate-200 bg-white px-4 py-3 text-sm font-bold text-slate-700 focus:border-sky-400 focus:outline-none"
            />
          </div>

          {error && (
            <div className="rounded-2xl border-2 border-coral-200 bg-coral-50 px-4 py-3 text-sm font-bold text-coral-600">
              {error}
            </div>
          )}

          <TactileButton
            variant="green"
            size="lg"
            fullWidth
            onClick={handleGenerate}
            disabled={generating}
          >
            {generating ? (
              <RefreshCw className="h-5 w-5 animate-spin" />
            ) : (
              <Sparkles className="h-5 w-5" />
            )}
            {generating ? "Creating Your AI Lesson..." : "Generate AI Lesson"}
          </TactileButton>
        </div>
      </div>
    );
  }

  // Completed screen
  if (completed) {
    const accuracy = Math.round((correctCount / exercises.length) * 100);
    return (
      <div className="mx-auto max-w-md rounded-3xl border-2 border-slate-200 bg-white p-8 text-center shadow-tactile-card">
        <div className="mx-auto mb-4 flex h-20 w-20 items-center justify-center rounded-full bg-amber-100">
          <Trophy className="h-10 w-10 text-amber-500" />
        </div>
        <h1 className="text-2xl font-black text-amber-500">AI Lesson Complete!</h1>
        <p className="mt-1 text-sm font-bold text-slate-500">
          {lessonTitle} · Accuracy: {accuracy}% ({correctCount}/{exercises.length})
        </p>
        <div className="mt-6 flex flex-col gap-3">
          <TactileButton variant="green" size="lg" fullWidth onClick={handleGenerate}>
            <Sparkles className="h-5 w-5" />
            Generate Another Lesson
          </TactileButton>
          <TactileButton
            variant="outline"
            size="md"
            fullWidth
            onClick={() => setExercises([])}
          >
            Change Languages or Topic
          </TactileButton>
        </div>
      </div>
    );
  }

  const pct = Math.round((currentIndex / exercises.length) * 100);

  return (
    <div className="mx-auto max-w-2xl space-y-6 pb-36">
      <div className="flex items-center justify-between gap-3">
        <span className="text-xs font-extrabold uppercase tracking-wider text-sky-600">
          {nativeLanguage} → {targetLanguage} · {lessonTitle}
        </span>
        <button
          type="button"
          onClick={() => setExercises([])}
          className="text-xs font-extrabold text-slate-400 hover:text-slate-600"
        >
          Exit
        </button>
      </div>

      <div className="h-4 overflow-hidden rounded-full bg-slate-200">
        <div
          className="h-full rounded-full bg-emerald-500 transition-all duration-300"
          style={{ width: `${pct}%` }}
        />
      </div>

      {currentExercise && (
        <div className="space-y-5 rounded-3xl border-2 border-slate-200 bg-white p-6 shadow-tactile-card">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-wider text-emerald-600">
              {currentExercise.type === "multiple_choice"
                ? "Multiple Choice"
                : currentExercise.type === "word_bank"
                  ? "Build the translation"
                  : "Fill in the blank"}
            </p>
            <h2 className="mt-2 text-2xl font-black text-slate-800">
              {currentExercise.prompt}
            </h2>
            {currentExercise.translation_hint && (
              <p className="mt-1 text-sm font-semibold text-slate-400">
                Hint: {currentExercise.translation_hint}
              </p>
            )}
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => speakText(currentExercise.audio_text, targetCode, false)}
              className="tactile-press flex items-center gap-2 rounded-2xl border-2 border-sky-400 bg-sky-500 px-4 py-2 text-xs font-extrabold text-white shadow-tactile-blue"
            >
              <Volume2 className="h-4 w-4" />
              Listen
            </button>
            <button
              type="button"
              onClick={() => speakText(currentExercise.audio_text, targetCode, true)}
              className="tactile-press flex items-center gap-2 rounded-2xl border-2 border-slate-200 bg-white px-4 py-2 text-xs font-extrabold text-sky-600 shadow-tactile-card"
            >
              <Turtle className="h-4 w-4" />
              Slow
            </button>
          </div>

          {(currentExercise.type === "multiple_choice" ||
            currentExercise.type === "fill_in_the_blank") && (
            <div className="grid gap-3 sm:grid-cols-2">
              {(currentExercise.options_json || []).map((opt, idx) => (
                <button
                  key={`${opt}-${idx}`}
                  type="button"
                  disabled={feedback !== "idle"}
                  onClick={() => setSelectedOption(opt)}
                  className={cn(
                    "tactile-press rounded-2xl border-2 p-4 text-left text-sm font-bold",
                    selectedOption === opt
                      ? "border-sky-400 bg-sky-50 text-sky-700 shadow-tactile-blue"
                      : "border-slate-200 bg-white text-slate-700 shadow-tactile-card hover:bg-slate-50"
                  )}
                >
                  {opt}
                </button>
              ))}
            </div>
          )}

          {currentExercise.type === "word_bank" && (
            <div className="space-y-4">
              <div className="flex min-h-[68px] flex-wrap items-center gap-2 rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-3">
                {selectedTiles.length === 0 ? (
                  <span className="text-sm font-bold text-slate-400">
                    Tap tiles below...
                  </span>
                ) : (
                  selectedTiles.map((tileIdx) => (
                    <button
                      key={`sel-${tileIdx}`}
                      type="button"
                      disabled={feedback !== "idle"}
                      onClick={() =>
                        setSelectedTiles((prev) => prev.filter((i) => i !== tileIdx))
                      }
                      className="rounded-xl border-2 border-sky-300 bg-sky-50 px-3.5 py-2 text-sm font-extrabold text-sky-700"
                    >
                      {currentExercise.options_json[tileIdx]}
                    </button>
                  ))
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {currentExercise.options_json.map((word, idx) => {
                  const used = selectedTiles.includes(idx);
                  return (
                    <button
                      key={`tile-${idx}`}
                      type="button"
                      disabled={used || feedback !== "idle"}
                      onClick={() => setSelectedTiles((prev) => [...prev, idx])}
                      className={cn(
                        "rounded-xl border-2 px-4 py-2 text-sm font-extrabold",
                        used
                          ? "border-slate-200 bg-slate-200 text-transparent"
                          : "border-slate-200 bg-white text-slate-700 shadow-tactile-card hover:bg-slate-50"
                      )}
                    >
                      {word}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Feedback inside card */}
          {feedback !== "idle" && (
            <div
              className={cn(
                "rounded-2xl border-2 p-4",
                feedback === "correct"
                  ? "border-emerald-300 bg-emerald-50"
                  : "border-coral-300 bg-coral-50"
              )}
            >
              <div className="flex items-start gap-3">
                {feedback === "correct" ? (
                  <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-600" />
                ) : (
                  <XCircle className="h-6 w-6 shrink-0 text-coral-600" />
                )}
                <div className="space-y-1.5">
                  <p
                    className={cn(
                      "text-base font-black",
                      feedback === "correct" ? "text-emerald-700" : "text-coral-600"
                    )}
                  >
                    {feedback === "correct" ? "Awesome!" : "Not quite"}
                  </p>
                  {feedback === "wrong" && (
                    <>
                      <p className="text-sm font-bold text-coral-600">
                        Correct answer: {currentExercise.correct_answer}
                      </p>
                      <button
                        type="button"
                        onClick={handleExplain}
                        disabled={explaining}
                        className="inline-flex items-center gap-1.5 rounded-xl border-2 border-coral-300 bg-white px-3 py-1 text-xs font-extrabold text-coral-600"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {explaining
                          ? "Thinking..."
                          : `Explain in ${nativeLanguage}`}
                      </button>
                      {aiExplanation && (
                        <p className="rounded-xl border border-coral-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700">
                          {aiExplanation}
                        </p>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          )}

          <div>
            {feedback === "idle" ? (
              <TactileButton
                variant="green"
                size="lg"
                fullWidth
                disabled={!canCheck}
                onClick={handleCheck}
              >
                Check
              </TactileButton>
            ) : (
              <TactileButton
                variant={feedback === "correct" ? "green" : "red"}
                size="lg"
                fullWidth
                onClick={handleContinue}
              >
                Continue
              </TactileButton>
            )}
          </div>
        </div>
      )}
    </div>
  );
}