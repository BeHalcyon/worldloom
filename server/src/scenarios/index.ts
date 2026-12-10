import type { ScenarioTemplate } from '@worldloom/shared';
import { changanGrainScenario } from './changanGrain.js';
import { echoValleyScenario } from './echoValley.js';
import { frostRingScenario } from './frostRing.js';
import { layoffEveScenario } from './layoffEve.js';

export const BUILTIN_SCENARIOS: ScenarioTemplate[] = [
  layoffEveScenario,
  frostRingScenario,
  echoValleyScenario,
  changanGrainScenario,
];

export function getScenarioById(id: string): ScenarioTemplate | undefined {
  return BUILTIN_SCENARIOS.find((s) => s.id === id);
}
