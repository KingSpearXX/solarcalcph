<template>
  <div class="card">
    <h2><i class="pi pi-bolt" /> Grid-tie / Net Metering Configuration</h2>
    <p class="muted">
      In the Philippines (Meralco and most DUs), exported energy is credited at the
      <strong>generation rate</strong> — typically much lower than what you pay for imports.
      Sizing for ~80–90% of your bill usually beats sizing for 100%.
    </p>

    <div class="form-grid">
      <div class="form-field full">
        <label>Offset target — {{ store.gridTieOffsetPct }}% of consumption</label>
        <Slider
          :model-value="store.gridTieOffsetPct"
          :min="50" :max="110" :step="5"
          @update:model-value="(v) => (store.gridTieOffsetPct = Number(Array.isArray(v) ? v[0] : v))"
        />
        <div class="slider-ticks">
          <span>50%</span><span>70%</span><span>90%</span><span>110%</span>
        </div>
      </div>

      <div class="form-field">
        <label>Pick a panel</label>
        <Select
          :model-value="store.gridTiePanelId"
          :options="panelOptions" option-label="label" option-value="value"
          placeholder="Auto-recommend"
          show-clear filter
          @update:model-value="(v) => store.gridTiePanelId = v as string ?? null"
        />
      </div>

      <div class="form-field">
        <label>Pick an inverter</label>
        <Select
          :model-value="store.gridTieInverterId"
          :options="inverterOptions" option-label="label" option-value="value"
          placeholder="Auto-recommend"
          show-clear filter
          @update:model-value="(v) => store.gridTieInverterId = v as string ?? null"
        />
      </div>
    </div>

    <div v-if="targetWp > 0" class="gt-summary">
      <div class="gt-card">
        <div class="gt-label">Target PV array</div>
        <div class="gt-value">{{ kWp.toFixed(2) }} <span>kWp</span></div>
        <div class="muted">{{ Math.round(targetWp).toLocaleString('en-PH') }} Wp · offset {{ store.gridTieOffsetPct }}%</div>
      </div>

      <div v-if="panelInfo" class="gt-card">
        <div class="gt-label">Panel layout</div>
        <div class="gt-value">{{ panelInfo.count }} <span>× {{ panelInfo.wp }}W</span></div>
        <div class="muted">{{ panelInfo.totalKwp.toFixed(2) }} kWp installed</div>
      </div>

      <div v-if="panelInfo" class="gt-card">
        <div class="gt-label">Roof area (rough)</div>
        <div class="gt-value">{{ panelInfo.roofM2 }} <span>m²</span></div>
        <div class="muted">≈ 2 m² per panel</div>
      </div>

      <div v-if="inverterInfo" class="gt-card">
        <div class="gt-label">Inverter check</div>
        <div class="gt-value" :class="{ 'gt-warn': inverterInfo.undersized }">
          {{ inverterInfo.watts }} <span>W</span>
        </div>
        <div class="muted">
          AC : DC ratio {{ inverterInfo.dcAcRatio.toFixed(2) }}
          <span v-if="inverterInfo.undersized" class="warn-text">— undersized</span>
        </div>
      </div>
    </div>

    <Message v-if="targetWp / 1000 > 100" severity="warn" :closable="false" class="cap-msg">
      Your target is over 100 kWp — Meralco's residential net-metering program is capped at
      100 kW. Larger systems require commercial application or partial export.
    </Message>
    <Message v-else severity="info" :closable="false" class="cap-msg">
      Net metering with Meralco / your DU requires a one-time application. Make sure your
      inverter is grid-tie certified (UL 1741 / IEEE 1547) and you have a visible AC disconnect.
    </Message>
  </div>
</template>

<script setup lang="ts">
import Slider from 'primevue/slider'
import Select from 'primevue/select'
import Message from 'primevue/message'
import { computed } from 'vue'
import { usePlanStore } from '~/stores/plan'
import productsData from '~/content/products.json'

interface Product {
  id: string; type: string; brand: string; model: string;
  specs: Record<string, any>; pricePhp: number;
}
const PRODUCTS = productsData as Product[]

const store = usePlanStore()

const panelOptions = computed(() =>
  PRODUCTS.filter(p => p.type === 'panel').map(p => ({
    label: `${p.brand} ${p.model} — ${p.specs.wp}W · ₱${p.pricePhp.toLocaleString('en-PH')}`,
    value: p.id,
  })),
)

const inverterOptions = computed(() =>
  PRODUCTS
    .filter(p => p.type === 'inverter' && /grid|hybrid/.test(String(p.specs.type ?? '')))
    .map(p => ({
      label: `${p.brand} ${p.model} — ${p.specs.watts}W · ₱${p.pricePhp.toLocaleString('en-PH')}`,
      value: p.id,
    })),
)

const targetWp = computed(() => store.result.sizing.gridTie?.targetWp ?? 0)
const kWp = computed(() => targetWp.value / 1000)

const panelInfo = computed(() => {
  if (!store.gridTiePanelId || targetWp.value === 0) return null
  const p = PRODUCTS.find(x => x.id === store.gridTiePanelId)
  if (!p) return null
  const wp = Number(p.specs.wp)
  const count = Math.ceil(targetWp.value / wp)
  return {
    count,
    wp,
    totalKwp: (count * wp) / 1000,
    roofM2: count * 2,
  }
})

const inverterInfo = computed(() => {
  if (!store.gridTieInverterId) return null
  const inv = PRODUCTS.find(x => x.id === store.gridTieInverterId)
  if (!inv) return null
  const watts = Number(inv.specs.watts)
  const installedWp = panelInfo.value ? panelInfo.value.totalKwp * 1000 : targetWp.value
  // DC:AC ratio of 1.0–1.3 is normal; >1.3 means clipping; <0.85 means inverter is wastefully oversized
  const dcAcRatio = installedWp / watts
  const undersized = dcAcRatio > 1.35
  return { watts, dcAcRatio, undersized }
})
</script>

<style scoped>
.form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; margin-top: 12px; }
.form-field { display: flex; flex-direction: column; gap: 6px; }
.form-field.full { grid-column: 1 / -1; }
.form-field label { font-size: 12px; text-transform: uppercase; color: var(--solar-muted); letter-spacing: 0.05em; }
.slider-ticks {
  display: flex; justify-content: space-between;
  font-size: 10px; color: var(--solar-muted); margin-top: 4px;
}
.gt-summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 10px;
  margin-top: 16px;
}
.gt-card {
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid var(--solar-border);
  border-radius: 10px;
  padding: 12px;
}
.gt-label { font-size: 11px; text-transform: uppercase; color: var(--solar-muted); letter-spacing: 0.05em; }
.gt-value { font-size: 22px; font-weight: 700; margin: 4px 0; }
.gt-value span { font-size: 12px; color: var(--solar-muted); font-weight: 400; }
.gt-warn { color: var(--solar-danger); }
.warn-text { color: var(--solar-danger); }
.cap-msg { margin-top: 16px; }
</style>
