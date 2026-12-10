import fs from 'node:fs';
import path from 'node:path';
import type { SimulationStatus, WorldState } from '@worldloom/shared';

export interface SavedWorldSummary {
  worldId: string;
  scenarioId: string;
  title: string;
  scenarioTitle?: string;
  tick: number;
  maxTicks?: number;
  status?: SimulationStatus;
  roleName?: string;
  endingTitle?: string;
  endingRank?: string;
  chatCount?: number;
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

  public deleteWorld(worldId: string): boolean {
    try {
      const target = this.getFilePath(worldId);
      const tmp = `${target}.tmp`;
      let existed = false;
      if (fs.existsSync(target)) {
        fs.unlinkSync(target);
        existed = true;
      }
      if (fs.existsSync(tmp)) {
        fs.unlinkSync(tmp);
      }
      return existed;
    } catch {
      return false;
    }
  }

  public listWorlds(): SavedWorldSummary[] {
    try {
      if (!fs.existsSync(this.dataDir)) return [];
      const files = fs.readdirSync(this.dataDir).filter((f) => f.endsWith('.json'));
      const list: SavedWorldSummary[] = [];
      for (const file of files) {
        try {
          const full = path.join(this.dataDir, file);
          const stat = fs.statSync(full);
          const parsed = JSON.parse(fs.readFileSync(full, 'utf8')) as WorldState;
          if (!parsed?.worldId || !parsed?.environment) continue;
          const soloChats = (parsed.npcs || []).reduce(
            (sum, n) => sum + (n.playerConversationHistory?.length || 0),
            0
          );
          const groupChats = parsed.groupDialogues?.length || 0;
          list.push({
            worldId: parsed.worldId,
            scenarioId: parsed.scenarioId,
            title: parsed.title,
            scenarioTitle: parsed.title,
            tick: parsed.environment.tick,
            maxTicks: parsed.environment.maxTicks,
            status: parsed.status,
            roleName: parsed.playerPersona?.roleName || parsed.player?.name,
            endingTitle: parsed.ending?.ending?.title,
            endingRank: parsed.ending?.ending?.rank,
            chatCount: soloChats + groupChats,
            branchCount: (parsed.branches || []).length,
            headline: parsed.environment.headline,
            updatedAt: stat.mtime.toISOString(),
          });
        } catch {
          // Skip malformed save file without breaking the archive list
        }
      }
      return list.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)).slice(0, 30);
    } catch {
      return [];
    }
  }
}
