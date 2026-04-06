import { describe, it, expect } from 'vitest'
import { computeSafetyRecommendations } from '../utils/safetyRules'
import { computeSizing } from '../utils/solarCalc'
import type { PlanInput } from '../utils/types'

describe('safety recommendations', () => {
  const input: PlanInput = {
    systemType: 'off-grid', loadMode: 'appliances',
    loads: [
      { id: 'fridge', name: 'Fridge', watts: 120, surgeFactor: 3, hoursPerDay: 8, qty: 1 },
      { id: 'fan', name: 'Fan', watts: 55, surgeFactor: 2, hoursPerDay: 8, qty: 1 },
    ],
    systemVoltage: 24,
    chemistry: 'LiFePO4',
    psh: 4.7,
    autonomyDays: 1,
  }

  it('returns a recommendation for each off-grid rule', () => {
    const sizing = computeSizing(input)
    const recs = computeSafetyRecommendations(input, sizing)
    const ids = recs.map(r => r.id)
    expect(ids).toContain('pv-cc-fuse')
    expect(ids).toContain('battery-fuse')
    expect(ids).toContain('ac-output-breaker')
    expect(ids).toContain('spd')
    expect(ids).toContain('grounding')
  })

  it('static rules have no rating', () => {
    const sizing = computeSizing(input)
    const recs = computeSafetyRecommendations(input, sizing)
    const grounding = recs.find(r => r.id === 'grounding')
    expect(grounding!.rating).toBeNull()
  })

  it('current-derived rules return positive ratings', () => {
    const sizing = computeSizing(input)
    const recs = computeSafetyRecommendations(input, sizing)
    const pvFuse = recs.find(r => r.id === 'pv-cc-fuse')
    expect(pvFuse!.rating).not.toBeNull()
    expect(pvFuse!.rating!).toBeGreaterThan(0)
  })

  it('grid-tie includes anti-islanding and AC disconnect, omits battery fuse', () => {
    const gtInput: PlanInput = {
      systemType: 'grid-tie', loadMode: 'bill',
      loads: [],
      bill: { monthlyKwh: 300, tariffPhpPerKwh: 12 },
      systemVoltage: 24, chemistry: 'LiFePO4', psh: 5, autonomyDays: 0,
    }
    const sizing = computeSizing(gtInput)
    const recs = computeSafetyRecommendations(gtInput, sizing)
    const ids = recs.map(r => r.id)
    expect(ids).toContain('anti-islanding')
    expect(ids).toContain('ac-disconnect')
    expect(ids).not.toContain('battery-fuse')
    expect(ids).not.toContain('pv-cc-fuse')
  })
})
