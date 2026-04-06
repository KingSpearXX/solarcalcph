// Pinia store for the user's current plan. Persists to localStorage so that
// reloading or installing the PWA doesn't lose work. No backend involved.

import { defineStore } from 'pinia'
import { computePlan } from '~/utils/computePlan'
import type {
  LoadItem, PlanInput, PlanResult, BatteryChemistry, SystemType, LoadInputMode,
  CalcMode, ExistingSystem,
} from '~/utils/types'

interface PlanState {
  calcMode: CalcMode
  systemType: SystemType
  loadMode: LoadInputMode
  loads: LoadItem[]
  // Existing setup (used when calcMode === 'check')
  existPanelWp: number
  existPanelCount: number
  existBatteryAh: number
  existBatteryV: 12 | 24 | 48
  existBatteryChemistry: BatteryChemistry
  existBatteryCount: number
  existCcAmps: number
  existCcType: 'PWM' | 'MPPT'
  existInverterContW: number
  existInverterSurgeW: number
  existInverterType: 'standard' | 'hybrid' | 'grid-tie'
  existInverterMaxPvW: number
  existInverterMaxPvA: number
  // Bill mode
  billMonthlyKwh: number
  billMonthlyPhp: number
  billTariffPhpPerKwh: number
  billProviderId: string
  billEstimatedPeakLoadW: number | null
  billEntryMode: 'kwh' | 'php'

  systemVoltage: 12 | 24 | 48
  chemistry: BatteryChemistry
  regionId: string
  psh: number
  autonomyDays: number
  // Advanced
  advancedOpen: boolean
  systemLossFactor: number
  inverterEff: number
  tempDerate: number
  systemEff: number
  dod: number | null // null = use chemistry default
  wirePvToCc: number
  wireCcToBattery: number
  wireBatteryToInverter: number
  wirePvToInverter: number
  wireInverterToAcPanel: number

  // Grid-tie config
  gridTieOffsetPct: number
  gridTiePanelId: string | null
  gridTieInverterId: string | null
}

const STORAGE_KEY = 'solarcalc.plan.v7'

function loadInitial(): PlanState {
  const fallback: PlanState = {
    calcMode: 'check',
    systemType: 'off-grid',
    loadMode: 'appliances',
    loads: [],
    existPanelWp: 200,
    existPanelCount: 4,
    existBatteryAh: 100,
    existBatteryV: 12,
    existBatteryChemistry: 'LiFePO4',
    existBatteryCount: 2,
    existCcAmps: 40,
    existCcType: 'MPPT',
    existInverterContW: 1000,
    existInverterSurgeW: 2000,
    existInverterType: 'standard',
    existInverterMaxPvW: 1500,
    existInverterMaxPvA: 18,
    billMonthlyKwh: 200,
    billMonthlyPhp: 2400,
    billTariffPhpPerKwh: 12,
    billProviderId: 'meralco',
    billEstimatedPeakLoadW: null,
    billEntryMode: 'kwh',

    systemVoltage: 12,
    chemistry: 'LiFePO4',
    regionId: 'ncr',
    psh: 4.7,
    autonomyDays: 1,
    advancedOpen: false,
    systemLossFactor: 1.2,
    inverterEff: 0.9,
    tempDerate: 0.95,
    systemEff: 0.75,
    dod: null,
    wirePvToCc: 5,
    wireCcToBattery: 2,
    wireBatteryToInverter: 2,
    wirePvToInverter: 8,
    wireInverterToAcPanel: 3,

    gridTieOffsetPct: 90,
    gridTiePanelId: null,
    gridTieInverterId: null,
  }
  if (typeof window === 'undefined') return fallback
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return fallback
    return { ...fallback, ...JSON.parse(raw) }
  } catch {
    return fallback
  }
}

export const usePlanStore = defineStore('plan', {
  state: (): PlanState => loadInitial(),

  getters: {
    existingSystem(state): ExistingSystem {
      return {
        panel: { wp: state.existPanelWp, count: state.existPanelCount },
        battery: {
          ah: state.existBatteryAh,
          voltage: state.existBatteryV,
          chemistry: state.existBatteryChemistry,
          count: state.existBatteryCount,
        },
        chargeController: { amps: state.existCcAmps, type: state.existCcType },
        inverter: {
          continuousW: state.existInverterContW,
          surgeW: state.existInverterSurgeW,
          type: state.existInverterType,
          maxPvInputW: state.existInverterMaxPvW,
          maxPvInputA: state.existInverterMaxPvA,
        },
      }
    },
    asPlanInput(state): PlanInput {
      return {
        calcMode: state.calcMode,
        existing: state.calcMode === 'check' ? this.existingSystem : undefined,
        systemType: state.systemType,
        loadMode: state.loadMode,
        loads: state.loads,
        bill: state.loadMode === 'bill'
          ? {
              monthlyKwh: state.billMonthlyKwh,
              tariffPhpPerKwh: state.billTariffPhpPerKwh,
              monthlyBillPhp: state.billMonthlyPhp,
              estimatedPeakLoadW: state.billEstimatedPeakLoadW ?? undefined,
            }
          : undefined,
        systemVoltage: state.systemVoltage,
        chemistry: state.chemistry,
        psh: state.psh,
        autonomyDays: state.autonomyDays,
        systemLossFactor: state.systemLossFactor,
        inverterEff: state.inverterEff,
        tempDerate: state.tempDerate,
        systemEff: state.systemEff,
        dod: state.dod ?? undefined,
        wireRunMeters: {
          pvToCc: state.wirePvToCc,
          ccToBattery: state.wireCcToBattery,
          batteryToInverter: state.wireBatteryToInverter,
          pvToInverter: state.wirePvToInverter,
          inverterToAcPanel: state.wireInverterToAcPanel,
        },
        gridTieOffsetPct: state.gridTieOffsetPct,
      }
    },
    result(): PlanResult {
      return computePlan(this.asPlanInput)
    },
    hasInput(state): boolean {
      if (state.loadMode === 'bill') return state.billMonthlyKwh > 0
      return state.loads.length > 0
    },
    totalDailyWh(): number {
      return this.result.sizing.dailyWh
    },
  },

  actions: {
    setCalcMode(m: CalcMode) {
      this.calcMode = m
      this.persist()
    },
    setSystemType(t: SystemType) {
      this.systemType = t
      // Sensible default autonomy per system type when switching
      if (t === 'grid-tie') this.autonomyDays = 0
      else if (t === 'hybrid' && this.autonomyDays === 0) this.autonomyDays = 0.5
      else if (t === 'off-grid' && this.autonomyDays < 1) this.autonomyDays = 1
      this.persist()
    },
    setLoadMode(m: LoadInputMode) {
      this.loadMode = m
      this.persist()
    },
    addLoad(item: Omit<LoadItem, 'qty' | 'hoursPerDay'> & Partial<Pick<LoadItem, 'qty' | 'hoursPerDay'>>) {
      const existing = this.loads.find(l => l.id === item.id)
      if (existing) {
        existing.qty += 1
      } else {
        this.loads.push({
          qty: 1,
          hoursPerDay: 4,
          ...item,
        } as LoadItem)
      }
      this.persist()
    },
    removeLoad(id: string) {
      this.loads = this.loads.filter(l => l.id !== id)
      this.persist()
    },
    updateLoad(id: string, patch: Partial<LoadItem>) {
      const item = this.loads.find(l => l.id === id)
      if (!item) return
      Object.assign(item, patch)
      this.persist()
    },
    clearLoads() {
      this.loads = []
      this.persist()
    },
    setBillKwh(kwh: number) {
      this.billMonthlyKwh = Math.max(0, kwh)
      this.billMonthlyPhp = Math.round(this.billMonthlyKwh * this.billTariffPhpPerKwh)
      this.persist()
    },
    setBillPhp(php: number) {
      this.billMonthlyPhp = Math.max(0, php)
      if (this.billTariffPhpPerKwh > 0) {
        this.billMonthlyKwh = Math.round((this.billMonthlyPhp / this.billTariffPhpPerKwh) * 10) / 10
      }
      this.persist()
    },
    setBillTariff(php: number) {
      this.billTariffPhpPerKwh = Math.max(0.01, php)
      // Re-derive whichever side wasn't last edited
      if (this.billEntryMode === 'php') {
        this.billMonthlyKwh = Math.round((this.billMonthlyPhp / this.billTariffPhpPerKwh) * 10) / 10
      } else {
        this.billMonthlyPhp = Math.round(this.billMonthlyKwh * this.billTariffPhpPerKwh)
      }
      this.persist()
    },
    setRegion(id: string, psh: number) {
      this.regionId = id
      this.psh = psh
      this.persist()
    },
    setSystemVoltage(v: 12 | 24 | 48) {
      this.systemVoltage = v
      this.persist()
    },
    setChemistry(c: BatteryChemistry) {
      this.chemistry = c
      this.persist()
    },
    persist() {
      if (typeof window === 'undefined') return
      const { ...snapshot } = this.$state
      try {
        window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot))
      } catch {
        /* localStorage may be unavailable in private mode */
      }
    },
  },
})
