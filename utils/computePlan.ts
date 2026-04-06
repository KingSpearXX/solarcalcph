// One-shot plan computation: takes a PlanInput and returns the full PlanResult.

import type { PlanInput, PlanResult } from './types'
import { computeSizing } from './solarCalc'
import { computeWireSegments } from './wireSizing'
import { computeSafetyRecommendations } from './safetyRules'
import { compareToExisting } from './compareToExisting'

export function computePlan(input: PlanInput): PlanResult {
  const sizing = computeSizing(input)
  const wires = computeWireSegments(input, sizing)
  const safety = computeSafetyRecommendations(input, sizing)
  const check = input.calcMode === 'check' && input.existing
    ? compareToExisting(input, sizing, input.existing)
    : undefined
  return {
    input,
    sizing,
    wires,
    safety,
    check,
    generatedAt: new Date().toISOString(),
  }
}
