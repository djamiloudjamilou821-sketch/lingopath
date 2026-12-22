import { NextResponse } from "next/server";
import { z } from "zod";

const explainSchema = z.object({
  prompt: z.string().min(1).max(400),
  userAnswer: z.string().max(300),
  correctAnswer: z.string().min(1).max(300),
  targetLanguage: z.string().min(1).max(60),
  nativeLanguage: z.string().min(1).max(60).default("English"),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = explainSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid request payload" },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: "GEMINI_API_KEY is not configured" },
        { status: 500 }
      );
    }

    const { prompt, userAnswer, correctAnswer, targetLanguage, nativeLanguage } =
      parsed.data;

    const model = process.env.GEMINI_MODEL || "gemini-2.5-flash";
    const systemPrompt = `You are LingoPath's friendly, concise language tutor.
The learner speaks ${nativeLanguage} and is learning ${targetLanguage}.
Explain clearly in ${nativeLanguage} (2-3 short sentences max, no markdown headers):
1. Why "${correctAnswer}" is the right answer to: ${prompt}
2. What the learner missed in "${userAnswer || "(blank)"}".
3. One quick memory tip or simple beginner example.`;

    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ role: "user", parts: [{ text: systemPrompt }] }],
          generationConfig: {
            temperature: 0.4,
            maxOutputTokens: 220,
          },
        }),
      }
    );

    if (!res.ok) {
      const errText = await res.text();
      return NextResponse.json(
        { error: "AI request failed", details: errText },
        { status: 502 }
      );
    }

    const data = (await res.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const explanation =
      data.candidates?.[0]?.content?.parts?.[0]?.text?.trim() ||
      `The right answer is "${correctAnswer}". Compare it with your answer and try repeating it aloud!`;

    return NextResponse.json({ explanation });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Server error" },
      { status: 500 }
    );
  }
}