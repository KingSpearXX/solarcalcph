<template>
  <div>
    <div class="card">
      <h2>
        <i class="pi pi-bolt" /> System Sizing
        <span class="chip system-chip">{{ systemTypeLabel }}</span>
      </h2>
      <div class="stat-grid">
        <div class="stat">
          <div class="label">Daily energy</div>
          <div class="value">{{ Math.round(s.dailyWh) }}<span class="unit">Wh</span></div>
        </div>
        <div class="stat">
          <div class="label">Monthly</div>
          <div class="value">{{ s.monthlyKwh.toFixed(1) }}<span class="unit">kWh</span></div>
        </div>
        <div class="stat">
          <div class="label">PV array</div>
          <div class="value">
            {{ (s.pv.wp / 1000).toFixed(2) }}<span class="unit">kWp</span>
          </div>
          <div class="muted" v-if="s.gridTie">offset {{ s.gridTie.offsetTargetPct }}%</div>
        </div>
        <div v-if="s.battery.required" class="stat">
          <div class="label">Battery bank</div>
          <div class="value">{{ Math.round(s.battery.ah) }}<span class="unit">Ah @ {{ plan.input.systemVoltage }}V</span></div>
        </div>
        <div v-if="s.chargeController.required" class="stat">
          <div class="label">Charge controller</div>
          <div class="value">
            <template v-if="s.chargeController.count > 1">
              {{ s.chargeController.count }}<span class="unit">× {{ s.chargeController.perUnitAmps }}A {{ s.chargeController.type }}</span>
            </template>
            <template v-else>
              {{ s.chargeController.perUnitAmps }}<span class="unit">A {{ s.chargeController.type }}</span>
            </template>
          </div>
          <div v-if="s.chargeController.note" class="muted cc-note">{{ s.chargeController.note }}</div>
        </div>
        <div class="stat">
          <div class="label">{{ inverterLabel }}</div>
          <div class="value">{{ s.inverter.continuousW }}<span class="unit">W ({{ s.inverter.surgeW }}W surge)</span></div>
        </div>
        <div v-if="s.battery.required" class="stat">
          <div class="label">Battery energy</div>
          <div class="value">{{ Math.round(s.battery.wh) }}<span class="unit">Wh</span></div>
        </div>
      </div>

      <div v-if="s.savings" class="savings-row">
        <i class="pi pi-money-bill" />
        <div>
          <div class="savings-headline">
            ₱{{ Math.round(s.savings.monthlyPhp).toLocaleString('en-PH') }}/mo
            <span class="muted">· ₱{{ Math.round(s.savings.annualPhp).toLocaleString('en-PH') }}/yr</span>
          </div>
          <div class="muted">Estimated grid cost offset at ₱{{ s.savings.tariffPhpPerKwh }}/kWh</div>
        </div>
      </div>
    </div>

    <WiringTopology :plan="plan" />

    <div class="card">
      <h2><i class="pi pi-share-alt" /> Wiring Diagram</h2>
      <ClientOnly>
        <WiringDiagramSvg :plan="plan" ref="diagramRef" />
      </ClientOnly>
      <div class="wire-list">
        <div v-for="w in plan.wires" :key="w.id" class="wire-row">
          <strong>{{ w.label }}</strong>
          <span v-if="w.recommended" class="muted">
            AWG {{ w.recommended.awg }} ({{ w.recommended.mm2 }} mm²) · {{ w.current }}A · {{ w.recommended.voltageDropPct }}% drop @ {{ w.lengthMeters }}m
          </span>
          <span v-else class="muted danger">No matching wire — increase voltage or shorten run</span>
        </div>
      </div>
    </div>

    <div class="card">
      <h2><i class="pi pi-shopping-bag" /> Recommended Products</h2>
      <p class="muted" style="margin-top: 0;">PHP estimates from public listings. Always verify on the source link before buying.</p>
      <div v-for="group in productGroups" :key="group.label" class="product-group">
        <h3>{{ group.label }}</h3>
        <div v-if="group.items.length === 0" class="muted">No matching product in catalog.</div>
        <div v-else class="product-list">
          <a
            v-for="p in group.items.slice(0, 3)" :key="p.id"
            :href="p.sources?.[0]?.url"
            target="_blank" rel="noopener"
            class="product-card"
          >
            <div class="product-title">{{ p.brand }} {{ p.model }}</div>
            <div class="product-meta muted">{{ summarize(p) }}</div>
            <div class="product-price">₱{{ p.pricePhp.toLocaleString('en-PH') }}</div>
          </a>
        </div>
      </div>
      <div class="bom-total">
        <span>Estimated total (1× of each best match):</span>
        <strong>₱{{ estimatedTotal.toLocaleString('en-PH') }}</strong>
      </div>
    </div>

    <div class="card">
      <h2><i class="pi pi-shield" /> Safety Devices</h2>
      <SafetyChecklist :plan="plan" />
    </div>

    <div class="card">
      <h2><i class="pi pi-download" /> Download Plan</h2>
      <div class="export-row">
        <Button label="CSV" icon="pi pi-file" outlined @click="exporter.downloadCsv(plan)" />
        <Button label="TXT" icon="pi pi-file-edit" outlined @click="exporter.downloadTxt(plan)" />
        <Button label="SVG diagram" icon="pi pi-image" outlined @click="downloadDiagram" />
      </div>
    </div>

    <div class="card disclaimer">
      <i class="pi pi-info-circle" />
      <p class="muted">{{ disclaimer }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import Button from 'primevue/button'
import { computed, ref } from 'vue'
import WiringDiagramSvg from '~/components/diagram/WiringDiagramSvg.vue'
import WiringTopology from '~/components/calculator/WiringTopology.vue'
import SafetyChecklist from '~/components/safety/SafetyChecklist.vue'
import productsData from '~/content/products.json'
import disclaimers from '~/content/disclaimers.json'
import type { PlanResult } from '~/utils/types'
import { useExport } from '~/composables/useExport'

const props = defineProps<{ plan: PlanResult }>()
const s = computed(() => props.plan.sizing)
const exporter = useExport()

const systemTypeLabel = computed(() => {
  switch (s.value.systemType) {
    case 'off-grid': return 'Off-grid'
    case 'hybrid':   return 'Hybrid'
    case 'grid-tie': return 'Grid-tie'
  }
  return ''
})
const inverterLabel = computed(() => {
  switch (s.value.inverter.type) {
    case 'hybrid':   return 'Hybrid Inverter'
    case 'grid-tie': return 'Grid-tie Inverter'
    default:         return 'Inverter'
  }
})
const diagramRef = ref<{ svgRef: SVGSVGElement | null } | null>(null)

interface Product {
  id: string
  type: string
  brand: string
  model: string
  specs: Record<string, any>
  pricePhp: number
  lastChecked: string
  sources?: { store: string; url: string }[]
}
const PRODUCTS = productsData as Product[]
const disclaimer = disclaimers.results

const productGroups = computed(() => {
  const v = props.plan.input.systemVoltage
  const sz = props.plan.sizing
  const sysType = sz.systemType
  // Panels: prefer those whose Wp gets us closest to the array sizing in 1–6 panels
  const panels = PRODUCTS
    .filter(p => p.type === 'panel')
    .map(p => ({ ...p, _score: scorePanel(p.specs.wp, sz.pv.wp) }))
    .sort((a, b) => a._score - b._score)
  // Battery: only if the system needs one
  const batts = sz.battery.required
    ? PRODUCTS
        .filter(p => p.type === 'battery' && (p.specs.voltage === v || (v === 48 && p.specs.voltage === 51.2)))
        .filter(p => p.specs.chemistry === props.plan.input.chemistry)
        .map(p => ({ ...p, _score: Math.abs((p.specs.ah ?? 0) - sz.battery.ah) }))
        .sort((a, b) => a._score - b._score)
    : []
  // Charge controllers: only if the system needs one
  const ccs = sz.chargeController.required
    ? PRODUCTS
        .filter(p => p.type === 'charge-controller')
        .filter(p => (p.specs.systemVoltage as number[] | undefined)?.includes(v))
        .filter(p => (p.specs.amps as number) >= sz.chargeController.amps)
        .filter(p => sz.chargeController.type === 'PWM' ? true : p.specs.type === 'MPPT')
        .sort((a, b) => (a.specs.amps as number) - (b.specs.amps as number))
    : []
  // Inverters: prefer matching topology, then capacity ≥ recommended
  const invs = PRODUCTS
    .filter(p => p.type === 'inverter')
    .filter(p => {
      if (sysType === 'grid-tie') return /grid|hybrid/.test(String(p.specs.type ?? ''))
      if (sysType === 'hybrid')   return /hybrid/.test(String(p.specs.type ?? ''))
      return true
    })
    .filter(p => sysType === 'grid-tie' ? true : (p.specs.inputVoltage as number) === v)
    .filter(p => (p.specs.watts as number) >= sz.inverter.continuousW)
    .sort((a, b) => (a.specs.watts as number) - (b.specs.watts as number))

  const groups = [{ label: 'Panels', items: panels }]
  if (batts.length || sz.battery.required) groups.push({ label: 'Batteries', items: batts })
  if (ccs.length || sz.chargeController.required) groups.push({ label: 'Charge Controllers', items: ccs })
  groups.push({ label: 'Inverters', items: invs })
  return groups
})

const estimatedTotal = computed(() =>
  productGroups.value.reduce((sum, g) => sum + (g.items[0]?.pricePhp ?? 0), 0),
)

function scorePanel(wp: number, target: number): number {
  // Find combinations of 1..6 panels whose total is ≥ target; prefer fewest panels and least overshoot
  let best = Infinity
  for (let n = 1; n <= 8; n++) {
    const total = wp * n
    if (total >= target) {
      const overshoot = total - target
      const score = overshoot + n * 50 // small penalty per extra panel
      if (score < best) best = score
      break
    }
  }
  return best
}

function summarize(p: Product): string {
  if (p.type === 'panel') return `${p.specs.wp}W · Voc ${p.specs.voc}V`
  if (p.type === 'battery') return `${p.specs.voltage}V ${p.specs.ah}Ah · ${p.specs.chemistry}`
  if (p.type === 'charge-controller') return `${p.specs.amps}A ${p.specs.type}`
  if (p.type === 'inverter') return `${p.specs.watts}W ${p.specs.type}`
  return ''
}

function downloadDiagram() {
  exporter.downloadSvg(diagramRef.value?.svgRef ?? null)
}
</script>

<style scoped>
.product-group h3 {
  margin: 16px 0 8px;
  font-size: 14px;
  text-transform: uppercase;
  color: var(--solar-muted);
  letter-spacing: 0.05em;
}
.product-list {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
  gap: 10px;
}
.product-card {
  display: block;
  padding: 12px;
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid var(--solar-border);
  border-radius: 10px;
  color: inherit;
  text-decoration: none;
  transition: border-color 0.2s, transform 0.2s;
}
.product-card:hover { border-color: var(--solar-yellow); transform: translateY(-2px); text-decoration: none; }
.product-title { font-weight: 600; font-size: 14px; }
.product-meta { font-size: 12px; margin: 4px 0; }
.product-price { font-weight: 700; color: var(--solar-yellow); font-size: 16px; }
.bom-total {
  margin-top: 16px;
  padding-top: 12px;
  border-top: 1px solid var(--solar-border);
  display: flex;
  justify-content: space-between;
  align-items: center;
  font-size: 14px;
}
.bom-total strong { font-size: 18px; color: var(--solar-yellow); }
.wire-list { margin-top: 12px; }
.wire-row { padding: 8px 0; display: flex; flex-direction: column; gap: 2px; border-bottom: 1px dashed var(--solar-border); }
.wire-row:last-child { border-bottom: none; }
.danger { color: var(--solar-danger); }
.export-row { display: flex; gap: 8px; flex-wrap: wrap; }
.disclaimer { display: flex; gap: 12px; align-items: flex-start; background: rgba(245, 158, 11, 0.06); border-color: rgba(245, 158, 11, 0.3); }
.disclaimer i { color: var(--solar-yellow); font-size: 18px; margin-top: 2px; }
.disclaimer p { margin: 0; font-size: 12px; line-height: 1.5; }
.system-chip { margin-left: auto; }
.savings-row {
  display: flex; gap: 12px; align-items: center;
  margin-top: 16px; padding-top: 12px;
  border-top: 1px solid var(--solar-border);
}
.savings-row i { color: #10b981; font-size: 22px; }
.savings-headline { font-size: 18px; font-weight: 700; color: #10b981; }
.cc-note { font-size: 11px; line-height: 1.3; margin-top: 4px; }
</style>
