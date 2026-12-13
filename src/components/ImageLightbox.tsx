"use client";

import { Download, Image as ImageIcon, X } from "lucide-react";
import { SerializedGeneratedImage } from "@/lib/types";

interface ImageLightboxProps {
  image: SerializedGeneratedImage | null;
  onClose: () => void;
  onUseAsWallpaper?: (image: SerializedGeneratedImage) => void;
}

export function ImageLightbox({
  image,
  onClose,
  onUseAsWallpaper,
}: ImageLightboxProps) {
  if (!image) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-md"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#c5a059]/25 bg-[#121017] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-3">
          <div className="flex items-center gap-2 text-xs text-[#c5a059]">
            <ImageIcon className="h-4 w-4" />
            <span className="font-medium uppercase tracking-wider">
              Scene Frame • {image.provider}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {onUseAsWallpaper && (
              <button
                onClick={() => onUseAsWallpaper(image)}
                className="rounded-lg border border-[#c5a059]/30 bg-[#c5a059]/10 px-3 py-1.5 text-xs font-medium text-[#e6c989] transition hover:bg-[#c5a059]/20"
              >
                Use as Wallpaper
              </button>
            )}
            <a
              href={image.imageUrl}
              download={`bound-throne-scene-${image.id}.svg`}
              className="flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs text-[#ece7df] transition hover:bg-white/10"
            >
              <Download className="h-3.5 w-3.5" />
              Save
            </a>
            <button
              onClick={onClose}
              className="rounded-lg p-1.5 text-[#9a91a4] transition hover:bg-white/10 hover:text-white"
              aria-label="Close lightbox"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        <div className="flex flex-1 items-center justify-center overflow-auto bg-[#07060a] p-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={image.imageUrl}
            alt={image.scenePrompt}
            className="max-h-[68vh] w-auto rounded-lg border border-white/10 object-contain shadow-xl"
          />
        </div>

        <div className="border-t border-white/10 bg-[#14111a] px-5 py-3.5">
          <p className="text-xs uppercase tracking-wider text-[#9a91a4]">Scene Prompt</p>
          <p className="mt-1 text-sm text-[#ece7df]">{image.scenePrompt}</p>
        </div>
      </div>
    </div>
  );
}

