import { NextResponse } from "next/server";
import { z } from "zod";
import { langCodeToBcp47 } from "@/lib/utils";

const ttsRequestSchema = z.object({
  text: z.string().min(1).max(400),
  lang: z.string().default("en"),
  speed: z.enum(["normal", "slow"]).default("normal"),
});

// Simple bounded in-memory audio cache for serverless warm instances
const MAX_CACHE_ENTRIES = 120;
const audioCache = new Map<string, { buffer: ArrayBuffer; contentType: string }>();

function cacheSet(key: string, value: { buffer: ArrayBuffer; contentType: string }) {
  if (audioCache.size >= MAX_CACHE_ENTRIES) {
    const firstKey = audioCache.keys().next().value;
    if (firstKey) audioCache.delete(firstKey);
  }
  audioCache.set(key, value);
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = ttsRequestSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: "Invalid TTS request", fallback: "browser" },
        { status: 400 }
      );
    }

    const { text, lang, speed } = parsed.data;
    const provider = (process.env.TTS_PROVIDER || "openai").toLowerCase();
    const apiKey = process.env.TTS_API_KEY?.trim();

    // Gracefully signal client to use browser speechSynthesis API when no key is set
    if (!apiKey) {
      return NextResponse.json(
        { fallback: "browser", reason: "No TTS_API_KEY configured" },
        { status: 200 }
      );
    }

    const cacheKey = `${provider}:${lang}:${speed}:${text}`;
    const cached = audioCache.get(cacheKey);
    if (cached) {
      return new NextResponse(cached.buffer, {
        status: 200,
        headers: {
          "Content-Type": cached.contentType,
          "Cache-Control": "public, max-age=86400, s-maxage=86400",
          "X-TTS-Cache": "HIT",
        },
      });
    }

    let buffer: ArrayBuffer | null = null;
    let contentType = "audio/mpeg";

    if (provider === "openai") {
      const voice = process.env.OPENAI_TTS_VOICE || "alloy";
      const model = process.env.OPENAI_TTS_MODEL || "tts-1";
      const res = await fetch("https://api.openai.com/v1/audio/speech", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          voice,
          input: text,
          speed: speed === "slow" ? 0.75 : 1.0,
          response_format: "mp3",
        }),
      });
      if (!res.ok) {
        return NextResponse.json(
          { fallback: "browser", reason: "OpenAI TTS error" },
          { status: 200 }
        );
      }
      buffer = await res.arrayBuffer();
      contentType = "audio/mpeg";
    } else if (provider === "google") {
      const languageCode = langCodeToBcp47(lang);
      const res = await fetch(
        `https://texttospeech.googleapis.com/v1/text:synthesize?key=${encodeURIComponent(apiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            input: { text },
            voice: { languageCode },
            audioConfig: {
              audioEncoding: "MP3",
              speakingRate: speed === "slow" ? 0.72 : 1.0,
            },
          }),
        }
      );
      if (!res.ok) {
        return NextResponse.json(
          { fallback: "browser", reason: "Google Cloud TTS error" },
          { status: 200 }
        );
      }
      const data = (await res.json()) as { audioContent?: string };
      if (!data.audioContent) {
        return NextResponse.json({ fallback: "browser" }, { status: 200 });
      }
      const nodeBuf = Buffer.from(data.audioContent, "base64");
      buffer = nodeBuf.buffer.slice(nodeBuf.byteOffset, nodeBuf.byteOffset + nodeBuf.byteLength);
      contentType = "audio/mpeg";
    } else if (provider === "elevenlabs") {
      const voiceId = process.env.ELEVENLABS_VOICE_ID || "21m00Tcm4TlvDq8ikWAM";
      const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voiceId}`, {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text,
          model_id: "eleven_multilingual_v2",
          voice_settings: {
            stability: 0.5,
            similarity_boost: 0.75,
            speed: speed === "slow" ? 0.75 : 1.0,
          },
        }),
      });
      if (!res.ok) {
        return NextResponse.json(
          { fallback: "browser", reason: "ElevenLabs TTS error" },
          { status: 200 }
        );
      }
      buffer = await res.arrayBuffer();
      contentType = "audio/mpeg";
    } else {
      return NextResponse.json({ fallback: "browser" }, { status: 200 });
    }

    if (buffer) {
      cacheSet(cacheKey, { buffer, contentType });
      return new NextResponse(buffer, {
        status: 200,
        headers: {
          "Content-Type": contentType,
          "Cache-Control": "public, max-age=86400, s-maxage=86400",
          "X-TTS-Cache": "MISS",
        },
      });
    }

    return NextResponse.json({ fallback: "browser" }, { status: 200 });
  } catch {
    return NextResponse.json({ fallback: "browser" }, { status: 200 });
  }
}
