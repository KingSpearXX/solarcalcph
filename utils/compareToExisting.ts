// Compare a user's existing solar setup against the computed sizing requirements.
// Used in 'check' mode: same loads + region inputs, but instead of recommending
// hardware we test whether the user's gear meets the demand.

import type {
  ExistingSystem,
  CheckResult,
  CheckRow,
  CheckStatus,
  SizingResult,
  PlanInput,
} from './types'

const PASS_MARGIN_PCT = 10  // ≥10% headroom counts as pass
const TIGHT_MARGIN_PCT = 0  // 0–10% counts as tight
// Anything below 0 is fail.

function statusFromMargin(marginPct: number): CheckStatus {
  if (marginPct >= PASS_MARGIN_PCT) return 'pass'
  if (marginPct >= TIGHT_MARGIN_PCT) return 'tight'
  return 'fail'
}

function marginPct(have: number, needed: number): number {
  if (needed <= 0) return 100
  return ((have - needed) / needed) * 100
}

function makeRow(
  id: string,
  label: string,
  have: number,
  needed: number,
  unit: string,
  passMsg: string,
  failMsg: string,
): CheckRow {
  const m = marginPct(have, needed)
  const status = statusFromMargin(m)
  return {
    id,
    label,
    have: Math.round(have),
    needed: Math.round(needed),
    unit,
    marginPct: Math.round(m),
    status,
    message: status === 'fail' ? failMsg : passMsg,
  }
}

function worstStatus(rows: CheckRow[]): CheckStatus {
  if (rows.some(r => r.status === 'fail')) return 'fail'
  if (rows.some(r => r.status === 'tight')) return 'tight'
  return 'pass'
}

export function compareToExisting(
  input: PlanInput,
  sizing: SizingResult,
  existing: ExistingSystem,
): CheckResult {
  const rows: CheckRow[] = []
  const sysType = input.systemType

  // PV array
  const havePvWp = existing.panel.wp * existing.panel.count
  rows.push(makeRow(
    'pv',
    'PV array',
    havePvWp,
    sizing.pv.wp,
    'Wp',
    'Your panels can cover daily energy demand.',
    `Add ~${Math.max(1, Math.ceil((sizing.pv.wp - havePvWp) / Math.max(1, existing.panel.wp)))} more ${existing.panel.wp}W panel(s) or reduce loads.`,
  ))

  // Hybrid and grid-tie inverters typically have built-in MPPT — there is no
  // separate charge controller to size. We compare the inverter's max PV input
  // rating against the required PV array Wp instead.
  const hasBuiltInMppt =
    existing.inverter.type === 'hybrid' || existing.inverter.type === 'grid-tie'

  if (sysType !== 'grid-tie') {
    // Battery bank — compare nameplate Wh against the required Wh (which already
    // includes DoD, inverter efficiency, temperature derate, and autonomy).
    const haveBatteryWh =
      existing.battery.ah * existing.battery.voltage * existing.battery.count
    rows.push(makeRow(
      'battery',
      'Battery bank',
      haveBatteryWh,
      sizing.battery.wh,
      'Wh',
      'Battery capacity meets the autonomy target.',
      `Battery is undersized for ${sizing.battery.autonomyDays} day(s) of autonomy. Add capacity or shorten autonomy.`,
    ))
  }

  if (hasBuiltInMppt) {
    // Built-in MPPT check: the inverter must accept at least the required PV Wp.
    const haveMaxPvW = existing.inverter.maxPvInputW ?? 0
    rows.push(makeRow(
      'inverter-pv-input',
      'Inverter PV input (built-in MPPT)',
      haveMaxPvW,
      sizing.pv.wp,
      'Wp',
      'Your inverter can accept the required PV array.',
      `Inverter PV input is too small — your array would clip. Reduce panels or pick an inverter rated for ≥${Math.round(sizing.pv.wp)}Wp PV input.`,
    ))
  } else if (sysType !== 'grid-tie') {
    // Standalone charge controller (off-grid with a non-hybrid inverter).
    // The total array current can exceed any single buyable controller (~100A),
    // so the recommendation is expressed as N × M A in parallel.
    const cc = sizing.chargeController
    const arrangementText = cc.count > 1
      ? `${cc.count} × ${cc.perUnitAmps}A ${cc.type} in parallel (${cc.amps}A total)`
      : `${cc.perUnitAmps}A ${cc.type}`
    const ccRow = makeRow(
      'cc',
      cc.count > 1 ? `Charge controller (${cc.count} × ${cc.perUnitAmps}A parallel)` : 'Charge controller',
      existing.chargeController.amps,
      cc.amps,
      'A',
      'Charge controller can handle the array current.',
      `Controller is undersized — needs ${arrangementText}. ${cc.note ? 'Tip: step the battery bank up to a higher voltage to reduce current.' : ''}`,
    )
    rows.push(ccRow)
  }

  // Inverter — continuous + surge
  const invRow = makeRow(
    'inverter-cont',
    'Inverter (continuous)',
    existing.inverter.continuousW,
    sizing.inverter.continuousW,
    'W',
    'Inverter can run all loads simultaneously.',
    `Inverter is undersized — needs at least ${sizing.inverter.continuousW}W continuous.`,
  )
  // Topology mismatch: only flag when the existing inverter type is *less*
  // capable than what the system needs. A hybrid inverter is strictly a superset
  // of a standard one, so using a hybrid for an off-grid setup is fine.
  if (existing.inverter.type) {
    const have = existing.inverter.type
    const needed = sizing.inverter.type
    const incompatible =
      (needed === 'hybrid'   && have === 'standard') ||
      (needed === 'grid-tie' && have !== 'grid-tie') ||
      (needed === 'standard' && have === 'grid-tie')
    if (incompatible) {
      invRow.message = `${invRow.message} Note: your ${have} inverter is the wrong topology for a ${needed} setup — you'll need to swap it.`
      if (invRow.status === 'pass') invRow.status = 'tight'
    }
  }
  rows.push(invRow)

  rows.push(makeRow(
    'inverter-surge',
    'Inverter (surge)',
    existing.inverter.surgeW,
    sizing.inverter.surgeW,
    'W',
    'Inverter can absorb startup surges.',
    `Inverter surge rating is too low for motor / compressor startup spikes.`,
  ))

  return {
    rows,
    overall: worstStatus(rows),
  }
}
