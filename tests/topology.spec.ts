import { describe, it, expect } from 'vitest'
import {
  computeTopology,
  vocColdMultiplier,
  type TopologyPanel,
  type TopologyController,
} from '../utils/topology'

const jinko550: TopologyPanel = {
  wp: 550,
  voc: 49.85,
  vmp: 41.84,
  isc: 13.95,
  imp: 13.15,
  tempCoeffVocPctPerC: -0.28,
}

const tiny100: TopologyPanel = {
  wp: 100,
  voc: 22.5,
  vmp: 18.0,
  isc: 5.85,
  imp: 5.56,
  tempCoeffVocPctPerC: -0.30,
}

const epever4215: TopologyController = {
  maxPvVoc: 150,
  maxPvIsc: 50,
  mpptVoltMin: 14,
  mpptVoltMax: 138,
}

const deyeHybrid5kw: TopologyController = {
  maxPvVoc: 500,
  maxPvIsc: 25,
  mpptVoltMin: 125,
  mpptVoltMax: 425,
}

describe('vocColdMultiplier', () => {
  it('returns 1.0 at STC (25°C)', () => {
    expect(vocColdMultiplier(-0.30, 25)).toBeCloseTo(1.0, 4)
  })

  it('inflates Voc when ambient is below STC', () => {
    // 25 → 5°C delta of 20, coeff -0.30%/°C → 6% rise
    expect(vocColdMultiplier(-0.30, 5)).toBeCloseTo(1.06, 3)
  })

  it('inflates more for steeper temperature coefficients', () => {
    const gentle = vocColdMultiplier(-0.25, 0)
    const steep  = vocColdMultiplier(-0.40, 0)
    expect(steep).toBeGreaterThan(gentle)
  })
})

describe('computeTopology — basic enumeration', () => {
  it('returns one arrangement for a single panel', () => {
    const r = computeTopology({ panel: jinko550, panelCount: 1, controller: deyeHybrid5kw })
    expect(r.arrangements).toHaveLength(1)
    expect(r.arrangements[0].layout).toBe('1S1P')
  })

  it('returns every factorisation of n', () => {
    // 6 panels → 1S6P, 2S3P, 3S2P, 6S1P
    const r = computeTopology({ panel: jinko550, panelCount: 6, controller: deyeHybrid5kw })
    const layouts = r.arrangements.map(a => a.layout).sort()
    expect(layouts).toEqual(['1S6P', '2S3P', '3S2P', '6S1P'].sort())
  })

  it('best arrangement is an ok fit when one exists', () => {
    const r = computeTopology({ panel: jinko550, panelCount: 6, controller: deyeHybrid5kw })
    expect(r.best).not.toBeNull()
    expect(r.best!.fit).toBe('ok')
  })
})

describe('computeTopology — controller limits', () => {
  it('rejects strings whose cold Voc exceeds the controller maximum', () => {
    // 4S Jinko: Voc 199V at STC, ~210V cold → exceeds Deye 500V no, EPEver 150V YES
    const r = computeTopology({ panel: jinko550, panelCount: 4, controller: epever4215 })
    const fourS = r.arrangements.find(a => a.layout === '4S1P')!
    expect(fourS.fit).toBe('fail')
    expect(fourS.reasons.some(x => /cold-weather voc/i.test(x))).toBe(true)
  })

  it('rejects arrangements that exceed the controller current limit', () => {
    // 1S6P Jinko: Isc = 6 × 13.95 = 83.7A → exceeds EPEver 50A
    const r = computeTopology({ panel: jinko550, panelCount: 6, controller: epever4215 })
    const oneSsixP = r.arrangements.find(a => a.layout === '1S6P')!
    expect(oneSsixP.fit).toBe('fail')
    expect(oneSsixP.reasons.some(x => /isc/i.test(x))).toBe(true)
  })

  it('rejects strings whose Vmp falls below the MPPT minimum', () => {
    // 1× tiny 100W panel into a Deye hybrid (MPPT min 125V) → Vmp 18V, fails MPPT
    const r = computeTopology({ panel: tiny100, panelCount: 1, controller: deyeHybrid5kw })
    expect(r.arrangements[0].fit).toBe('fail')
    expect(r.arrangements[0].reasons.some(x => /mppt minimum/i.test(x))).toBe(true)
  })

  it('rejects strings whose Vmp exceeds the MPPT maximum', () => {
    // 12S Jinko: Vmp = 12 × 41.84 = 502V > Deye 425V max
    const r = computeTopology({ panel: jinko550, panelCount: 12, controller: deyeHybrid5kw })
    const twelveS = r.arrangements.find(a => a.layout === '12S1P')!
    expect(twelveS.fit).toBe('fail')
    expect(twelveS.reasons.some(x => /mppt maximum/i.test(x))).toBe(true)
  })
})

describe('computeTopology — best ranking', () => {
  it('prefers more-series arrangements over more-parallel ones when both fit', () => {
    // Synthetic controller wide enough that both 4S1P and 2S2P validate.
    const generous: TopologyController = {
      maxPvVoc: 500,
      maxPvIsc: 40,
      mpptVoltMin: 60,
      mpptVoltMax: 425,
    }
    const r = computeTopology({ panel: jinko550, panelCount: 4, controller: generous })
    const fourS = r.arrangements.find(a => a.layout === '4S1P')!
    const twoS  = r.arrangements.find(a => a.layout === '2S2P')!
    expect(fourS.fit).toBe('ok')
    expect(twoS.fit).toBe('ok')
    expect(r.best!.layout).toBe('4S1P')
  })

  it('falls back to a warn arrangement when nothing is comfortably ok', () => {
    // Voc cold for 4S Jinko at 15°C ambient ≈ 4 × 49.85 × 1.028 = 205V.
    // Set controller to 210V max → 95% of 210 = 199.5; 205 > 199.5 → warn.
    const tight: TopologyController = {
      maxPvVoc: 210,
      maxPvIsc: 50,
      mpptVoltMin: 60,
      mpptVoltMax: 250,
    }
    const r = computeTopology({ panel: jinko550, panelCount: 4, controller: tight })
    const fourS = r.arrangements.find(a => a.layout === '4S1P')!
    expect(fourS.fit).toBe('warn')
  })
})

describe('computeTopology — notes', () => {
  it('annotates all-series with the wire-efficiency note', () => {
    const r = computeTopology({ panel: jinko550, panelCount: 3, controller: deyeHybrid5kw })
    const allSeries = r.arrangements.find(a => a.panelsPerString === 3)!
    expect(allSeries.notes.some(n => /wire efficiency/i.test(n))).toBe(true)
  })

  it('annotates all-parallel with combiner-box guidance', () => {
    const r = computeTopology({ panel: jinko550, panelCount: 3, controller: deyeHybrid5kw })
    const allParallel = r.arrangements.find(a => a.strings === 3)!
    expect(allParallel.notes.some(n => /combiner/i.test(n))).toBe(true)
  })
})
