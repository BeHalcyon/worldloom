import fs from 'node:fs';
import path from 'node:path';
import type { WorldState } from '@worldloom/shared';

export interface SavedWorldSummary {
  worldId: string;
  scenarioId: string;
  title: string;
  tick: number;
  branchCount: number;
  headline: string;
  updatedAt: string;
}

/**
 * Atomic JSON World Persistence Store (zero native C++ build headaches on Windows)
 */
export class WorldStore {
  private readonly dataDir: string;

  constructor(baseDir?: string) {
    const envDataDir = process.env.WORLDLOOM_DATA_DIR?.trim();
    this.dataDir =
      baseDir ||
      (envDataDir
        ? path.resolve(envDataDir, 'worlds')
        : path.resolve(process.cwd(), 'data', 'worlds'));
    fs.mkdirSync(this.dataDir, { recursive: true });
  }

  private getFilePath(worldId: string): string {
    const safe = worldId.replace(/[^a-zA-Z0-9_-]/g, '_');
    return path.join(this.dataDir, `${safe}.json`);
  }

  public saveWorld(world: WorldState): void {
    try {
      const target = this.getFilePath(world.worldId);
      const tmp = `${target}.tmp`;
      fs.writeFileSync(tmp, JSON.stringify(world), 'utf8');
      fs.renameSync(tmp, target);
    } catch {
      // Non-fatal persistence failure should never halt live sandbox
    }
  }

  public loadWorld(worldId: string): WorldState | null {
    try {
      const target = this.getFilePath(worldId);
      if (!fs.existsSync(target)) return null;
      return JSON.parse(fs.readFileSync(target, 'utf8')) as WorldState;
    } catch {
      return null;
    }
  }

  public listWorlds(): SavedWorldSummary[] {
    try {
      if (!fs.existsSync(this.dataDir)) return [];
      const files = fs.readdirSync(this.dataDir).filter((f) => f.endsWith('.json'));
      const list: SavedWorldSummary[] = [];
      for (const file of files) {
        const full = path.join(this.dataDir, file);
        const stat = fs.statSync(full);
        const parsed = JSON.parse(fs.readFileSync(full, 'utf8')) as WorldState;
        list.push({
          worldId: parsed.worldId,
          scenarioId: parsed.scenarioId,
          title: parsed.title,
          tick: parsed.environment.tick,
          branchCount: parsed.branches.length,
          headline: parsed.environment.headline,
          updatedAt: stat.mtime.toISOString(),
        });
      }
      return list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 20);
    } catch {
      return [];
    }
  }
}
