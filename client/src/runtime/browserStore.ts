import type { WorldState } from '@worldloom/shared';
import type { SavedWorldSummary, WorldStore as ServerWorldStore } from '../../../server/src/storage/store.js';

export type { SavedWorldSummary };

type PublicInterface<T> = { [K in keyof T]: T[K] };

const INDEX_STORAGE_KEY = 'worldloom_demo_worlds_index';
const WORLD_STORAGE_PREFIX = 'worldloom_demo_world:';
const MAX_PERSISTED_WORLDS = 10;

interface MemoryEntry {
  world: WorldState;
  summary: SavedWorldSummary;
}

function sanitizeWorldId(worldId: string): string {
  return worldId.replace(/[^a-zA-Z0-9_-]/g, '_');
}

function getStorage(): Storage | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    // Storage access blocked (e.g. restricted iframe / privacy mode)
  }
  return null;
}

function buildSummary(world: WorldState, updatedAt: string): SavedWorldSummary {
  const soloChats = (world.npcs || []).reduce(
    (sum, n) => sum + (n.playerConversationHistory?.length || 0),
    0
  );
  const groupChats = world.groupDialogues?.length || 0;
  return {
    worldId: world.worldId,
    scenarioId: world.scenarioId,
    title: world.title,
    scenarioTitle: world.title,
    tick: world.environment.tick,
    maxTicks: world.environment.maxTicks,
    status: world.status,
    roleName: world.playerPersona?.roleName || world.player?.name,
    endingTitle: world.ending?.ending?.title,
    endingRank: world.ending?.ending?.rank,
    chatCount: soloChats + groupChats,
    branchCount: world.branches.length,
    headline: world.environment.headline,
    updatedAt,
  };
}

/**
 * Browser-backed WorldStore implementing the exact server WorldStore API
 * using localStorage with quota eviction and an in-memory fallback.
 */
export class WorldStore implements PublicInterface<ServerWorldStore> {
  private readonly memoryFallback = new Map<string, MemoryEntry>();

  constructor(_baseDir?: string) {
    // baseDir unused in browser storage mode
  }

  private getWorldKey(worldId: string): string {
    return `${WORLD_STORAGE_PREFIX}${sanitizeWorldId(worldId)}`;
  }

  private readIndex(storage: Storage): SavedWorldSummary[] {
    try {
      const raw = storage.getItem(INDEX_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? (parsed as SavedWorldSummary[]) : [];
    } catch {
      return [];
    }
  }

  private writeIndex(storage: Storage, entries: SavedWorldSummary[]): void {
    try {
      storage.setItem(INDEX_STORAGE_KEY, JSON.stringify(entries.slice(0, MAX_PERSISTED_WORLDS)));
    } catch {
      // Non-fatal
    }
  }

  public saveWorld(world: WorldState): void {
    const updatedAt = new Date().toISOString();
    const summary = buildSummary(world, updatedAt);

    try {
      this.memoryFallback.set(world.worldId, {
        world: structuredClone(world),
        summary,
      });
    } catch {
      // Ignore clone error
    }

    const storage = getStorage();
    if (!storage) return;

    const key = this.getWorldKey(world.worldId);
    let serialized: string;
    try {
      serialized = JSON.stringify(world);
    } catch {
      return;
    }

    const existingIndex = this.readIndex(storage).filter((item) => item.worldId !== world.worldId);
    const nextIndex = [summary, ...existingIndex].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

    // Trim oldest entries beyond MAX_PERSISTED_WORLDS before saving
    while (nextIndex.length > MAX_PERSISTED_WORLDS) {
      const removed = nextIndex.pop();
      if (removed) {
        try {
          storage.removeItem(this.getWorldKey(removed.worldId));
        } catch {
          // Ignore
        }
      }
    }

    try {
      storage.setItem(key, serialized);
      this.writeIndex(storage, nextIndex);
      return;
    } catch {
      // Likely QuotaExceededError: evict older saves one by one and retry
    }

    while (nextIndex.length > 1) {
      const oldest = nextIndex.pop();
      if (oldest && oldest.worldId !== world.worldId) {
        try {
          storage.removeItem(this.getWorldKey(oldest.worldId));
        } catch {
          // Ignore
        }
      }
      try {
        storage.setItem(key, serialized);
        this.writeIndex(storage, nextIndex);
        return;
      } catch {
        // Keep evicting until space frees up
      }
    }
  }

  public loadWorld(worldId: string): WorldState | null {
    const storage = getStorage();
    if (storage) {
      try {
        const raw = storage.getItem(this.getWorldKey(worldId));
        if (raw) {
          return JSON.parse(raw) as WorldState;
        }
      } catch {
        // Fall through to memory fallback
      }
    }

    const mem = this.memoryFallback.get(worldId);
    return mem ? structuredClone(mem.world) : null;
  }

  public deleteWorld(worldId: string): boolean {
    let existed = this.memoryFallback.delete(worldId);
    const storage = getStorage();
    if (storage) {
      const key = this.getWorldKey(worldId);
      try {
        if (storage.getItem(key) !== null) {
          existed = true;
        }
        storage.removeItem(key);
        const existingIndex = this.readIndex(storage);
        const filtered = existingIndex.filter((item) => item.worldId !== worldId);
        if (filtered.length !== existingIndex.length) {
          existed = true;
          this.writeIndex(storage, filtered);
        }
      } catch {
        // Ignore storage error
      }
    }
    return existed;
  }

  public listWorlds(): SavedWorldSummary[] {
    const merged = new Map<string, SavedWorldSummary>();

    const storage = getStorage();
    if (storage) {
      for (const item of this.readIndex(storage)) {
        if (item?.worldId) {
          merged.set(item.worldId, item);
        }
      }
    }

    for (const [id, entry] of this.memoryFallback.entries()) {
      const prev = merged.get(id);
      if (!prev || entry.summary.updatedAt > prev.updatedAt) {
        merged.set(id, entry.summary);
      }
    }

    return Array.from(merged.values())
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      .slice(0, 20);
  }
}
