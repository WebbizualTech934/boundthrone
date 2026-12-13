import { NextResponse } from "next/server";
import { getLLMProviderStatus } from "@/lib/llm";

export async function GET() {
  const llm = getLLMProviderStatus();
  const imageProvider = (process.env.IMAGE_PROVIDER || "mock").toLowerCase();
  const storageDriver = (process.env.STORAGE_DRIVER || "local").toLowerCase();

  return NextResponse.json({
    llm,
    image: {
      configured: imageProvider,
      activeProvider:
        imageProvider === "gemini" && process.env.GEMINI_API_KEY
          ? "gemini"
          : imageProvider === "openai-compatible" && process.env.IMAGE_BASE_URL
          ? "openai-compatible"
          : "mock",
    },
    storage: {
      driver: storageDriver === "s3" && process.env.S3_BUCKET ? "s3" : "local",
    },
  });
}

