// Wire gauge selection: pick smallest wire whose ampacity ≥ current AND
// whose voltage drop is within the target percentage at the given run length.

import wireTable from '~/content/wire-table.json'
import type { SizingResult, WireSegment, PlanInput } from './types'
import type { TopologyArrangement } from './topology'

interface WireRow {
  awg: string
  mm2: number
  ampacity: number
  ohmsPerMeter: number
}

const TABLE = wireTable as WireRow[]
const DEFAULT_VDROP_PCT = 3 // %
const DEFAULT_RUN_M = 5     // meters one-way if user didn't specify

export function selectWire(
  current: number,
  voltage: number,
  lengthMeters: number,
  maxDropPct = DEFAULT_VDROP_PCT,
): WireSegment['recommended'] {
  for (const row of TABLE) {
    if (row.ampacity < current * 1.25) continue // 125% NEC continuous
    // Round-trip resistance
    const drop = 2 * lengthMeters * row.ohmsPerMeter * current
    const dropPct = (drop / voltage) * 100
    if (dropPct <= maxDropPct) {
      return {
        awg: row.awg,
        mm2: row.mm2,
        ampacity: row.ampacity,
        voltageDropPct: Math.round(dropPct * 100) / 100,
      }
    }
  }
  return null
}

export function computeWireSegments(
  input: PlanInput,
  sizing: SizingResult,
  topology?: TopologyArrangement | null,
): WireSegment[] {
  const v = input.systemVoltage
  const runs = input.wireRunMeters ?? {}
  const systemType = input.systemType ?? 'off-grid'

  // When the user has specified a real topology, use the actual string voltage
  // and array Isc — these are usually much higher voltage / lower current than
  // the system-voltage estimate, which makes the recommended wire much smaller.
  const stringVoltage = topology ? topology.vmpString : null
  const stringIsc = topology ? topology.iscArray : null

  let segments: WireSegment[]

  if (systemType === 'grid-tie') {
    // Grid-tie: PV string runs straight to a string inverter, then to AC panel.
    // Prefer the actual topology voltage if known, otherwise fall back to a
    // conservative 150V default.
    const dcVoltage = stringVoltage ?? 150
    const dcCurrent = stringIsc
      ? Math.ceil(stringIsc * 1.25)
      : Math.ceil((sizing.pv.wp / dcVoltage) * 1.25)
    const acCurrent = Math.ceil(sizing.inverter.continuousW / 230)
    segments = [
      {
        id: 'pv-inverter',
        label: 'PV array → Grid-tie Inverter',
        current: dcCurrent,
        voltage: dcVoltage,
        lengthMeters: runs.pvToInverter ?? runs.pvToCc ?? DEFAULT_RUN_M,
        recommended: null,
      },
      {
        id: 'inverter-acpanel',
        label: 'Inverter → AC Service Panel',
        current: acCurrent,
        voltage: 230,
        lengthMeters: runs.inverterToAcPanel ?? 3,
        recommended: null,
      },
    ]
  } else {
    // Off-grid and hybrid share the same DC topology.
    // PV→CC segment uses string voltage when topology is known.
    const pvCcVoltage = stringVoltage ?? v
    const pvCcCurrent = stringIsc
      ? Math.ceil(stringIsc * 1.25)
      : sizing.chargeController.amps

    segments = [
      {
        id: 'pv-cc',
        label: 'PV array → Charge Controller',
        current: pvCcCurrent,
        voltage: pvCcVoltage,
        lengthMeters: runs.pvToCc ?? DEFAULT_RUN_M,
        recommended: null,
      },
      {
        id: 'cc-battery',
        label: 'Charge Controller → Battery',
        current: sizing.chargeController.amps,
        voltage: v,
        lengthMeters: runs.ccToBattery ?? 2,
        recommended: null,
      },
      {
        id: 'battery-inverter',
        label: 'Battery → Inverter',
        current: Math.ceil(sizing.inverter.continuousW / v),
        voltage: v,
        lengthMeters: runs.batteryToInverter ?? 2,
        recommended: null,
      },
    ]
    if (systemType === 'hybrid') {
      // Hybrid systems also have an AC tie to the grid through the inverter.
      const acCurrent = Math.ceil(sizing.inverter.continuousW / 230)
      segments.push({
        id: 'inverter-acpanel',
        label: 'Hybrid Inverter → AC Panel / Grid',
        current: acCurrent,
        voltage: 230,
        lengthMeters: runs.inverterToAcPanel ?? 3,
        recommended: null,
      })
    }
  }

  for (const seg of segments) {
    seg.recommended = selectWire(seg.current, seg.voltage, seg.lengthMeters)
  }
  return segments
}
