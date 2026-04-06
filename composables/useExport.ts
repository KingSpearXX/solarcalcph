// Client-side export of a PlanResult to CSV / TXT / SVG.
// Triggered by the Results page download buttons.

import type { PlanResult } from '~/utils/types'

function csvEscape(v: string | number): string {
  const s = String(v)
  if (/[",\n]/.test(s)) return `"${s.replace(/"/g, '""')}"`
  return s
}

export function planToCsv(plan: PlanResult): string {
  const rows: (string | number)[][] = [
    ['section', 'key', 'value', 'unit'],
    ['meta', 'generatedAt', plan.generatedAt, ''],
    ['meta', 'systemVoltage', plan.input.systemVoltage, 'V'],
    ['meta', 'chemistry', plan.input.chemistry, ''],
    ['meta', 'psh', plan.input.psh, 'kWh/m²/day'],
    ['meta', 'autonomyDays', plan.input.autonomyDays, 'days'],
  ]
  for (const l of plan.input.loads) {
    rows.push(['load', l.name, l.watts * l.qty * l.hoursPerDay, 'Wh/day'])
  }
  rows.push(['sizing', 'dailyWh', Math.round(plan.sizing.dailyWh), 'Wh'])
  rows.push(['sizing', 'effectiveDailyWh', Math.round(plan.sizing.effectiveDailyWh), 'Wh'])
  rows.push(['sizing', 'pvWp', Math.round(plan.sizing.pv.wp), 'Wp'])
  rows.push(['sizing', 'batteryWh', Math.round(plan.sizing.battery.wh), 'Wh'])
  rows.push(['sizing', 'batteryAh', Math.round(plan.sizing.battery.ah), 'Ah'])
  rows.push(['sizing', 'chargeControllerA', plan.sizing.chargeController.amps, 'A'])
  rows.push(['sizing', 'chargeControllerType', plan.sizing.chargeController.type, ''])
  rows.push(['sizing', 'inverterContinuousW', plan.sizing.inverter.continuousW, 'W'])
  rows.push(['sizing', 'inverterSurgeW', plan.sizing.inverter.surgeW, 'W'])
  for (const w of plan.wires) {
    if (w.recommended) {
      rows.push(['wire', w.label, `AWG ${w.recommended.awg} (${w.recommended.mm2}mm²) @ ${w.recommended.voltageDropPct}% drop`, ''])
    } else {
      rows.push(['wire', w.label, 'NO MATCH — increase voltage or shorten run', ''])
    }
  }
  for (const s of plan.safety) {
    const val = s.rating !== null ? `${s.rating} ${s.unit}` : 'recommended'
    rows.push(['safety', s.label, val, ''])
  }
  return rows.map(r => r.map(csvEscape).join(',')).join('\n')
}

export function planToTxt(plan: PlanResult): string {
  const lines: string[] = []
  const hr = '─'.repeat(48)
  lines.push('SOLAR CALCULATOR PH — System Plan')
  lines.push(`Generated: ${plan.generatedAt}`)
  lines.push(hr)
  lines.push('SYSTEM SETUP')
  lines.push(`  Voltage:      ${plan.input.systemVoltage} V`)
  lines.push(`  Chemistry:    ${plan.input.chemistry}`)
  lines.push(`  PSH:          ${plan.input.psh} kWh/m²/day`)
  lines.push(`  Autonomy:     ${plan.input.autonomyDays} day(s)`)
  lines.push(hr)
  lines.push('LOADS')
  for (const l of plan.input.loads) {
    const wh = l.watts * l.qty * l.hoursPerDay
    lines.push(`  ${l.qty}× ${l.name}  —  ${l.watts}W × ${l.hoursPerDay}h  =  ${wh} Wh/day`)
  }
  lines.push(`  Total daily energy: ${Math.round(plan.sizing.dailyWh)} Wh/day`)
  lines.push(`  After system losses: ${Math.round(plan.sizing.effectiveDailyWh)} Wh/day`)
  lines.push(hr)
  lines.push('SIZING')
  lines.push(`  PV array:           ${Math.round(plan.sizing.pv.wp)} Wp`)
  lines.push(`  Battery bank:       ${Math.round(plan.sizing.battery.wh)} Wh  (${Math.round(plan.sizing.battery.ah)} Ah @ ${plan.input.systemVoltage}V)`)
  lines.push(`  Charge controller:  ${plan.sizing.chargeController.amps} A ${plan.sizing.chargeController.type}`)
  lines.push(`  Inverter:           ${plan.sizing.inverter.continuousW} W continuous (${plan.sizing.inverter.surgeW} W surge)`)
  lines.push(hr)
  lines.push('WIRING')
  for (const w of plan.wires) {
    if (w.recommended) {
      lines.push(`  ${w.label}:`)
      lines.push(`    AWG ${w.recommended.awg} / ${w.recommended.mm2} mm²  —  ${w.current}A  —  ${w.recommended.voltageDropPct}% drop @ ${w.lengthMeters}m`)
    } else {
      lines.push(`  ${w.label}: NO MATCH — increase system voltage or shorten run`)
    }
  }
  lines.push(hr)
  lines.push('SAFETY DEVICES')
  for (const s of plan.safety) {
    if (s.rating !== null) {
      lines.push(`  • ${s.label}: ${s.rating} ${s.unit}`)
    } else {
      lines.push(`  • ${s.label}: recommended`)
    }
    lines.push(`      ${s.rationale}`)
  }
  lines.push(hr)
  lines.push('Disclaimer: This is sizing guidance, not engineering certification.')
  lines.push('Consult a licensed electrician before installing.')
  return lines.join('\n')
}

export function downloadBlob(filename: string, mime: string, content: string) {
  if (typeof window === 'undefined') return
  const blob = new Blob([content], { type: mime })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

export function useExport() {
  return {
    planToCsv,
    planToTxt,
    downloadBlob,
    downloadCsv: (plan: PlanResult) =>
      downloadBlob(`solar-plan-${stamp()}.csv`, 'text/csv', planToCsv(plan)),
    downloadTxt: (plan: PlanResult) =>
      downloadBlob(`solar-plan-${stamp()}.txt`, 'text/plain', planToTxt(plan)),
    downloadSvg: (svgEl: SVGElement | null) => {
      if (!svgEl) return
      const xml = new XMLSerializer().serializeToString(svgEl)
      downloadBlob(`solar-diagram-${stamp()}.svg`, 'image/svg+xml', xml)
    },
  }
}

function stamp(): string {
  const d = new Date()
  return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}-${pad(d.getHours())}${pad(d.getMinutes())}`
}
function pad(n: number): string {
  return n < 10 ? `0${n}` : `${n}`
}
