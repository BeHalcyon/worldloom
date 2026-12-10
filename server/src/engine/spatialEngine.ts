import type { NpcAgent, Vec2, WorldState, WorldZone } from '@worldloom/shared';

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export class SpatialEngine {
  /**
   * Computes a neat non-overlapping standing coordinate inside a zone for an NPC
   * based on its avatarSeed and slot index.
   */
  public static computeSlotPosition(zone: WorldZone, slotIndex: number, totalInZone: number, seed: number): Vec2 {
    const padX = Math.min(28, zone.width * 0.22);
    const padY = Math.min(24, zone.height * 0.26);
    const innerW = Math.max(24, zone.width - padX * 2);
    const innerH = Math.max(20, zone.height - padY * 2);

    const cols = Math.max(2, Math.ceil(Math.sqrt(Math.max(1, totalInZone))));
    const row = Math.floor(slotIndex / cols);
    const col = slotIndex % cols;
    const rows = Math.max(1, Math.ceil(totalInZone / cols));

    const jitterX = (((seed * 37 + slotIndex * 13) % 15) - 7) * 0.9;
    const jitterY = (((seed * 53 + slotIndex * 19) % 13) - 6) * 0.9;

    const x = zone.x + padX + ((col + 0.5) / cols) * innerW + jitterX;
    const y = zone.y + padY + ((row + 0.5) / rows) * innerH + jitterY;

    return {
      x: clamp(x, zone.x + 14, zone.x + zone.width - 14),
      y: clamp(y, zone.y + 18, zone.y + zone.height - 14),
    };
  }

  /**
   * Reassigns tidy spatial targets inside each zone and smoothly moves NPCs toward targets.
   */
  public static updateNpcSpatialPositions(world: WorldState, snap = false): void {
    const byZone = new Map<string, NpcAgent[]>();
    for (const npc of world.npcs) {
      const list = byZone.get(npc.zoneId) || [];
      list.push(npc);
      byZone.set(npc.zoneId, list);
    }

    for (const zone of world.zones) {
      const occupants = byZone.get(zone.id) || [];
      occupants.forEach((npc, idx) => {
        const target = this.computeSlotPosition(zone, idx, occupants.length, npc.avatarSeed + world.environment.tick);
        npc.targetPosition = target;
        if (snap) {
          npc.position = { ...target };
        } else {
          npc.position = {
            x: npc.position.x + (target.x - npc.position.x) * 0.72,
            y: npc.position.y + (target.y - npc.position.y) * 0.72,
          };
        }
      });

      // Update zone-level tension, rumorHeat, and dominant faction dynamically
      if (occupants.length > 0) {
        const avgStress =
          occupants.reduce((acc, n) => acc + (n.emotions.fear * 0.45 + n.emotions.anger * 0.4 + n.emotions.stress * 0.15), 0) /
          occupants.length;
        const crowdPressure = Math.max(0, occupants.length - 3) * 4.5;
        zone.tension = clamp(zone.tension * 0.55 + (avgStress + crowdPressure) * 0.45, 5, 100);

        const rumorCarriers = occupants.filter((n) => n.knownRumorIds.length > 0).length;
        const rumorRatio = (rumorCarriers / occupants.length) * 100;
        zone.rumorHeat = clamp(zone.rumorHeat * 0.6 + rumorRatio * 0.4, 0, 100);

        const factionCounts = new Map<string, number>();
        for (const n of occupants) {
          factionCounts.set(n.factionId, (factionCounts.get(n.factionId) || 0) + 1);
        }
        let bestFaction: string | undefined;
        let bestCount = 0;
        for (const [fId, cnt] of factionCounts.entries()) {
          if (cnt > bestCount) {
            bestCount = cnt;
            bestFaction = fId;
          }
        }
        zone.dominantFactionId = bestFaction;
      } else {
        zone.tension = clamp(zone.tension * 0.88, 5, 100);
        zone.rumorHeat = clamp(zone.rumorHeat * 0.9, 0, 100);
      }
    }
  }

  /**
   * Moves the Player Avatar to a coordinate or specific zone and returns the resolved zone.
   */
  public static movePlayer(world: WorldState, pos?: Vec2, zoneId?: string): WorldZone | undefined {
    let targetZone: WorldZone | undefined;

    if (zoneId) {
      targetZone = world.zones.find((z) => z.id === zoneId);
      if (targetZone) {
        world.player.zoneId = targetZone.id;
        world.player.position = {
          x: targetZone.x + targetZone.width * 0.5,
          y: targetZone.y + targetZone.height * 0.62,
        };
        world.player.targetPosition = { ...world.player.position };
      }
      return targetZone;
    }

    if (pos) {
      const clampedPos = {
        x: clamp(pos.x, 30, 970),
        y: clamp(pos.y, 30, 610),
      };
      world.player.position = clampedPos;
      world.player.targetPosition = clampedPos;

      // Determine nearest / containing zone
      targetZone = world.zones.find(
        (z) =>
          clampedPos.x >= z.x &&
          clampedPos.x <= z.x + z.width &&
          clampedPos.y >= z.y &&
          clampedPos.y <= z.y + z.height
      );

      if (!targetZone) {
        let bestDist = Infinity;
        for (const z of world.zones) {
          const cx = z.x + z.width / 2;
          const cy = z.y + z.height / 2;
          const d = Math.hypot(clampedPos.x - cx, clampedPos.y - cy);
          if (d < bestDist) {
            bestDist = d;
            targetZone = z;
          }
        }
      }

      if (targetZone) {
        world.player.zoneId = targetZone.id;
      }
    }

    return targetZone;
  }

  public static findZoneById(world: WorldState, zoneId: string): WorldZone | undefined {
    return world.zones.find((z) => z.id === zoneId);
  }
}
