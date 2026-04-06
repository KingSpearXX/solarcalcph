<template>
  <div class="card">
    <h2>
      <i class="pi pi-share-alt" /> Wiring Topology
      <span v-if="best" class="layout-chip" :class="`fit-${best.fit}`">{{ best.layout }}</span>
    </h2>

    <p v-if="store.calcMode === 'plan'" class="muted" style="margin-top: 0;">
      Pick a panel and a charge controller / hybrid inverter from the catalog and
      we'll work out how to wire them in series &amp; parallel — checking against
      cold-weather Voc, MPPT range, and current limits.
    </p>
    <p v-else class="muted" style="margin-top: 0;">
      Topology check uses your existing panel count and inverter / controller specs
      from the My current setup section above.
    </p>

    <!-- Plan-mode pickers -->
    <div v-if="store.calcMode === 'plan'" class="form-grid">
      <div class="form-field">
        <label>Panel</label>
        <Select
          :model-value="store.topologyPanelId"
          :options="panelOptions" option-label="label" option-value="value"
          placeholder="Pick a panel"
          show-clear filter
          @update:model-value="(v) => store.setTopologyPanel(v as string ?? null)"
        />
      </div>
      <div class="form-field">
        <label>Charge controller / hybrid inverter</label>
        <Select
          :model-value="store.topologyControllerId"
          :options="controllerOptions" option-label="label" option-value="value"
          placeholder="Pick a controller"
          show-clear filter
          @update:model-value="(v) => store.setTopologyController(v as string ?? null)"
        />
      </div>
      <div class="form-field">
        <label>Coldest morning (°C)</label>
        <InputNumber
          fluid
          :model-value="store.topologyAmbientLowC"
          :min="-10" :max="30"
          @update:model-value="(v) => store.topologyAmbientLowC = Number(v ?? 15)"
        />
        <small class="muted">PH lowlands ~15°C, Baguio ~5°C</small>
      </div>
    </div>

    <!-- Topology not yet configured -->
    <div v-if="!plan.topology" class="empty">
      <i class="pi pi-info-circle" />
      <p v-if="store.calcMode === 'plan'">
        Pick a panel and a controller above to see recommended wiring.
      </p>
      <p v-else>
        Add a panel wattage and count in My current setup to enable the topology check.
      </p>
    </div>

    <!-- Recommended arrangement -->
    <template v-else>
      <div class="best-card">
        <div class="best-head">
          <span class="best-label">Recommended arrangement</span>
          <span v-if="best" class="layout-chip" :class="`fit-${best.fit}`">{{ best.layout }}</span>
        </div>
        <div v-if="best" class="best-body">
          <div class="stat-line">
            <strong>{{ best.panelsPerString }}</strong> panel<span v-if="best.panelsPerString !== 1">s</span> in series
            ×
            <strong>{{ best.strings }}</strong> string<span v-if="best.strings !== 1">s</span> in parallel
            =
            <strong>{{ best.totalPanels }}</strong> panels total
          </div>
          <div class="metric-grid">
            <div class="metric">
              <div class="m-label">String Vmp</div>
              <div class="m-value">{{ best.vmpString }}<span>V</span></div>
            </div>
            <div class="metric">
              <div class="m-label">String Voc (STC)</div>
              <div class="m-value">{{ best.vocString }}<span>V</span></div>
            </div>
            <div class="metric" :class="{ warn: best.fit === 'warn' }">
              <div class="m-label">Voc cold ({{ plan.topology.ambientTempLowC }}°C)</div>
              <div class="m-value">{{ best.vocStringCold }}<span>V</span></div>
            </div>
            <div class="metric">
              <div class="m-label">Array Isc</div>
              <div class="m-value">{{ best.iscArray }}<span>A</span></div>
            </div>
          </div>
          <ul v-if="best.notes.length" class="note-list">
            <li v-for="n in best.notes" :key="n">{{ n }}</li>
          </ul>
          <ul v-if="best.reasons.length" class="reason-list">
            <li v-for="r in best.reasons" :key="r"><i class="pi pi-exclamation-triangle" /> {{ r }}</li>
          </ul>
        </div>
        <div v-else class="no-fit">
          <i class="pi pi-times-circle" />
          <p>
            <strong>No safe arrangement found.</strong>
            Either change the panel count, pick a different controller with a higher
            voltage / current ceiling, or step the system up to a higher battery voltage.
          </p>
        </div>
      </div>

      <!-- Alternative arrangements -->
      <details v-if="plan.topology.arrangements.length > 1" class="alts">
        <summary>All {{ plan.topology.arrangements.length }} arrangements</summary>
        <ul class="alt-list">
          <li v-for="a in plan.topology.arrangements" :key="a.layout" :class="`fit-${a.fit}`">
            <div class="alt-head">
              <span class="alt-layout">{{ a.layout }}</span>
              <span class="alt-pill" :class="`fit-${a.fit}`">{{ fitLabel(a.fit) }}</span>
            </div>
            <div class="alt-stats">
              Vmp <strong>{{ a.vmpString }}V</strong> ·
              Voc cold <strong>{{ a.vocStringCold }}V</strong> ·
              Isc <strong>{{ a.iscArray }}A</strong>
            </div>
            <ul v-if="a.reasons.length" class="alt-reasons">
              <li v-for="r in a.reasons" :key="r">{{ r }}</li>
            </ul>
          </li>
        </ul>
      </details>
    </template>
  </div>
</template>

<script setup lang="ts">
import Select from 'primevue/select'
import InputNumber from 'primevue/inputnumber'
import { computed } from 'vue'
import { usePlanStore } from '~/stores/plan'
import productsData from '~/content/products.json'
import type { PlanResult } from '~/utils/types'
import type { TopologyArrangement, TopologyFit } from '~/utils/topology'

interface Product {
  id: string; type: string; brand: string; model: string;
  specs: Record<string, any>; pricePhp: number;
}
const PRODUCTS = productsData as Product[]

const props = defineProps<{ plan: PlanResult }>()
const store = usePlanStore()

const panelOptions = computed(() =>
  PRODUCTS.filter(p => p.type === 'panel').map(p => ({
    label: `${p.brand} ${p.model} — ${p.specs.wp}W (Voc ${p.specs.voc}V)`,
    value: p.id,
  })),
)

const controllerOptions = computed(() => [
  ...PRODUCTS.filter(p => p.type === 'charge-controller')
    .filter(p => p.specs.maxPvVoc != null)
    .map(p => ({
      label: `CC: ${p.brand} ${p.model} — ${p.specs.amps}A, ${p.specs.maxPvVoc}V max`,
      value: p.id,
    })),
  ...PRODUCTS.filter(p => p.type === 'inverter')
    .filter(p => /grid|hybrid/.test(String(p.specs.type ?? '')))
    .filter(p => p.specs.maxPvVoc != null)
    .map(p => ({
      label: `Inv: ${p.brand} ${p.model} — ${p.specs.maxPvInputW}Wp PV, ${p.specs.maxPvVoc}V max`,
      value: p.id,
    })),
])

const best = computed<TopologyArrangement | null>(() => props.plan.topology?.best ?? null)

function fitLabel(f: TopologyFit): string {
  switch (f) {
    case 'ok':   return 'OK'
    case 'warn': return 'Tight'
    case 'fail': return 'Won\'t fit'
    default:     return ''
  }
}
</script>

<style scoped>
.layout-chip {
  margin-left: auto;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  border: 1px solid;
  text-transform: uppercase;
  letter-spacing: 0.05em;
}
.layout-chip.fit-ok   { background: rgba(16, 185, 129, 0.15); color: #10b981; border-color: rgba(16, 185, 129, 0.4); }
.layout-chip.fit-warn { background: rgba(245, 158, 11, 0.15); color: #f59e0b; border-color: rgba(245, 158, 11, 0.4); }
.layout-chip.fit-fail { background: rgba(239, 68, 68, 0.15);  color: #ef4444; border-color: rgba(239, 68, 68, 0.4); }

.form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; margin-top: 12px; }
.form-field { display: flex; flex-direction: column; gap: 6px; }
.form-field label { font-size: 12px; text-transform: uppercase; color: var(--solar-muted); letter-spacing: 0.05em; }
.form-field small { font-size: 11px; }

.empty { text-align: center; padding: 24px 12px; color: var(--solar-muted); }
.empty i { font-size: 28px; display: block; margin-bottom: 8px; color: var(--solar-yellow); }

.best-card {
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid var(--solar-border);
  border-radius: 10px;
  padding: 14px;
  margin-top: 16px;
}
.best-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 12px; }
.best-label { font-size: 11px; text-transform: uppercase; color: var(--solar-muted); letter-spacing: 0.05em; }
.stat-line { font-size: 14px; line-height: 1.6; margin-bottom: 12px; }
.stat-line strong { color: var(--solar-yellow); }
.metric-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
  gap: 8px;
  margin-bottom: 12px;
}
.metric {
  background: rgba(0,0,0,0.2);
  padding: 8px 10px;
  border-radius: 8px;
  border: 1px solid var(--solar-border);
}
.metric.warn { border-color: rgba(245, 158, 11, 0.5); }
.m-label { font-size: 10px; text-transform: uppercase; color: var(--solar-muted); letter-spacing: 0.05em; }
.m-value { font-size: 18px; font-weight: 700; margin-top: 2px; }
.m-value span { font-size: 12px; color: var(--solar-muted); font-weight: 400; margin-left: 2px; }

.note-list { margin: 8px 0 0; padding-left: 18px; font-size: 12px; line-height: 1.5; color: var(--solar-muted); }
.reason-list { margin: 8px 0 0; padding-left: 0; list-style: none; font-size: 12px; line-height: 1.5; }
.reason-list li { color: var(--solar-yellow); padding: 4px 0; }
.reason-list i { margin-right: 6px; }

.no-fit { display: flex; gap: 12px; align-items: flex-start; padding: 8px 0; }
.no-fit i { font-size: 22px; color: var(--solar-danger); flex-shrink: 0; }
.no-fit p { margin: 0; font-size: 13px; line-height: 1.5; }

.alts { margin-top: 16px; }
.alts summary {
  cursor: pointer;
  font-size: 13px;
  color: var(--solar-muted);
  padding: 6px 0;
}
.alts summary:hover { color: var(--solar-yellow); }
.alt-list { list-style: none; padding: 0; margin: 8px 0 0; }
.alt-list li {
  padding: 10px;
  border-radius: 8px;
  border: 1px solid var(--solar-border);
  margin-bottom: 6px;
  background: rgba(15, 23, 42, 0.4);
}
.alt-list li.fit-fail { opacity: 0.7; }
.alt-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; }
.alt-layout { font-weight: 700; font-family: 'Menlo', 'Consolas', monospace; }
.alt-pill {
  font-size: 10px; padding: 2px 8px; border-radius: 999px;
  text-transform: uppercase; letter-spacing: 0.05em; font-weight: 700;
}
.alt-pill.fit-ok   { background: rgba(16, 185, 129, 0.15); color: #10b981; }
.alt-pill.fit-warn { background: rgba(245, 158, 11, 0.15); color: #f59e0b; }
.alt-pill.fit-fail { background: rgba(239, 68, 68, 0.15);  color: #ef4444; }
.alt-stats { font-size: 12px; color: var(--solar-muted); }
.alt-stats strong { color: var(--solar-fg); }
.alt-reasons {
  margin: 6px 0 0; padding-left: 16px; font-size: 11px; line-height: 1.4;
  color: var(--solar-muted);
}
</style>
