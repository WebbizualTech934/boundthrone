import { ImageGenParams, ImageGenResult, ImageProvider } from "./types";

function buildComposedPrompt(params: ImageGenParams): string {
  const parts: string[] = [];
  if (params.visualAnchor?.stylePrompt) {
    parts.push(params.visualAnchor.stylePrompt);
  } else {
    parts.push(
      "candid unedited real-life photograph shot on a 35mm DSLR camera, real human with natural skin pores and subtle imperfections, authentic everyday real-world place, natural real-world lighting, zero CGI or airbrushing"
    );
  }
  parts.push(`Real person: ${params.characterName}.`);
  if (params.visualAnchor?.physicalTraits) {
    parts.push(`Physical details: ${params.visualAnchor.physicalTraits}.`);
  }
  if (params.visualAnchor?.wardrobe) {
    parts.push(`Real everyday clothing: ${params.visualAnchor.wardrobe}.`);
  }
  if (params.visualAnchor?.lightingPalette) {
    parts.push(`Natural lighting & real environment: ${params.visualAnchor.lightingPalette}.`);
  }
  if (params.priorScenePrompt) {
    parts.push(`Visual continuity from prior frame: ${params.priorScenePrompt}.`);
  }
  parts.push(`Real-world scene: ${params.scenePrompt}`);
  parts.push(
    "Strictly look like an actual unedited photograph of a real human being in a real physical location—not digital art, not 3D CGI, not airbrushed, not a movie poster."
  );
  return parts.join(" ");
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export class MockSceneProvider implements ImageProvider {
  readonly name = "mock-scene";

  async generateScene(params: ImageGenParams): Promise<ImageGenResult> {
    const hashNum = Number.parseInt(params.sceneHash.slice(0, 8), 16) || 1;
    const hue1 = (hashNum % 28) + 340; // deep crimson/plum spectrum
    const hue2 = (hashNum % 20) + 32; // tarnished gold/amber
    const moonX = 240 + (hashNum % 720);
    const moonY = 140 + (hashNum % 140);

    const shortPrompt = escapeXml(
      params.scenePrompt.length > 96
        ? `${params.scenePrompt.slice(0, 93)}...`
        : params.scenePrompt
    );
    const charLabel = escapeXml(params.characterName.toUpperCase());
    const continuityLabel = params.priorScenePrompt ? "CONTINUITY ANCHORED" : "VISUAL ANCHOR LOCKED";

    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 675">
  <defs>
    <radialGradient id="sky" cx="50%" cy="30%" r="75%">
      <stop offset="0%" stop-color="hsl(${hue1}, 55%, 18%)"/>
      <stop offset="55%" stop-color="#120e16"/>
      <stop offset="100%" stop-color="#060508"/>
    </radialGradient>
    <radialGradient id="ember" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="hsl(${hue2}, 58%, 55%)" stop-opacity="0.45"/>
      <stop offset="100%" stop-color="hsl(${hue1}, 60%, 20%)" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="fade" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#000000" stop-opacity="0"/>
      <stop offset="100%" stop-color="#050407" stop-opacity="0.92"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="675" fill="url(#sky)"/>
  <circle cx="${moonX}" cy="${moonY}" r="180" fill="url(#ember)"/>
  <circle cx="${moonX}" cy="${moonY}" r="62" fill="hsl(${hue1}, 65%, 36%)" opacity="0.55"/>
  <g stroke="hsl(${hue2}, 45%, 56%)" stroke-opacity="0.22" fill="none" stroke-width="2">
    <path d="M180 675 V260 Q180 90 360 90 Q540 90 540 260 V675"/>
    <path d="M420 675 V210 Q420 55 600 55 Q780 55 780 210 V675" stroke-opacity="0.36" stroke-width="3"/>
    <path d="M660 675 V260 Q660 90 840 90 Q1020 90 1020 260 V675"/>
  </g>
  <path d="M0 500 Q300 430 600 490 T1200 460 L1200 675 L0 675 Z" fill="#0a080d" opacity="0.85"/>
  <path d="M510 675 Q600 390 690 675 Z" fill="#16101a" stroke="hsl(${hue2}, 45%, 56%)" stroke-opacity="0.35" stroke-width="2"/>
  <circle cx="600" cy="365" r="34" fill="#16101a" stroke="hsl(${hue2}, 45%, 56%)" stroke-opacity="0.45" stroke-width="2"/>
  <rect width="1200" height="675" fill="url(#fade)"/>
  <text x="52" y="582" fill="#c5a059" font-family="Georgia, serif" font-size="14" letter-spacing="4">${charLabel} • ${continuityLabel}</text>
  <text x="52" y="618" fill="#ece7df" font-family="Georgia, serif" font-size="22">${shortPrompt}</text>
</svg>`;

    return {
      buffer: Buffer.from(svg, "utf8"),
      contentType: "image/svg+xml",
      extension: "svg",
      provider: this.name,
    };
  }
}

export class GeminiImageProvider implements ImageProvider {
  readonly name = "gemini-imagen";
  private apiKey: string;
  private model: string;

  constructor(apiKey: string, model?: string) {
    this.apiKey = apiKey;
    this.model = model || process.env.GEMINI_IMAGE_MODEL || "gemini-2.5-flash-image";
  }

  private async tryNativeGeminiImage(
    modelName: string,
    prompt: string,
    aspect: "square" | "portrait" | "wide" = "wide"
  ): Promise<ImageGenResult | null> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      modelName
    )}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

    const framingHint =
      aspect === "square"
        ? "Take a real, candid, unedited 1:1 square photograph of a real human being in a real place (natural skin texture, real pores, natural camera grain, head and shoulders centered):"
        : aspect === "portrait"
        ? "Take a real, candid, unedited full-body 3:4 photograph of a real human being in an authentic real-world place (subject centered cleanly for mobile and desktop, natural daylight/indoor lighting, zero CGI or airbrushing):"
        : "Take a real, candid, unedited 16:9 photograph of a real human being in an authentic real-world place (natural lighting, realistic camera lens, zero CGI):";

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: `${framingHint} ${prompt}` }] }],
        generationConfig: {
          responseModalities: ["IMAGE", "TEXT"],
        },
      }),
    });

    if (!res.ok) return null;
    const data = await res.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    for (const part of parts) {
      const inline = part?.inlineData || part?.inline_data;
      if (inline?.data) {
        const mime = inline.mimeType || inline.mime_type || "image/png";
        const ext = mime.includes("jpeg") || mime.includes("jpg") ? "jpg" : "png";
        return {
          buffer: Buffer.from(inline.data, "base64"),
          contentType: mime,
          extension: ext,
          provider: `gemini (${modelName})`,
        };
      }
    }
    return null;
  }

  private async tryImagenPredict(
    modelName: string,
    prompt: string,
    aspect: "square" | "portrait" | "wide" = "wide"
  ): Promise<ImageGenResult | null> {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      modelName
    )}:predict?key=${encodeURIComponent(this.apiKey)}`;

    const aspectRatio = aspect === "square" ? "1:1" : aspect === "portrait" ? "3:4" : "16:9";

    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        instances: [{ prompt }],
        parameters: {
          sampleCount: 1,
          aspectRatio,
        },
      }),
    });

    if (!res.ok) return null;
    const data = await res.json();
    const b64 = data?.predictions?.[0]?.bytesBase64Encoded;
    if (!b64) return null;

    return {
      buffer: Buffer.from(b64, "base64"),
      contentType: "image/png",
      extension: "png",
      provider: `gemini (${modelName})`,
    };
  }

  async generateScene(params: ImageGenParams): Promise<ImageGenResult> {
    const prompt = buildComposedPrompt(params);
    const aspect = params.aspect || "wide";

    // 1. If user explicitly picked an imagen-* model, try Imagen :predict first, then fall back to native Gemini image
    if (this.model.startsWith("imagen-")) {
      const imagen = await this.tryImagenPredict(this.model, prompt, aspect);
      if (imagen) return imagen;
    }

    // 2. Try configured native Gemini image model (e.g. gemini-2.5-flash-image)
    const primary = await this.tryNativeGeminiImage(
      this.model.startsWith("imagen-") ? "gemini-2.5-flash-image" : this.model,
      prompt,
      aspect
    );
    if (primary) return primary;

    // 3. Fallback to gemini-2.0-flash-exp-image-generation or imagen-3.0-generate-002
    const fallbackNative = await this.tryNativeGeminiImage(
      "gemini-2.0-flash-exp-image-generation",
      prompt,
      aspect
    );
    if (fallbackNative) return fallbackNative;

    const fallbackImagen = await this.tryImagenPredict("imagen-3.0-generate-002", prompt, aspect);
    if (fallbackImagen) return fallbackImagen;

    throw new Error(
      "Gemini image generation failed. Check that your GEMINI_API_KEY is valid and has image generation quota enabled in Google AI Studio."
    );
  }
}

export class OpenAICompatibleImageProvider implements ImageProvider {
  readonly name = "openai-compatible-image";
  private baseUrl: string;
  private apiKey: string;
  private model: string;

  constructor(baseUrl: string, apiKey?: string, model?: string) {
    this.baseUrl = baseUrl.replace(/\/$/, "");
    this.apiKey = apiKey || "";
    this.model = model || process.env.IMAGE_MODEL || "dall-e-3";
  }

  async generateScene(params: ImageGenParams): Promise<ImageGenResult> {
    const prompt = buildComposedPrompt(params);
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (this.apiKey) headers.Authorization = `Bearer ${this.apiKey}`;

    const res = await fetch(`${this.baseUrl}/images/generations`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: this.model,
        prompt,
        size: "1024x1024",
        response_format: "b64_json",
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Image endpoint error (${res.status}): ${errText.slice(0, 200)}`);
    }

    const data = await res.json();
    const b64 = data?.data?.[0]?.b64_json;
    if (!b64) {
      throw new Error("Image endpoint returned no b64_json image");
    }

    return {
      buffer: Buffer.from(b64, "base64"),
      contentType: "image/png",
      extension: "png",
      provider: this.name,
    };
  }
}

