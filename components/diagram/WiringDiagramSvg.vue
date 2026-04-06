<template>
  <svg
    ref="svgRef"
    :viewBox="`0 0 ${W} ${H}`"
    xmlns="http://www.w3.org/2000/svg"
    class="diagram"
    role="img"
    aria-label="Solar system wiring diagram"
  >
    <defs>
      <marker id="arrow" markerWidth="10" markerHeight="10" refX="9" refY="3" orient="auto">
        <path d="M0,0 L0,6 L9,3 z" fill="#94a3b8" />
      </marker>
    </defs>

    <!-- Boxes -->
    <g v-for="b in boxes" :key="b.id">
      <rect :x="b.x" :y="b.y" :width="b.w" :height="b.h" rx="10" :fill="b.fill" stroke="#475569" stroke-width="1.5"/>
      <text :x="b.x + b.w/2" :y="b.y + 22" text-anchor="middle" fill="#f1f5f9" font-size="14" font-weight="700">{{ b.title }}</text>
      <text :x="b.x + b.w/2" :y="b.y + 42" text-anchor="middle" fill="#cbd5e1" font-size="11">{{ b.line1 }}</text>
      <text v-if="b.line2" :x="b.x + b.w/2" :y="b.y + 58" text-anchor="middle" fill="#94a3b8" font-size="11">{{ b.line2 }}</text>
    </g>

    <!-- Connectors with wire labels -->
    <g v-for="c in connectors" :key="c.id">
      <line
        :x1="c.x1" :y1="c.y1" :x2="c.x2" :y2="c.y2"
        stroke="#94a3b8" stroke-width="2.5" marker-end="url(#arrow)"
      />
      <rect
        :x="(c.x1 + c.x2)/2 - 70" :y="(c.y1 + c.y2)/2 - 16"
        width="140" height="32" rx="6"
        fill="#0f172a" stroke="#334155"
      />
      <text
        :x="(c.x1 + c.x2)/2" :y="(c.y1 + c.y2)/2 - 2"
        text-anchor="middle" fill="#f59e0b" font-size="11" font-weight="700"
      >{{ c.wireLabel }}</text>
      <text
        :x="(c.x1 + c.x2)/2" :y="(c.y1 + c.y2)/2 + 11"
        text-anchor="middle" fill="#cbd5e1" font-size="10"
      >{{ c.fuseLabel }}</text>
    </g>
  </svg>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { PlanResult } from '~/utils/types'

const props = defineProps<{ plan: PlanResult }>()
const svgRef = ref<SVGSVGElement | null>(null)
defineExpose({ svgRef })

const W = 800
const H = 360
const boxW = 140
const boxH = 80

interface BoxDef {
  id: string; title: string; line1: string; line2?: string
  x: number; y: number; w: number; h: number; fill: string
}

const boxes = computed<BoxDef[]>(() => {
  const s = props.plan.sizing
  const v = props.plan.input.systemVoltage
  const ys = (H - boxH) / 2
  const sysType = s.systemType

  if (sysType === 'grid-tie') {
    return [
      { id: 'pv',  title: 'PV Array',
        line1: `${Math.round(s.pv.wp)} Wp`, line2: `${s.pv.psh} PSH`,
        x: 30,  y: ys, w: boxW, h: boxH, fill: '#1e3a8a' },
      { id: 'inv', title: 'Grid-tie Inverter',
        line1: `${s.inverter.continuousW} W`, line2: 'MPPT built-in',
        x: 280, y: ys, w: boxW, h: boxH, fill: '#581c87' },
      { id: 'meter', title: 'Net Meter / Grid',
        line1: 'AC 230V', line2: 'Meralco / DU',
        x: 530, y: ys, w: boxW, h: boxH, fill: '#0f766e' },
    ]
  }

  // off-grid and hybrid share the 4-stage layout
  return [
    { id: 'pv',   title: 'PV Array',
      line1: `${Math.round(s.pv.wp)} Wp`, line2: `${s.pv.psh} PSH`,
      x: 20,  y: ys, w: boxW, h: boxH, fill: '#1e3a8a' },
    { id: 'cc',   title: 'Charge Ctrl',
      line1: `${s.chargeController.amps}A ${s.chargeController.type}`, line2: `${v}V`,
      x: 210, y: ys, w: boxW, h: boxH, fill: '#065f46' },
    { id: 'batt', title: 'Battery',
      line1: `${Math.round(s.battery.ah)} Ah`, line2: `${v}V ${s.battery.chemistry}`,
      x: 400, y: ys, w: boxW, h: boxH, fill: '#7c2d12' },
    { id: 'inv',  title: sysType === 'hybrid' ? 'Hybrid Inverter' : 'Inverter',
      line1: `${s.inverter.continuousW} W`, line2: `${s.inverter.surgeW} W surge`,
      x: 590, y: ys, w: boxW, h: boxH, fill: '#581c87' },
  ]
})

interface Conn {
  id: string; x1: number; y1: number; x2: number; y2: number
  wireLabel: string; fuseLabel: string
}

const connectors = computed<Conn[]>(() => {
  const wires = props.plan.wires
  const safety = props.plan.safety
  const sysType = props.plan.sizing.systemType
  function findFuse(id: string) {
    const r = safety.find(s => s.id === id)
    return r?.rating ? `${r.rating}${r.unit}` : ''
  }
  function wireLabel(segId: string): string {
    const seg = wires.find(w => w.id === segId)
    if (!seg) return ''
    return seg.recommended
      ? `AWG ${seg.recommended.awg} · ${seg.current}A`
      : `${seg.current}A — check sizing`
  }
  const ymid = H / 2
  const bs = boxes.value

  if (sysType === 'grid-tie') {
    return [
      {
        id: 'pv-inv',
        x1: bs[0].x + bs[0].w, y1: ymid,
        x2: bs[1].x,            y2: ymid,
        wireLabel: wireLabel('pv-inverter'),
        fuseLabel: findFuse('dc-disconnect') ? 'DC disconnect' : '',
      },
      {
        id: 'inv-grid',
        x1: bs[1].x + bs[1].w, y1: ymid,
        x2: bs[2].x,            y2: ymid,
        wireLabel: wireLabel('inverter-acpanel'),
        fuseLabel: 'AC disconnect',
      },
    ]
  }

  return [
    {
      id: 'pv-cc',
      x1: bs[0].x + bs[0].w, y1: ymid,
      x2: bs[1].x,            y2: ymid,
      wireLabel: wireLabel('pv-cc'),
      fuseLabel: findFuse('pv-cc-fuse') ? `Fuse ${findFuse('pv-cc-fuse')}` : '',
    },
    {
      id: 'cc-batt',
      x1: bs[1].x + bs[1].w, y1: ymid,
      x2: bs[2].x,            y2: ymid,
      wireLabel: wireLabel('cc-battery'),
      fuseLabel: findFuse('battery-fuse') ? `Fuse ${findFuse('battery-fuse')}` : '',
    },
    {
      id: 'batt-inv',
      x1: bs[2].x + bs[2].w, y1: ymid,
      x2: bs[3].x,            y2: ymid,
      wireLabel: wireLabel('battery-inverter'),
      fuseLabel: findFuse('battery-fuse') ? `Fuse ${findFuse('battery-fuse')}` : '',
    },
  ]
})
</script>

<style scoped>
.diagram {
  width: 100%;
  max-width: 100%;
  height: auto;
  background: #0f172a;
  border: 1px solid var(--solar-border);
  border-radius: 12px;
  display: block;
}
</style>
