import { NextResponse } from "next/server";
import { z } from "zod";

const generateSchema = z.object({
  nativeLanguage: z.string().min(1).max(60),
  targetLanguage: z.string().min(1).max(60),
  level: z.enum(["Absolute Beginner", "Beginner", "Intermediate", "Advanced"]),
  topic: z.string().min(1).max(120),
});

interface GeneratedExercise {
  type: "multiple_choice" | "word_bank" | "fill_in_the_blank";
  prompt: string;
  correct_answer: string;
  options_json: string[];
  translation_hint: string;
  audio_text: string;
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = generateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid lesson request" },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY is missing from .env.local" },
        { status: 500 }
      );
    }

    const { nativeLanguage, targetLanguage, level, topic } = parsed.data;
    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";

    const promptText = `You are a Duolingo-style curriculum designer.
Create a ${level} language lesson for a learner whose NATIVE language is ${nativeLanguage}, learning ${targetLanguage}, on the topic: "${topic}".

Return ONLY valid JSON with this exact structure (no markdown fences):
{
  "title": "Short lesson title in ${nativeLanguage}",
  "exercises": [
    {
      "type": "multiple_choice",
      "prompt": "Question written in ${nativeLanguage}",
      "correct_answer": "exact answer",
      "options_json": ["opt1", "opt2", "opt3", "opt4"],
      "translation_hint": "helpful hint in ${nativeLanguage}",
      "audio_text": "word or phrase in ${targetLanguage} only"
    }
  ]
}

RULES:
1. Exactly 5 exercises: 2 "multiple_choice", 2 "word_bank", 1 "fill_in_the_blank".
2. ALL prompts, instructions, and hints MUST be in ${nativeLanguage}.
3. For "word_bank": NEVER write the ${targetLanguage} answer in the prompt. Ask the learner in ${nativeLanguage} to translate a ${nativeLanguage} phrase into ${targetLanguage}. Put all words of "correct_answer" shuffled in "options_json" plus 1-2 extra distractor words.
4. For "multiple_choice": 4 distinct options including "correct_answer".
5. For "fill_in_the_blank": a short ${targetLanguage} sentence with "_____" for the missing word, plus a brief clue in ${nativeLanguage} in parentheses, and 4 options including "correct_answer".`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: promptText }] }],
          generationConfig: {
            temperature: 0.5,
            maxOutputTokens: 3500,
            responseMimeType: "application/json",
            thinkingConfig: { thinkingBudget: 0 },
          },
        }),
      }
    );

    if (!res.ok) {
      const errData = (await res.json().catch(() => null)) as {
        error?: { message?: string };
      } | null;
      return NextResponse.json(
        {
          error:
            errData?.error?.message ||
            `Gemini API error (${res.status})`,
        },
        { status: 502 }
      );
    }

    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || "";
    const cleaned = rawText
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/\s*```$/, "");

    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    const jsonSlice = start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned;

    const parsedLesson = JSON.parse(jsonSlice) as {
      title?: string;
      exercises?: GeneratedExercise[];
    };

    if (!parsedLesson.exercises || parsedLesson.exercises.length === 0) {
      return NextResponse.json(
        { error: "AI returned an empty lesson. Please try again." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      title: parsedLesson.title || topic,
      exercises: parsedLesson.exercises.slice(0, 5),
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to generate lesson" },
      { status: 500 }
    );
  }
}