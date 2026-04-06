// Topology engine — given a panel and a charge controller (or hybrid/grid-tie
// inverter with built-in MPPT), enumerate every series/parallel arrangement of
// the panels that respects the controller's voltage and current limits, taking
// cold-weather Voc compensation into account.

export interface TopologyPanel {
  wp: number
  voc: number               // open-circuit voltage at STC (25°C)
  vmp: number               // max-power voltage at STC
  isc: number               // short-circuit current at STC
  imp: number               // max-power current at STC
  tempCoeffVocPctPerC?: number  // negative number, e.g. -0.30 (% per °C above 25°C)
}

export interface TopologyController {
  /** Max open-circuit voltage the controller / inverter MPPT can survive (V_DC). */
  maxPvVoc: number
  /** Max short-circuit current per MPPT input (A). */
  maxPvIsc: number
  /** Lower bound of the MPPT operating range (V_DC). Strings under this won't track. */
  mpptVoltMin: number
  /** Upper bound of the MPPT operating range (V_DC). */
  mpptVoltMax: number
}

export interface TopologyInput {
  panel: TopologyPanel
  panelCount: number
  controller: TopologyController
  /** Coldest morning ambient temperature in °C (defaults to 15 for PH lowlands). */
  ambientTempLowC?: number
}

export type TopologyFit = 'ok' | 'warn' | 'fail'

export interface TopologyArrangement {
  layout: string                // e.g. "4S1P", "2S2P"
  panelsPerString: number
  strings: number
  totalPanels: number
  vmpString: number             // string Vmp at STC
  vocString: number             // string Voc at STC
  vocStringCold: number         // string Voc compensated for cold-temperature
  iscArray: number              // total Isc seen at the controller (parallel sums)
  fit: TopologyFit
  reasons: string[]             // human-readable diagnostics
  notes: string[]               // helpful trade-off notes
}

export interface TopologyResult {
  ambientTempLowC: number
  vocColdMultiplier: number
  best: TopologyArrangement | null
  arrangements: TopologyArrangement[]
}

const DEFAULT_TEMP_LOW_C = 15      // PH lowlands typical low
const DEFAULT_TEMP_COEFF = -0.30   // %/°C, generic crystalline silicon

/** Cold-weather Voc multiplier. Voc rises as temperature falls below STC (25°C). */
export function vocColdMultiplier(
  tempCoeffPctPerC: number,
  ambientTempLowC: number,
): number {
  // tempCoeff is negative; deltaT > 0 when ambient < 25°C → multiplier > 1
  const deltaT = 25 - ambientTempLowC
  return 1 + (-tempCoeffPctPerC / 100) * deltaT
}

/** Find every integer factorisation a × b = n (panelsPerString × strings). */
function factorisations(n: number): { a: number; b: number }[] {
  const out: { a: number; b: number }[] = []
  for (let a = 1; a <= n; a++) {
    if (n % a === 0) out.push({ a, b: n / a })
  }
  return out
}

export function computeTopology(input: TopologyInput): TopologyResult {
  const ambientTempLowC = input.ambientTempLowC ?? DEFAULT_TEMP_LOW_C
  const tempCoeff = input.panel.tempCoeffVocPctPerC ?? DEFAULT_TEMP_COEFF
  const coldMultiplier = vocColdMultiplier(tempCoeff, ambientTempLowC)

  const arrangements: TopologyArrangement[] = []

  if (input.panelCount < 1) {
    return { ambientTempLowC, vocColdMultiplier: coldMultiplier, best: null, arrangements }
  }

  // Each integer factorisation: panelsPerString (S) × strings (P) = panelCount
  for (const { a: s, b: p } of factorisations(input.panelCount)) {
    const vmpString = s * input.panel.vmp
    const vocString = s * input.panel.voc
    const vocStringCold = vocString * coldMultiplier
    const iscArray = p * input.panel.isc

    const reasons: string[] = []
    const notes: string[] = []
    let fit: TopologyFit = 'ok'

    // Hard fail: cold Voc above controller maximum.
    if (vocStringCold > input.controller.maxPvVoc) {
      fit = 'fail'
      reasons.push(
        `Cold-weather Voc ${vocStringCold.toFixed(0)}V exceeds controller's ${input.controller.maxPvVoc}V max — controller would be damaged.`,
      )
    }

    // Hard fail: total Isc above controller maximum.
    if (iscArray > input.controller.maxPvIsc) {
      fit = 'fail'
      reasons.push(
        `Total array Isc ${iscArray.toFixed(1)}A exceeds controller's ${input.controller.maxPvIsc}A max input current.`,
      )
    }

    // Hard fail: MPPT can't track at this string voltage.
    if (vmpString < input.controller.mpptVoltMin) {
      fit = 'fail'
      reasons.push(
        `String Vmp ${vmpString.toFixed(0)}V is below the controller's MPPT minimum ${input.controller.mpptVoltMin}V — MPPT won't engage and the array will only deliver a fraction of its rated power.`,
      )
    }
    if (vmpString > input.controller.mpptVoltMax) {
      fit = 'fail'
      reasons.push(
        `String Vmp ${vmpString.toFixed(0)}V exceeds the controller's MPPT maximum ${input.controller.mpptVoltMax}V — efficiency will collapse outside the tracking range.`,
      )
    }

    // Warning: cold Voc within 5% of the limit (a margin engineers like to keep).
    if (fit === 'ok' && vocStringCold > input.controller.maxPvVoc * 0.95) {
      fit = 'warn'
      reasons.push(
        `Cold-weather Voc ${vocStringCold.toFixed(0)}V is within 5% of the ${input.controller.maxPvVoc}V max — leaves no headroom for unusually cold mornings.`,
      )
    }

    // Helpful informational notes
    if (s === input.panelCount && p === 1) {
      notes.push('All panels in series — best wire efficiency, lowest current.')
    }
    if (s === 1 && p === input.panelCount) {
      notes.push('All panels in parallel — best shade tolerance, highest current.')
      notes.push(`Each parallel string needs its own ${Math.ceil(input.panel.isc * 1.56)}A fuse in a combiner box.`)
    }
    if (s > 1 && p > 1) {
      notes.push('Series-parallel — balanced trade-off between wire efficiency and shade tolerance.')
    }
    if (p > 1) {
      notes.push(`${p} parallel strings — combiner box recommended.`)
    }

    arrangements.push({
      layout: `${s}S${p}P`,
      panelsPerString: s,
      strings: p,
      totalPanels: input.panelCount,
      vmpString: Math.round(vmpString * 10) / 10,
      vocString: Math.round(vocString * 10) / 10,
      vocStringCold: Math.round(vocStringCold * 10) / 10,
      iscArray: Math.round(iscArray * 100) / 100,
      fit,
      reasons,
      notes,
    })
  }

  // Rank: prefer higher series count (better wire efficiency) among 'ok' fits.
  // Then 'warn', then 'fail' (for diagnostics, never recommended).
  const rank = (a: TopologyArrangement) =>
    (a.fit === 'ok' ? 0 : a.fit === 'warn' ? 1 : 2) * 1000
    - a.panelsPerString // higher series first within a fit class

  arrangements.sort((x, y) => rank(x) - rank(y))

  const best = arrangements.find(a => a.fit === 'ok')
    ?? arrangements.find(a => a.fit === 'warn')
    ?? null

  return {
    ambientTempLowC,
    vocColdMultiplier: coldMultiplier,
    best,
    arrangements,
  }
}
