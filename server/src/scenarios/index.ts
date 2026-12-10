import type { ScenarioTemplate } from '@worldloom/shared';
import { celebrityScandalScenario } from './celebrityScandal.js';
import { changanGrainScenario } from './changanGrain.js';
import { chibiEveScenario } from './chibiEve.js';
import { echoValleyScenario } from './echoValley.js';
import { frostRingScenario } from './frostRing.js';
import { layoffEveScenario } from './layoffEve.js';
import { mingSilkReformScenario } from './mingSilkReform.js';
import { palaceTeaScenario } from './palaceTea.js';

export const BUILTIN_SCENARIOS: ScenarioTemplate[] = [
  mingSilkReformScenario,
  palaceTeaScenario,
  celebrityScandalScenario,
  chibiEveScenario,
  changanGrainScenario,
  layoffEveScenario,
  frostRingScenario,
  echoValleyScenario,
];

export function getScenarioById(id: string): ScenarioTemplate | undefined {
  return BUILTIN_SCENARIOS.find((s) => s.id === id);
}
