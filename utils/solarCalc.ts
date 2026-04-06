// Pure solar sizing engine. Framework-free, fully unit-tested.
// All inputs come from typed objects; outputs feed UI, exporter, diagram, and rule engine.

import type {
  BatteryChemistry,
  LoadItem,
  PlanInput,
  SizingResult,
  SystemType,
} from './types'

const DEFAULTS = {
  systemLossFactor: 1.2,
  inverterEff: 0.9,
  tempDerate: 0.95,
  systemEff: 0.75,
} as const

export function defaultDodFor(chem: BatteryChemistry): number {
  switch (chem) {
    case 'LiFePO4': return 0.8
    case 'AGM':     return 0.5
    case 'GEL':     return 0.5
    case 'FLA':     return 0.5
  }
}

export function dailyEnergyWh(loads: LoadItem[]): number {
  return loads.reduce(
    (sum, l) => sum + l.watts * l.hoursPerDay * l.qty,
    0,
  )
}

export function peakRunningW(loads: LoadItem[]): number {
  return loads.reduce((sum, l) => sum + l.watts * l.qty, 0)
}

export function peakSurgeW(loads: LoadItem[]): number {
  return loads.reduce((sum, l) => sum + l.watts * l.qty * l.surgeFactor, 0)
}

// Convert a Meralco-style monthly bill into daily Wh.
// Use this when the user only knows their bill in pesos and a tariff rate.
export function billToDailyWh(monthlyKwh: number): number {
  return (monthlyKwh * 1000) / 30
}

export function monthlyKwhFromBill(monthlyBillPhp: number, tariffPhpPerKwh: number): number {
  if (tariffPhpPerKwh <= 0) return 0
  return monthlyBillPhp / tariffPhpPerKwh
}

export function sizeBattery(
  effectiveDailyWh: number,
  systemVoltage: number,
  chemistry: BatteryChemistry,
  autonomyDays: number,
  inverterEff: number,
  tempDerate: number,
  dodOverride?: number,
) {
  const dod = dodOverride ?? defaultDodFor(chemistry)
  const wh = (effectiveDailyWh * autonomyDays) / (dod * inverterEff * tempDerate)
  const ah = wh / systemVoltage
  return { wh, ah, chemistry, dod, autonomyDays }
}

export function sizePvArray(
  effectiveDailyWh: number,
  psh: number,
  systemEff: number,
): { wp: number; psh: number } {
  const wp = effectiveDailyWh / (psh * systemEff)
  return { wp, psh }
}

// Standard single-unit MPPT/PWM ratings actually sold for residential systems.
// Anything beyond 100A typically means parallel controllers or stepping the bank up.
const STANDARD_CC_SIZES = [10, 20, 30, 40, 50, 60, 80, 100]
const MAX_SINGLE_UNIT_AMPS = 100

export function sizeChargeController(
  pvWp: number,
  systemVoltage: number,
): {
  amps: number
  type: 'PWM' | 'MPPT'
  perUnitAmps: number
  count: number
  note?: string
} {
  // NEC 690.8: continuous current factor of 1.25 on PV → battery charging current.
  const baseCurrent = pvWp / systemVoltage
  const amps = Math.ceil(baseCurrent * 1.25)
  // MPPT is the modern default — only recommend PWM for tiny 12V trickle setups
  // (under 200Wp) where the price difference still matters.
  const type: 'PWM' | 'MPPT' = pvWp >= 200 || systemVoltage >= 24 ? 'MPPT' : 'PWM'

  // Pick a sensible per-unit rating. If the total exceeds what a single
  // controller can handle, recommend N parallel controllers (each capped at 100A).
  let perUnitAmps: number
  let count: number
  let note: string | undefined
  if (amps <= MAX_SINGLE_UNIT_AMPS) {
    perUnitAmps = STANDARD_CC_SIZES.find(s => s >= amps) ?? MAX_SINGLE_UNIT_AMPS
    count = 1
  } else {
    perUnitAmps = MAX_SINGLE_UNIT_AMPS
    count = Math.ceil(amps / MAX_SINGLE_UNIT_AMPS)
    note = `${amps}A is beyond any single MPPT controller. Use ${count} × ${perUnitAmps}A in parallel, or step the battery bank up to a higher voltage to reduce current.`
  }

  return { amps, type, perUnitAmps, count, note }
}

// Real-world inverters always advertise a surge rating that exceeds their
// continuous rating — typically 2× for pure-sine units. We floor the calculated
// surge at 2× continuous so the recommendation matches buyable hardware even
// when all loads are purely resistive (surgeFactor 1).
const SURGE_OVER_CONTINUOUS = 2

export function sizeInverter(loads: LoadItem[]): { continuousW: number; surgeW: number } {
  const running = peakRunningW(loads)
  const surge = peakSurgeW(loads)
  // 25% headroom on continuous capacity
  const continuousW = Math.ceil(running * 1.25)
  // Surge: take whichever is larger between the load-derived surge sum and the
  // physical inverter minimum (2× continuous).
  const surgeW = Math.max(Math.ceil(surge), continuousW * SURGE_OVER_CONTINUOUS)
  return { continuousW, surgeW }
}

// Default autonomy when the user hasn't picked one. Hybrid systems lean on the
// grid for backup so they need much less battery; off-grid needs at least a day.
export function defaultAutonomyDays(systemType: SystemType): number {
  if (systemType === 'grid-tie') return 0
  if (systemType === 'hybrid') return 0.5
  return 1
}

function deriveLoadsForBill(input: PlanInput): {
  dailyWh: number
  peakRunning: number
  peakSurge: number
} {
  const bill = input.bill
  if (!bill) return { dailyWh: 0, peakRunning: 0, peakSurge: 0 }
  const dailyWh = billToDailyWh(bill.monthlyKwh)
  // Heuristic: assume daily usage is roughly compressed into ~10 active hours.
  // This gives a rough peak load estimate so we can still size an inverter.
  const peakRunning = bill.estimatedPeakLoadW ?? Math.ceil(dailyWh / 10)
  const peakSurge = peakRunning * 2 // generic surge headroom
  return { dailyWh, peakRunning, peakSurge }
}

export function computeSizing(input: PlanInput): SizingResult {
  const lossFactor = input.systemLossFactor ?? DEFAULTS.systemLossFactor
  const inverterEff = input.inverterEff ?? DEFAULTS.inverterEff
  const tempDerate = input.tempDerate ?? DEFAULTS.tempDerate
  const systemEff = input.systemEff ?? DEFAULTS.systemEff
  const systemType: SystemType = input.systemType ?? 'off-grid'
  const loadMode = input.loadMode ?? 'appliances'

  // Resolve daily energy + peak load from whichever input mode is active.
  let dailyWh: number
  let pRunning: number
  let pSurge: number
  if (loadMode === 'bill') {
    const derived = deriveLoadsForBill(input)
    dailyWh = derived.dailyWh
    pRunning = derived.peakRunning
    pSurge = derived.peakSurge
  } else {
    dailyWh = dailyEnergyWh(input.loads)
    pRunning = peakRunningW(input.loads)
    pSurge = peakSurgeW(input.loads)
  }

  const effectiveDailyWh = dailyWh * lossFactor
  const monthlyKwh = (dailyWh * 30) / 1000

  const pv = sizePvArray(effectiveDailyWh, input.psh, systemEff)

  // Grid-tie offset target: scale the PV array to cover only N% of consumption.
  // Default 90% is the sweet spot for PH net metering since exported energy
  // is credited at generation rate, not retail.
  let gridTieReport: SizingResult['gridTie']
  if (systemType === 'grid-tie') {
    const offsetPct = input.gridTieOffsetPct ?? 90
    pv.wp = pv.wp * (offsetPct / 100)
    gridTieReport = {
      offsetTargetPct: offsetPct,
      targetWp: pv.wp,
      kWp: pv.wp / 1000,
    }
  }

  // ---- Battery & charge controller branching by system type ----
  let battery: SizingResult['battery']
  let chargeController: SizingResult['chargeController']

  if (systemType === 'grid-tie') {
    // No battery, no separate charge controller. The inverter MPPT handles the array.
    battery = {
      wh: 0, ah: 0, chemistry: input.chemistry, dod: 0,
      autonomyDays: 0, required: false,
    }
    chargeController = { amps: 0, type: 'N/A', required: false, perUnitAmps: 0, count: 0 }
  } else {
    const autonomy = systemType === 'hybrid' && input.autonomyDays === 0
      ? 0.5
      : input.autonomyDays
    const b = sizeBattery(
      effectiveDailyWh,
      input.systemVoltage,
      input.chemistry,
      autonomy,
      inverterEff,
      tempDerate,
      input.dod,
    )
    battery = { ...b, required: true }
    const cc = sizeChargeController(pv.wp, input.systemVoltage)
    chargeController = { ...cc, required: true }
  }

  // ---- Inverter sizing ----
  let invContinuousW: number
  let invSurgeW: number
  let inverterTypeLabel: 'standard' | 'hybrid' | 'grid-tie'

  if (systemType === 'grid-tie') {
    // Grid-tie inverters are sized to the PV array, not to the load.
    // Common practice: ~85% of PV STC rating (clipping is normal).
    invContinuousW = Math.ceil(pv.wp * 0.85)
    invSurgeW = invContinuousW * 2
    inverterTypeLabel = 'grid-tie'
  } else {
    if (loadMode === 'bill') {
      invContinuousW = Math.ceil(pRunning * 1.25)
      invSurgeW = Math.max(pSurge, invContinuousW * SURGE_OVER_CONTINUOUS)
    } else {
      const inv = sizeInverter(input.loads)
      invContinuousW = inv.continuousW
      invSurgeW = inv.surgeW
    }
    inverterTypeLabel = systemType === 'hybrid' ? 'hybrid' : 'standard'
  }

  // ---- Savings (only meaningful when we have a tariff) ----
  let savings: SizingResult['savings']
  if (loadMode === 'bill' && input.bill) {
    const monthlyPhp = monthlyKwh * input.bill.tariffPhpPerKwh
    savings = {
      monthlyPhp,
      annualPhp: monthlyPhp * 12,
      tariffPhpPerKwh: input.bill.tariffPhpPerKwh,
    }
  }

  return {
    systemType,
    dailyWh,
    effectiveDailyWh,
    monthlyKwh,
    peakRunningW: pRunning,
    peakSurgeW: pSurge,
    battery,
    pv,
    chargeController,
    inverter: {
      continuousW: invContinuousW,
      surgeW: invSurgeW,
      type: inverterTypeLabel,
    },
    savings,
    gridTie: gridTieReport,
  }
}
