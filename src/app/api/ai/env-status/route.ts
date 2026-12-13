import { NextResponse } from "next/server";

export async function GET() {
  return NextResponse.json({
    hasServerGeminiKey: Boolean(process.env.GEMINI_API_KEY?.trim()),
    defaultGeminiModel: process.env.GEMINI_MODEL?.trim() || "gemini-3.5-flash-lite",
    defaultImageModel: process.env.GEMINI_IMAGE_MODEL?.trim() || "gemini-3.1-flash-image",
  });
}
