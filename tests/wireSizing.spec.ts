import { describe, it, expect } from 'vitest'
import { selectWire, computeWireSegments } from '../utils/wireSizing'
import { computeSizing } from '../utils/solarCalc'
import type { PlanInput } from '../utils/types'

describe('selectWire', () => {
  it('picks a heavier gauge for higher current', () => {
    const small = selectWire(10, 12, 3)
    const big = selectWire(80, 12, 3)
    expect(small).not.toBeNull()
    expect(big).not.toBeNull()
    expect(big!.mm2).toBeGreaterThan(small!.mm2)
  })

  it('picks a heavier gauge for longer runs (voltage drop dominates)', () => {
    const short = selectWire(20, 12, 1)
    const long = selectWire(20, 12, 15)
    expect(short).not.toBeNull()
    expect(long).not.toBeNull()
    expect(long!.mm2).toBeGreaterThanOrEqual(short!.mm2)
  })

  it('keeps voltage drop within limit', () => {
    const r = selectWire(20, 12, 5)
    expect(r).not.toBeNull()
    expect(r!.voltageDropPct).toBeLessThanOrEqual(3)
  })
})

describe('computeWireSegments', () => {
  it('produces three labelled segments for an off-grid plan', () => {
    const input: PlanInput = {
      systemType: 'off-grid', loadMode: 'appliances',
      loads: [{ id: 'tv', name: 'TV', watts: 80, surgeFactor: 1, hoursPerDay: 5, qty: 1 }],
      systemVoltage: 12,
      chemistry: 'LiFePO4',
      psh: 4.7,
      autonomyDays: 1,
    }
    const sizing = computeSizing(input)
    const segs = computeWireSegments(input, sizing)
    expect(segs).toHaveLength(3)
    expect(segs.map(s => s.id)).toEqual(['pv-cc', 'cc-battery', 'battery-inverter'])
    for (const s of segs) {
      expect(s.recommended).not.toBeNull()
    }
  })

  it('hybrid adds an AC tie segment', () => {
    const input: PlanInput = {
      systemType: 'hybrid', loadMode: 'appliances',
      loads: [{ id: 'fridge', name: 'Fridge', watts: 120, surgeFactor: 3, hoursPerDay: 8, qty: 1 }],
      systemVoltage: 24, chemistry: 'LiFePO4', psh: 5, autonomyDays: 0.5,
    }
    const sizing = computeSizing(input)
    const segs = computeWireSegments(input, sizing)
    expect(segs.map(s => s.id)).toContain('inverter-acpanel')
    expect(segs.length).toBe(4)
  })

  it('grid-tie produces only PV→inverter and inverter→AC panel', () => {
    const input: PlanInput = {
      systemType: 'grid-tie', loadMode: 'bill',
      loads: [],
      bill: { monthlyKwh: 300, tariffPhpPerKwh: 12 },
      systemVoltage: 24, chemistry: 'LiFePO4', psh: 5, autonomyDays: 0,
    }
    const sizing = computeSizing(input)
    const segs = computeWireSegments(input, sizing)
    expect(segs).toHaveLength(2)
    expect(segs.map(s => s.id)).toEqual(['pv-inverter', 'inverter-acpanel'])
  })
})
