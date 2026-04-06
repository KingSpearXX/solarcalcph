<template>
  <div>
    <div class="card">
      <h2><i class="pi pi-shopping-bag" /> Product Catalog</h2>
      <p class="muted" style="margin-top: 0;">{{ disclaimer }}</p>
      <div class="filters">
        <SelectButton
          v-model="type"
          :options="typeOptions" option-label="label" option-value="value"
        />
        <InputText v-model="query" placeholder="Search brand / model…" class="search" />
      </div>
    </div>

    <div class="product-grid">
      <a
        v-for="p in filtered" :key="p.id"
        :href="p.sources?.[0]?.url"
        target="_blank" rel="noopener"
        class="card product"
      >
        <div class="ptype">{{ p.type }}</div>
        <div class="pname">{{ p.brand }} {{ p.model }}</div>
        <div class="pmeta muted">{{ summarize(p) }}</div>
        <div class="pprice">₱{{ p.pricePhp.toLocaleString('en-PH') }}</div>
        <div class="pchecked muted">as of {{ p.lastChecked }}</div>
      </a>
    </div>
  </div>
</template>

<script setup lang="ts">
import SelectButton from 'primevue/selectbutton'
import InputText from 'primevue/inputtext'
import { ref, computed } from 'vue'
import products from '~/content/products.json'
import disclaimers from '~/content/disclaimers.json'

useHead({ title: 'Catalog — SolarCalc PH' })

interface Product {
  id: string; type: string; brand: string; model: string;
  specs: Record<string, any>; pricePhp: number; lastChecked: string;
  sources?: { store: string; url: string }[]
}
const ALL = products as Product[]
const disclaimer = disclaimers.pricing

const typeOptions = [
  { label: 'All', value: 'all' },
  { label: 'Panels', value: 'panel' },
  { label: 'Batteries', value: 'battery' },
  { label: 'Charge Ctrl', value: 'charge-controller' },
  { label: 'Inverters', value: 'inverter' },
  { label: 'Accessories', value: 'accessory' },
]
const type = ref('all')
const query = ref('')

const filtered = computed(() => {
  const q = query.value.toLowerCase()
  return ALL.filter(p => {
    if (type.value !== 'all' && p.type !== type.value) return false
    if (q && !`${p.brand} ${p.model}`.toLowerCase().includes(q)) return false
    return true
  })
})

function summarize(p: Product): string {
  if (p.type === 'panel') return `${p.specs.wp}W · Voc ${p.specs.voc}V · Isc ${p.specs.isc}A`
  if (p.type === 'battery') return `${p.specs.voltage}V ${p.specs.ah}Ah · ${p.specs.chemistry}`
  if (p.type === 'charge-controller') return `${p.specs.amps}A ${p.specs.type}`
  if (p.type === 'inverter') return `${p.specs.watts}W ${p.specs.type} · ${p.specs.inputVoltage}V in`
  return ''
}
</script>

<style scoped>
.filters { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-top: 8px; }
.filters :deep(.p-togglebutton) { font-size: 12px; }
.search { flex: 1; min-width: 160px; }
.product-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
.product { display: block; color: inherit; text-decoration: none; cursor: pointer; transition: border-color 0.2s, transform 0.2s; }
.product:hover { border-color: var(--solar-yellow); transform: translateY(-2px); text-decoration: none; }
.ptype { font-size: 10px; text-transform: uppercase; letter-spacing: 0.08em; color: var(--solar-blue); margin-bottom: 4px; }
.pname { font-weight: 700; font-size: 14px; }
.pmeta { font-size: 12px; margin: 4px 0 8px; }
.pprice { color: var(--solar-yellow); font-weight: 700; font-size: 18px; }
.pchecked { font-size: 10px; margin-top: 4px; }
</style>
