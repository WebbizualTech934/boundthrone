export type WorkspaceEventType =
  | "connected"
  | "stats_updated"
  | "character_updated"
  | "chat_updated"
  | "wallpaper_updated"
  | "config_updated";

export interface WorkspaceEvent {
  type: WorkspaceEventType;
  timestamp: string;
  payload?: Record<string, unknown>;
}

type Listener = (event: WorkspaceEvent) => void;

const globalBus = globalThis as unknown as {
  __btListeners?: Set<Listener>;
};

function getListeners(): Set<Listener> {
  if (!globalBus.__btListeners) {
    globalBus.__btListeners = new Set<Listener>();
  }
  return globalBus.__btListeners;
}

export function subscribeWorkspaceEvents(listener: Listener): () => void {
  const set = getListeners();
  set.add(listener);
  return () => {
    set.delete(listener);
  };
}

export function emitWorkspaceEvent(
  type: WorkspaceEventType,
  payload?: Record<string, unknown>
) {
  const event: WorkspaceEvent = {
    type,
    timestamp: new Date().toISOString(),
    payload,
  };
  for (const listener of getListeners()) {
    try {
      listener(event);
    } catch {
      // Ignore closed subscriber errors
    }
  }
}
