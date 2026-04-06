// One-shot plan computation: takes a PlanInput and returns the full PlanResult.

import type { PlanInput, PlanResult } from './types'
import { computeSizing } from './solarCalc'
import { computeWireSegments } from './wireSizing'
import { computeSafetyRecommendations } from './safetyRules'
import { compareToExisting } from './compareToExisting'
import { computeTopology } from './topology'

export function computePlan(input: PlanInput): PlanResult {
  const sizing = computeSizing(input)

  // Topology: run when the user has supplied a panel and a controller. The
  // panel count is taken from the explicit input if given, otherwise derived
  // from the just-computed PV array size (rounded up).
  const t = input.topology
  let topology
  if (t?.panel && t?.controller) {
    const derivedCount = Math.max(1, Math.ceil(sizing.pv.wp / t.panel.wp))
    const panelCount = (t.panelCount && t.panelCount > 0) ? t.panelCount : derivedCount
    topology = computeTopology({
      panel: t.panel,
      panelCount,
      controller: t.controller,
      ambientTempLowC: t.ambientTempLowC,
    })
  }

  const wires = computeWireSegments(input, sizing, topology?.best ?? null)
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
    topology,
    generatedAt: new Date().toISOString(),
  }
}
