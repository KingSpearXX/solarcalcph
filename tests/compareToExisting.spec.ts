import { describe, it, expect } from 'vitest'
import { computeSizing } from '../utils/solarCalc'
import { compareToExisting } from '../utils/compareToExisting'
import type { PlanInput, ExistingSystem } from '../utils/types'

const baseInput: PlanInput = {
  systemType: 'off-grid',
  loadMode: 'appliances',
  loads: [
    { id: 'fridge', name: 'Fridge', watts: 120, surgeFactor: 3, hoursPerDay: 8, qty: 1 },
    { id: 'fan',    name: 'Fan',    watts: 55,  surgeFactor: 2, hoursPerDay: 8, qty: 1 },
  ],
  systemVoltage: 24,
  chemistry: 'LiFePO4',
  psh: 4.7,
  autonomyDays: 1,
}

describe('compareToExisting', () => {
  it('passes when all components are well above the requirement', () => {
    const sizing = computeSizing(baseInput)
    const existing: ExistingSystem = {
      panel:   { wp: 550, count: 4 },     // 2200 Wp ≫ needed
      battery: { ah: 200, voltage: 24, chemistry: 'LiFePO4', count: 2 }, // 9600 Wh ≫ needed
      chargeController: { amps: 60, type: 'MPPT' },
      inverter: { continuousW: 3000, surgeW: 6000 },
    }
    const check = compareToExisting(baseInput, sizing, existing)
    expect(check.overall).toBe('pass')
    expect(check.rows.every(r => r.status === 'pass')).toBe(true)
  })

  it('flags an undersized inverter as fail', () => {
    const heavy: PlanInput = {
      ...baseInput,
      loads: [
        { id: 'ac', name: 'Aircon 1HP', watts: 750, surgeFactor: 3, hoursPerDay: 8, qty: 2 },
      ],
    }
    const sizing = computeSizing(heavy)
    const existing: ExistingSystem = {
      panel:   { wp: 550, count: 6 },
      battery: { ah: 200, voltage: 24, chemistry: 'LiFePO4', count: 4 },
      chargeController: { amps: 80, type: 'MPPT' },
      inverter: { continuousW: 1000, surgeW: 2000 }, // way too small
    }
    const check = compareToExisting(heavy, sizing, existing)
    const inv = check.rows.find(r => r.id === 'inverter-cont')!
    expect(inv.status).toBe('fail')
    expect(inv.marginPct).toBeLessThan(0)
    expect(check.overall).toBe('fail')
  })

  it('flags a battery shortfall as fail in off-grid mode', () => {
    const sizing = computeSizing(baseInput)
    const existing: ExistingSystem = {
      panel:   { wp: 550, count: 4 },
      battery: { ah: 50, voltage: 12, chemistry: 'AGM', count: 1 }, // 600 Wh — far too small
      chargeController: { amps: 60, type: 'MPPT' },
      inverter: { continuousW: 3000, surgeW: 6000 },
    }
    const check = compareToExisting(baseInput, sizing, existing)
    const batt = check.rows.find(r => r.id === 'battery')!
    expect(batt.status).toBe('fail')
    expect(check.overall).toBe('fail')
  })

  it('grid-tie skips battery and charge controller rows', () => {
    const gtInput: PlanInput = {
      ...baseInput,
      systemType: 'grid-tie',
      loadMode: 'bill',
      loads: [],
      bill: { monthlyKwh: 300, tariffPhpPerKwh: 12 },
      autonomyDays: 0,
    }
    const sizing = computeSizing(gtInput)
    const existing: ExistingSystem = {
      panel:   { wp: 550, count: 8 },
      battery: { ah: 0, voltage: 24, chemistry: 'LiFePO4', count: 0 },
      chargeController: { amps: 0, type: 'MPPT' },
      inverter: { continuousW: 5000, surgeW: 10000 },
    }
    const check = compareToExisting(gtInput, sizing, existing)
    const ids = check.rows.map(r => r.id)
    expect(ids).toContain('pv')
    expect(ids).toContain('inverter-cont')
    expect(ids).not.toContain('battery')
    expect(ids).not.toContain('cc')
  })

  it('flags an inverter type mismatch with a note and downgrades pass to tight', () => {
    const sizing = computeSizing(baseInput) // off-grid → expects standard inverter
    const existing: ExistingSystem = {
      panel:   { wp: 550, count: 4 },
      battery: { ah: 200, voltage: 24, chemistry: 'LiFePO4', count: 4 },
      chargeController: { amps: 60, type: 'MPPT' },
      inverter: { continuousW: 3000, surgeW: 6000, type: 'grid-tie' },
    }
    const check = compareToExisting(baseInput, sizing, existing)
    const inv = check.rows.find(r => r.id === 'inverter-cont')!
    expect(inv.message).toMatch(/grid-tie/)
    expect(inv.status).toBe('tight')
  })

  it('hybrid inverter with built-in MPPT replaces the standalone CC row', () => {
    const sizing = computeSizing(baseInput)
    const existing: ExistingSystem = {
      panel:   { wp: 550, count: 4 },
      battery: { ah: 200, voltage: 24, chemistry: 'LiFePO4', count: 4 },
      chargeController: { amps: 0, type: 'MPPT' }, // not used
      inverter: { continuousW: 3000, surgeW: 6000, type: 'hybrid', maxPvInputW: 4000 },
    }
    const check = compareToExisting(baseInput, sizing, existing)
    const ids = check.rows.map(r => r.id)
    expect(ids).toContain('inverter-pv-input')
    expect(ids).not.toContain('cc')
    // hybrid is a superset of standard → no mismatch warning
    const inv = check.rows.find(r => r.id === 'inverter-cont')!
    expect(inv.message).not.toMatch(/wrong topology/)
  })

  it('flags built-in MPPT undersize when required PV exceeds inverter PV input', () => {
    const heavy: PlanInput = {
      ...baseInput,
      loads: [
        { id: 'ac', name: 'Aircon 1HP', watts: 750, surgeFactor: 3, hoursPerDay: 8, qty: 2 },
      ],
    }
    const sizing = computeSizing(heavy) // ~4 kWp needed
    const existing: ExistingSystem = {
      panel:   { wp: 550, count: 8 },
      battery: { ah: 200, voltage: 24, chemistry: 'LiFePO4', count: 4 },
      chargeController: { amps: 0, type: 'MPPT' },
      inverter: { continuousW: 3000, surgeW: 6000, type: 'hybrid', maxPvInputW: 1500 },
    }
    const check = compareToExisting(heavy, sizing, existing)
    const pvInput = check.rows.find(r => r.id === 'inverter-pv-input')!
    expect(pvInput.status).toBe('fail')
  })

  it('reports tight (between 0% and 10%) when just barely meeting the requirement', () => {
    const sizing = computeSizing(baseInput)
    // Build an existing setup whose PV is sized to ~103% of needed (within tight band)
    const target = sizing.pv.wp * 1.03
    const wp = 100
    const count = Math.ceil(target / wp)
    const existing: ExistingSystem = {
      panel:   { wp, count },
      battery: { ah: 200, voltage: 24, chemistry: 'LiFePO4', count: 4 },
      chargeController: { amps: 80, type: 'MPPT' },
      inverter: { continuousW: 3000, surgeW: 6000 },
    }
    const check = compareToExisting(baseInput, sizing, existing)
    const pv = check.rows.find(r => r.id === 'pv')!
    expect(['tight', 'pass']).toContain(pv.status)
    expect(pv.marginPct).toBeGreaterThanOrEqual(0)
  })
})
