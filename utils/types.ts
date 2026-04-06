// Shared domain types for the solar calculator engine.
// These are pure type definitions — no runtime code, no framework imports.

export type BatteryChemistry = 'LiFePO4' | 'AGM' | 'GEL' | 'FLA'

// What kind of solar setup are we sizing?
//  - off-grid:  no grid connection, battery is mandatory and provides full autonomy
//  - hybrid:    grid + battery + solar; battery acts as backup, default autonomy is shorter
//  - grid-tie:  no battery, PV feeds inverter that pushes back to the grid (net-metered)
export type SystemType = 'off-grid' | 'hybrid' | 'grid-tie'

export type LoadInputMode = 'appliances' | 'bill'

// What is the user trying to do with the calculator?
//  - plan:  "I want to build a system, what do I need to buy?" (default)
//  - check: "I already have hardware, is it sufficient for my loads?"
export type CalcMode = 'plan' | 'check'

// User's existing solar setup, used in check mode to compare against the
// computed system requirements. Each component is "what they actually own".
export interface ExistingSystem {
  panel: { wp: number; count: number }
  battery: { ah: number; voltage: number; chemistry: BatteryChemistry; count: number }
  chargeController: { amps: number; type: 'PWM' | 'MPPT' }
  inverter: {
    continuousW: number
    surgeW: number
    type?: 'standard' | 'hybrid' | 'grid-tie'
    // Built-in MPPT specs (only relevant for hybrid / grid-tie all-in-ones)
    maxPvInputW?: number
    maxPvInputA?: number
  }
}

export type CheckStatus = 'pass' | 'tight' | 'fail' | 'na'

export interface CheckRow {
  id: string
  label: string
  needed: number
  have: number
  unit: string
  status: CheckStatus
  marginPct: number   // (have - needed) / needed * 100, can be negative
  message: string
}

export interface CheckResult {
  rows: CheckRow[]
  overall: CheckStatus
}

export interface LoadItem {
  id: string
  name: string
  watts: number
  surgeFactor: number
  hoursPerDay: number
  qty: number
}

// Bill-based load input. The user supplies their monthly kWh consumption
// (or bill amount + tariff) and we synthesise a single daily energy figure.
export interface BillInput {
  monthlyKwh: number          // computed or directly entered
  tariffPhpPerKwh: number     // for cost reporting and bill→kWh conversion
  monthlyBillPhp?: number     // optional, used if user only knows the peso amount
  estimatedPeakLoadW?: number // optional override; otherwise heuristically derived
}

export interface PlanInput {
  systemType: SystemType
  loadMode: LoadInputMode
  calcMode?: CalcMode          // 'plan' (default) or 'check'
  existing?: ExistingSystem    // required when calcMode === 'check'
  loads: LoadItem[]            // used when loadMode === 'appliances'
  bill?: BillInput             // used when loadMode === 'bill'
  systemVoltage: 12 | 24 | 48
  chemistry: BatteryChemistry
  psh: number              // peak sun hours, kWh/m²/day
  autonomyDays: number     // days of battery backup with no sun (ignored for grid-tie)
  // Advanced — all optional, sane defaults applied in the engine
  systemLossFactor?: number  // multiplier on daily Wh (default 1.2 in Basic)
  dod?: number               // depth of discharge override (0..1)
  inverterEff?: number       // 0..1
  tempDerate?: number        // 0..1
  systemEff?: number         // 0..1, applied to PV sizing (wiring/MPPT/soiling)
  wireRunMeters?: {
    pvToCc?: number
    ccToBattery?: number
    batteryToInverter?: number
    pvToInverter?: number    // grid-tie / hybrid string inverter
    inverterToAcPanel?: number
  }
  // Grid-tie specific: percent of consumption to offset (default 90).
  // Sized for ~80–90% in the Philippines because exported energy
  // is bought back at the (lower) generation rate, not full retail.
  gridTieOffsetPct?: number
  // Wiring topology — if both a panel and a controller are supplied, the
  // engine computes the recommended series/parallel arrangements.
  topology?: {
    panel?: {
      wp: number
      voc: number
      vmp: number
      isc: number
      imp: number
      tempCoeffVocPctPerC?: number
    }
    panelCount?: number
    controller?: {
      maxPvVoc: number
      maxPvIsc: number
      mpptVoltMin: number
      mpptVoltMax: number
    }
    ambientTempLowC?: number
  }
}

export interface SizingResult {
  systemType: SystemType
  dailyWh: number
  effectiveDailyWh: number      // after loss factor
  monthlyKwh: number            // for bill comparison
  peakRunningW: number          // sum of running watts (not surges)
  peakSurgeW: number            // sum of running × surgeFactor
  battery: {
    wh: number
    ah: number
    chemistry: BatteryChemistry
    dod: number
    autonomyDays: number
    required: boolean           // false for grid-tie
  }
  pv: {
    wp: number
    psh: number
  }
  chargeController: {
    amps: number                // total array charge current
    type: 'PWM' | 'MPPT' | 'N/A'
    required: boolean           // false for grid-tie (built into inverter)
    perUnitAmps: number         // typical per-controller rating
    count: number               // number of controllers in parallel
    note?: string               // hint when oversized for a single unit
  }
  inverter: {
    continuousW: number
    surgeW: number
    type: 'standard' | 'hybrid' | 'grid-tie'
  }
  // Estimated savings vs grid (only meaningful when bill data is available)
  savings?: {
    monthlyPhp: number
    annualPhp: number
    tariffPhpPerKwh: number
  }
  // Grid-tie reporting (only present for systemType === 'grid-tie')
  gridTie?: {
    offsetTargetPct: number
    targetWp: number          // PV Wp after offset scaling
    kWp: number
  }
}

export type WireSegmentId =
  | 'pv-cc'
  | 'cc-battery'
  | 'battery-inverter'
  | 'pv-inverter'
  | 'inverter-acpanel'

export interface WireSegment {
  id: WireSegmentId
  label: string
  current: number
  voltage: number
  lengthMeters: number
  recommended: {
    awg: string
    mm2: number
    ampacity: number
    voltageDropPct: number
  } | null
}

export interface SafetyRecommendation {
  id: string
  label: string
  rating: number | null
  unit: string
  rationale: string
}

export interface PlanResult {
  input: PlanInput
  sizing: SizingResult
  wires: WireSegment[]
  safety: SafetyRecommendation[]
  check?: CheckResult       // only present when calcMode === 'check'
  topology?: import('./topology').TopologyResult
  generatedAt: string
}
