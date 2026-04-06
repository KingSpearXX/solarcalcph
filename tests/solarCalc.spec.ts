import { describe, it, expect } from 'vitest'
import {
  dailyEnergyWh,
  peakRunningW,
  peakSurgeW,
  defaultDodFor,
  sizeBattery,
  sizePvArray,
  sizeChargeController,
  sizeInverter,
  computeSizing,
} from '../utils/solarCalc'
import type { LoadItem, PlanInput } from '../utils/types'

const led = (qty = 1, hours = 6): LoadItem => ({
  id: 'led', name: 'LED', watts: 10, surgeFactor: 1, hoursPerDay: hours, qty,
})
const fridge = (): LoadItem => ({
  id: 'fridge', name: 'Fridge', watts: 120, surgeFactor: 3, hoursPerDay: 8, qty: 1,
})

describe('basic load math', () => {
  it('sums daily energy correctly', () => {
    expect(dailyEnergyWh([led(2, 5)])).toBe(100) // 10 * 5 * 2
    expect(dailyEnergyWh([led(2, 5), fridge()])).toBe(100 + 960)
  })

  it('computes peak running watts', () => {
    expect(peakRunningW([led(3), fridge()])).toBe(30 + 120)
  })

  it('computes surge watts using surgeFactor', () => {
    expect(peakSurgeW([led(3), fridge()])).toBe(30 * 1 + 120 * 3)
  })
})

describe('default DoD by chemistry', () => {
  it('LiFePO4 = 0.8', () => expect(defaultDodFor('LiFePO4')).toBe(0.8))
  it('AGM = 0.5', () => expect(defaultDodFor('AGM')).toBe(0.5))
  it('FLA = 0.5', () => expect(defaultDodFor('FLA')).toBe(0.5))
})

describe('battery sizing', () => {
  it('sizes a 12V LiFePO4 bank for 1 kWh/day with 1 day autonomy', () => {
    // (1000 * 1) / (0.8 * 0.9 * 0.95) = ~1462 Wh
    const result = sizeBattery(1000, 12, 'LiFePO4', 1, 0.9, 0.95)
    expect(result.wh).toBeGreaterThan(1450)
    expect(result.wh).toBeLessThan(1475)
    expect(result.ah).toBeCloseTo(result.wh / 12, 2)
    expect(result.dod).toBe(0.8)
  })

  it('AGM needs roughly 1.6× the bank size of LiFePO4 for the same load', () => {
    const lfp = sizeBattery(1000, 12, 'LiFePO4', 1, 0.9, 0.95)
    const agm = sizeBattery(1000, 12, 'AGM', 1, 0.9, 0.95)
    const ratio = agm.wh / lfp.wh
    expect(ratio).toBeGreaterThan(1.55)
    expect(ratio).toBeLessThan(1.65)
  })

  it('autonomy days scales the bank linearly', () => {
    const oneDay = sizeBattery(1000, 24, 'LiFePO4', 1, 0.9, 0.95)
    const twoDays = sizeBattery(1000, 24, 'LiFePO4', 2, 0.9, 0.95)
    expect(twoDays.wh / oneDay.wh).toBeCloseTo(2, 5)
  })
})

describe('PV array sizing', () => {
  it('sizes against PSH and system efficiency', () => {
    // 1000 Wh / (5 PSH * 0.75) = 266.67 Wp
    const pv = sizePvArray(1000, 5, 0.75)
    expect(pv.wp).toBeCloseTo(266.67, 1)
  })

  it('lower PSH means more panels needed', () => {
    const sunny = sizePvArray(1000, 5.5, 0.75)
    const cloudy = sizePvArray(1000, 4.0, 0.75)
    expect(cloudy.wp).toBeGreaterThan(sunny.wp)
  })
})

describe('charge controller sizing', () => {
  it('recommends MPPT for higher voltages', () => {
    const cc = sizeChargeController(800, 24)
    expect(cc.type).toBe('MPPT')
  })

  it('allows PWM for tiny 12V systems', () => {
    const cc = sizeChargeController(100, 12)
    expect(cc.type).toBe('PWM')
  })

  it('applies 1.25× safety factor on current', () => {
    // 240W / 12V = 20A → 25A after 1.25
    const cc = sizeChargeController(240, 12)
    expect(cc.amps).toBe(25)
  })

  it('uses a single standard-size unit for moderate arrays', () => {
    const cc = sizeChargeController(800, 24) // ~42A → next standard 50A
    expect(cc.count).toBe(1)
    expect(cc.perUnitAmps).toBe(50)
    expect(cc.note).toBeUndefined()
  })

  it('recommends multiple parallel units when total exceeds a single CC', () => {
    // 8000Wp on a 24V bank → 333A × 1.25 = 417A → 5 × 100A
    const cc = sizeChargeController(8000, 24)
    expect(cc.amps).toBeGreaterThan(400)
    expect(cc.count).toBeGreaterThan(1)
    expect(cc.perUnitAmps).toBe(100)
    expect(cc.note).toMatch(/parallel|higher voltage/i)
  })
})

describe('inverter sizing', () => {
  it('uses 1.25× continuous and surge factor for surge', () => {
    const result = sizeInverter([fridge()]) // 120 running, surge 360
    expect(result.continuousW).toBe(150) // 120 * 1.25
    expect(result.surgeW).toBe(360)
  })

  it('floors surge at 2× continuous for purely resistive loads', () => {
    // 5 LEDs, all surgeFactor 1 → calculated surge = 50W which is < continuous.
    // Real inverters always advertise surge ≥ 2× continuous, so the result
    // should be floored at 2× continuous, not the load-derived 50W.
    const leds: LoadItem[] = [
      { id: 'led', name: 'LED', watts: 10, surgeFactor: 1, hoursPerDay: 6, qty: 5 },
    ]
    const result = sizeInverter(leds)
    expect(result.continuousW).toBe(63) // ceil(50 * 1.25)
    expect(result.surgeW).toBeGreaterThanOrEqual(result.continuousW * 2)
  })

  it('inverter surge is always greater than or equal to continuous', () => {
    // Property-based sanity check across multiple load mixes
    const cases: LoadItem[][] = [
      [{ id: 'a', name: 'a', watts: 10,   surgeFactor: 1, hoursPerDay: 1, qty: 1 }],
      [{ id: 'b', name: 'b', watts: 100,  surgeFactor: 1, hoursPerDay: 1, qty: 5 }],
      [{ id: 'c', name: 'c', watts: 500,  surgeFactor: 2, hoursPerDay: 1, qty: 1 }],
      [{ id: 'd', name: 'd', watts: 1000, surgeFactor: 3, hoursPerDay: 1, qty: 1 }],
    ]
    for (const loads of cases) {
      const r = sizeInverter(loads)
      expect(r.surgeW).toBeGreaterThanOrEqual(r.continuousW)
    }
  })
})

describe('end-to-end scenarios', () => {
  it('Small DIY 12V system: 5 LEDs, fridge, fan, ~1 kWh/day', () => {
    const input: PlanInput = {
      systemType: 'off-grid',
      loadMode: 'appliances',
      loads: [
        { id: 'led', name: 'LED 10W', watts: 10, surgeFactor: 1, hoursPerDay: 6, qty: 5 },
        { id: 'fan', name: 'Fan',     watts: 55, surgeFactor: 2, hoursPerDay: 8, qty: 1 },
        { id: 'fridge', name: 'Fridge', watts: 120, surgeFactor: 3, hoursPerDay: 8, qty: 1 },
      ],
      systemVoltage: 12,
      chemistry: 'LiFePO4',
      psh: 4.7, // NCR
      autonomyDays: 1,
    }
    const r = computeSizing(input)
    // Daily Wh: 300 + 440 + 960 = 1700
    expect(r.dailyWh).toBe(1700)
    // Effective with 1.2× loss: 2040
    expect(r.effectiveDailyWh).toBeCloseTo(2040, 1)
    // PV: 2040 / (4.7 * 0.75) ≈ 578.7
    expect(r.pv.wp).toBeGreaterThan(570)
    expect(r.pv.wp).toBeLessThan(590)
    // Battery: ~2980 Wh → ~248 Ah at 12V
    expect(r.battery.ah).toBeGreaterThan(240)
    expect(r.battery.ah).toBeLessThan(260)
    // Inverter: continuous 1.25 × (50 + 55 + 120) = 281
    expect(r.inverter.continuousW).toBe(282)
  })

  it('SME 48V system scales appropriately', () => {
    const input: PlanInput = {
      systemType: 'off-grid',
      loadMode: 'appliances',
      loads: [
        { id: 'pc', name: 'PC', watts: 250, surgeFactor: 2, hoursPerDay: 8, qty: 4 },
        { id: 'ac', name: 'Aircon 1HP', watts: 750, surgeFactor: 3, hoursPerDay: 8, qty: 2 },
      ],
      systemVoltage: 48,
      chemistry: 'LiFePO4',
      psh: 5.0,
      autonomyDays: 1,
    }
    const r = computeSizing(input)
    // Daily Wh: 250*8*4 + 750*8*2 = 8000 + 12000 = 20000
    expect(r.dailyWh).toBe(20000)
    expect(r.chargeController.type).toBe('MPPT')
    // Battery Ah at 48V should be much smaller than at 12V
    expect(r.battery.ah).toBeLessThan(800)
  })
})

describe('system type branching', () => {
  const baseLoads = [
    { id: 'fridge', name: 'Fridge', watts: 120, surgeFactor: 3, hoursPerDay: 8, qty: 1 },
    { id: 'fan',    name: 'Fan',    watts: 55,  surgeFactor: 2, hoursPerDay: 8, qty: 1 },
  ]

  it('off-grid sizes a battery and charge controller', () => {
    const r = computeSizing({
      systemType: 'off-grid', loadMode: 'appliances',
      loads: baseLoads, systemVoltage: 24, chemistry: 'LiFePO4', psh: 5, autonomyDays: 1,
    })
    expect(r.battery.required).toBe(true)
    expect(r.battery.wh).toBeGreaterThan(0)
    expect(r.chargeController.required).toBe(true)
    expect(r.chargeController.amps).toBeGreaterThan(0)
    expect(r.inverter.type).toBe('standard')
  })

  it('hybrid uses smaller default autonomy and a hybrid inverter label', () => {
    const r = computeSizing({
      systemType: 'hybrid', loadMode: 'appliances',
      loads: baseLoads, systemVoltage: 24, chemistry: 'LiFePO4', psh: 5, autonomyDays: 0.5,
    })
    expect(r.battery.required).toBe(true)
    expect(r.battery.autonomyDays).toBe(0.5)
    expect(r.inverter.type).toBe('hybrid')
  })

  it('hybrid bank is roughly half of off-grid bank for the same loads', () => {
    const off = computeSizing({
      systemType: 'off-grid', loadMode: 'appliances',
      loads: baseLoads, systemVoltage: 24, chemistry: 'LiFePO4', psh: 5, autonomyDays: 1,
    })
    const hyb = computeSizing({
      systemType: 'hybrid', loadMode: 'appliances',
      loads: baseLoads, systemVoltage: 24, chemistry: 'LiFePO4', psh: 5, autonomyDays: 0.5,
    })
    expect(hyb.battery.wh / off.battery.wh).toBeCloseTo(0.5, 1)
  })

  it('grid-tie has no battery and no charge controller', () => {
    const r = computeSizing({
      systemType: 'grid-tie', loadMode: 'appliances',
      loads: baseLoads, systemVoltage: 24, chemistry: 'LiFePO4', psh: 5, autonomyDays: 0,
    })
    expect(r.battery.required).toBe(false)
    expect(r.battery.wh).toBe(0)
    expect(r.chargeController.required).toBe(false)
    expect(r.chargeController.type).toBe('N/A')
    expect(r.inverter.type).toBe('grid-tie')
    // Grid-tie inverter should be sized to PV array, not load
    expect(r.inverter.continuousW).toBeGreaterThan(0)
  })
})

describe('bill-based load input', () => {
  it('converts monthly kWh to daily Wh', () => {
    const r = computeSizing({
      systemType: 'grid-tie', loadMode: 'bill',
      loads: [],
      bill: { monthlyKwh: 300, tariffPhpPerKwh: 12 },
      systemVoltage: 24, chemistry: 'LiFePO4', psh: 5, autonomyDays: 0,
    })
    // 300 kWh/month → 10000 Wh/day
    expect(r.dailyWh).toBeCloseTo(10000, 0)
    expect(r.monthlyKwh).toBeCloseTo(300, 0)
  })

  it('produces savings figures when bill data is provided', () => {
    const r = computeSizing({
      systemType: 'grid-tie', loadMode: 'bill',
      loads: [],
      bill: { monthlyKwh: 300, tariffPhpPerKwh: 12 },
      systemVoltage: 24, chemistry: 'LiFePO4', psh: 5, autonomyDays: 0,
    })
    expect(r.savings).toBeDefined()
    expect(r.savings!.monthlyPhp).toBeCloseTo(3600, 0)
    expect(r.savings!.annualPhp).toBeCloseTo(43200, 0)
  })

  it('grid-tie offset target scales the PV array linearly', () => {
    const r100 = computeSizing({
      systemType: 'grid-tie', loadMode: 'bill',
      loads: [],
      bill: { monthlyKwh: 300, tariffPhpPerKwh: 12 },
      systemVoltage: 24, chemistry: 'LiFePO4', psh: 5, autonomyDays: 0,
      gridTieOffsetPct: 100,
    })
    const r80 = computeSizing({
      systemType: 'grid-tie', loadMode: 'bill',
      loads: [],
      bill: { monthlyKwh: 300, tariffPhpPerKwh: 12 },
      systemVoltage: 24, chemistry: 'LiFePO4', psh: 5, autonomyDays: 0,
      gridTieOffsetPct: 80,
    })
    expect(r80.pv.wp / r100.pv.wp).toBeCloseTo(0.8, 2)
    expect(r80.gridTie!.offsetTargetPct).toBe(80)
    expect(r100.gridTie!.kWp).toBeCloseTo(r100.pv.wp / 1000, 3)
  })

  it('off-grid bill input still sizes a battery', () => {
    const r = computeSizing({
      systemType: 'off-grid', loadMode: 'bill',
      loads: [],
      bill: { monthlyKwh: 150, tariffPhpPerKwh: 12 },
      systemVoltage: 48, chemistry: 'LiFePO4', psh: 5, autonomyDays: 1,
    })
    expect(r.battery.required).toBe(true)
    expect(r.battery.wh).toBeGreaterThan(0)
  })
})
