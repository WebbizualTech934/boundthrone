import { NextResponse } from "next/server";
import { ensureDatabaseReady, prisma } from "@/lib/db";
import { serializeWallpaper } from "@/lib/serializers";
import { getStorageProvider } from "@/lib/storage";

export async function GET(req: Request) {
  await ensureDatabaseReady();
  const { searchParams } = new URL(req.url);
  const characterId = searchParams.get("characterId");

  const wallpapers = await prisma.wallpaper.findMany({
    where: characterId
      ? { OR: [{ characterId: null }, { characterId }] }
      : undefined,
    orderBy: [{ isPreset: "desc" }, { createdAt: "desc" }],
  });

  return NextResponse.json({ wallpapers: wallpapers.map(serializeWallpaper) });
}

export async function POST(req: Request) {
  try {
    await ensureDatabaseReady();
    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");
      const name = String(formData.get("name") || "Custom Wallpaper").slice(0, 100);
      const category = String(formData.get("category") || "Custom").slice(0, 40);
      const characterId = formData.get("characterId")
        ? String(formData.get("characterId"))
        : null;
      const defaultBlur = Number(formData.get("defaultBlur") ?? 4);
      const defaultDim = Number(formData.get("defaultDim") ?? 55);
      const defaultVignette = Number(formData.get("defaultVignette") ?? 70);

      if (!(file instanceof File)) {
        return NextResponse.json({ error: "Image file is required" }, { status: 400 });
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      const stored = await getStorageProvider().saveFile(buffer, file.name, file.type);

      const created = await prisma.wallpaper.create({
        data: {
          name,
          url: stored.url,
          isPreset: false,
          category,
          characterId,
          defaultBlur: Number.isFinite(defaultBlur) ? defaultBlur : 4,
          defaultDim: Number.isFinite(defaultDim) ? defaultDim : 55,
          defaultVignette: Number.isFinite(defaultVignette) ? defaultVignette : 70,
        },
      });

      return NextResponse.json({ wallpaper: serializeWallpaper(created) }, { status: 201 });
    }

    const body = await req.json();
    if (!body?.url || !body?.name) {
      return NextResponse.json({ error: "name and url are required" }, { status: 400 });
    }

    const created = await prisma.wallpaper.create({
      data: {
        name: String(body.name).slice(0, 100),
        url: String(body.url),
        isPreset: false,
        category: String(body.category || "Custom").slice(0, 40),
        characterId: body.characterId ?? null,
        defaultBlur: Number(body.defaultBlur ?? 4),
        defaultDim: Number(body.defaultDim ?? 55),
        defaultVignette: Number(body.defaultVignette ?? 70),
      },
    });

    return NextResponse.json({ wallpaper: serializeWallpaper(created) }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Failed to save wallpaper" }, { status: 500 });
  }
}

