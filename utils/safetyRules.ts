// Rule-based safety device recommender. Sizes are derived from sizing results
// and the rule definitions in content/safety-rules.json.

import safetyRules from '~/content/safety-rules.json'
import type { PlanInput, SafetyRecommendation, SizingResult, SystemType } from './types'

interface SafetyRule {
  id: string
  appliesTo: string
  label: string
  factor: number
  appliedTo: 'isc' | 'maxDcCurrent' | 'acCurrent' | 'static'
  unit: string
  rationale: string
}

const RULES = safetyRules as SafetyRule[]

// Which rules to include for each system type. Keeps the rule list lean and
// avoids showing battery fuses when there's no battery, etc.
const RULES_BY_SYSTEM: Record<SystemType, ReadonlySet<string>> = {
  'off-grid': new Set([
    'pv-cc-fuse',
    'battery-fuse',
    'ac-output-breaker',
    'spd',
    'grounding',
    'dc-disconnect',
  ]),
  'hybrid': new Set([
    'pv-cc-fuse',
    'battery-fuse',
    'ac-output-breaker',
    'ac-disconnect',
    'spd',
    'grounding',
    'dc-disconnect',
  ]),
  'grid-tie': new Set([
    'anti-islanding',
    'ac-disconnect',
    'ac-output-breaker',
    'spd',
    'grounding',
    'dc-disconnect',
  ]),
}

export function computeSafetyRecommendations(
  input: PlanInput,
  sizing: SizingResult,
): SafetyRecommendation[] {
  const systemType: SystemType = input.systemType ?? 'off-grid'
  const allowed = RULES_BY_SYSTEM[systemType]

  const isc = sizing.chargeController.amps
  const maxDcCurrent = sizing.battery.required
    ? Math.ceil(sizing.inverter.continuousW / input.systemVoltage)
    : 0
  const acCurrent = Math.ceil(sizing.inverter.continuousW / 230) // PH ~230V

  return RULES
    .filter(rule => allowed.has(rule.id))
    .map(rule => {
      let rating: number | null = null
      if (rule.appliedTo === 'isc') rating = roundUpToBreaker(isc * rule.factor)
      else if (rule.appliedTo === 'maxDcCurrent') rating = roundUpToBreaker(maxDcCurrent * rule.factor)
      else if (rule.appliedTo === 'acCurrent') rating = roundUpToBreaker(acCurrent * rule.factor)
      return {
        id: rule.id,
        label: rule.label,
        rating,
        unit: rule.unit,
        rationale: rule.rationale,
      }
    })
}

// Standard breaker/fuse sizes (A) — round up to next available value.
const STANDARD_BREAKERS = [
  6, 10, 15, 16, 20, 25, 30, 32, 40, 50, 60, 63, 80, 100, 125, 150, 175, 200, 225, 250, 300, 350, 400,
]
function roundUpToBreaker(amps: number): number {
  for (const a of STANDARD_BREAKERS) if (a >= amps) return a
  return Math.ceil(amps / 50) * 50
}
