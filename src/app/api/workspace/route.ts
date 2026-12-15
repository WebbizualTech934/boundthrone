import fs from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { getStore } from "@netlify/blobs";

const BLOB_STORE_NAME = "bound-throne-workspace";
const BLOB_KEY = "workspace-v2";

const LOCAL_FILE = path.join(
  /*turbopackIgnore: true*/ process.cwd(),
  ".data",
  "workspace-sync.json"
);

function isCloudServerless(): boolean {
  return Boolean(
    process.env.NETLIFY ||
      process.env.NETLIFY_BLOBS_CONTEXT ||
      process.env.DEPLOY_ID ||
      process.env.SITE_ID ||
      process.env.AWS_LAMBDA_FUNCTION_NAME
  );
}

async function readCloudWorkspace(): Promise<{
  data: unknown | null;
  backend: string;
  error?: string;
}> {
  // Always attempt Netlify Blobs first (works on Netlify Functions even when NETLIFY env var is absent)
  try {
    const store = getStore({ name: BLOB_STORE_NAME, consistency: "strong" });
    const data = await store.get(BLOB_KEY, { type: "json" });
    return { data: data ?? null, backend: "netlify-blobs" };
  } catch (err) {
    if (isCloudServerless()) {
      const msg = err instanceof Error ? err.message : "Netlify Blobs read error";
      console.error("Netlify Blobs read error:", err);
      return { data: null, backend: "netlify-blobs-error", error: msg };
    }
  }

  // Local dev fallback on Mac
  try {
    const raw = await fs.readFile(LOCAL_FILE, "utf8");
    return { data: JSON.parse(raw), backend: "local-file" };
  } catch {
    return { data: null, backend: "local-file" };
  }
}

async function writeCloudWorkspace(payload: unknown): Promise<{
  ok: boolean;
  backend: string;
  error?: string;
}> {
  // Always attempt Netlify Blobs first
  try {
    const store = getStore({ name: BLOB_STORE_NAME, consistency: "strong" });
    await store.setJSON(BLOB_KEY, payload);
    return { ok: true, backend: "netlify-blobs" };
  } catch (err) {
    if (isCloudServerless()) {
      const msg = err instanceof Error ? err.message : "Netlify Blobs write error";
      console.error("Netlify Blobs write error:", err);
      return { ok: false, backend: "netlify-blobs-error", error: msg };
    }
  }

  // Local dev fallback on Mac
  try {
    await fs.mkdir(path.dirname(LOCAL_FILE), { recursive: true });
    await fs.writeFile(LOCAL_FILE, JSON.stringify(payload, null, 2), "utf8");
    return { ok: true, backend: "local-file" };
  } catch (err) {
    return {
      ok: false,
      backend: "local-file-error",
      error: err instanceof Error ? err.message : "Local write failed",
    };
  }
}

export async function GET() {
  const result = await readCloudWorkspace();
  return NextResponse.json(
    {
      workspace: result.data,
      backend: result.backend,
      ...(result.error ? { error: result.error } : {}),
    },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate",
      },
    }
  );
}

export async function PUT(req: Request) {
  try {
    const body = await req.json();
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "Invalid workspace payload" }, { status: 400 });
    }
    const result = await writeCloudWorkspace(body);
    return NextResponse.json(
      {
        saved: result.ok,
        backend: result.backend,
        ...(result.error ? { error: result.error } : {}),
        updatedAt: (body as { updatedAt?: string }).updatedAt || new Date().toISOString(),
      },
      { status: result.ok ? 200 : 500 }
    );
  } catch (err) {
    return NextResponse.json(
      {
        error: err instanceof Error ? err.message : "Failed to save cloud workspace",
      },
      { status: 500 }
    );
  }
}
