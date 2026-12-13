import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const wp = await prisma.wallpaper.findUnique({ where: { id } });
  if (!wp) {
    return NextResponse.json({ error: "Wallpaper not found" }, { status: 404 });
  }
  if (wp.isPreset) {
    return NextResponse.json({ error: "Cannot delete built-in preset wallpaper" }, { status: 400 });
  }

  await prisma.wallpaper.delete({ where: { id } });
  return NextResponse.json({ deleted: true, id });
}

