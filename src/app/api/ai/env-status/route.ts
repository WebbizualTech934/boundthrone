import { NextResponse } from "next/server";

export async function GET() {
  const hasServerRoleplayKey = Boolean(
    process.env.OPENROUTER_API_KEY?.trim() ||
      process.env.GROQ_API_KEY?.trim() ||
      process.env.LLM_API_KEY?.trim()
  );
  return NextResponse.json({
    hasServerGeminiKey: Boolean(process.env.GEMINI_API_KEY?.trim()) || hasServerRoleplayKey,
    hasServerRoleplayKey,
    defaultGeminiModel: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
    defaultImageModel: process.env.GEMINI_IMAGE_MODEL?.trim() || "gemini-3.1-flash-image",
  });
}
