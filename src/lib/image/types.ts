import { SerializedVisualAnchor } from "@/lib/types";

export interface ImageGenParams {
  characterName: string;
  scenePrompt: string;
  sceneHash: string;
  aspect?: "square" | "portrait" | "wide";
  visualAnchor?: SerializedVisualAnchor | null;
  priorScenePrompt?: string | null;
}

export interface ImageGenResult {
  buffer: Buffer;
  contentType: string;
  extension: string;
  provider: string;
}

export interface ImageProvider {
  readonly name: string;
  generateScene(params: ImageGenParams): Promise<ImageGenResult>;
}

