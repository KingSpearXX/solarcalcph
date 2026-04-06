<template>
  <div>
    <div class="builder-wrap">
    <div class="builder-header">
      <Select
        :model-value="picked"
        :options="grouped"
        option-label="name"
        option-group-label="label"
        option-group-children="items"
        placeholder="Tap to pick an appliance…"
        filter
        filter-placeholder="Type to search (e.g. fridge, fan, aircon)"
        :reset-filter-on-hide="true"
        class="builder-select"
        @update:model-value="onPick"
      >
        <template #option="{ option }">
          <div class="opt">
            <span class="opt-name">{{ option.name }}</span>
            <span class="opt-meta">{{ option.watts }}W · ×{{ option.surgeFactor }}</span>
          </div>
        </template>
      </Select>
      <Button
        icon="pi pi-plus"
        label="Custom"
        aria-label="Add custom appliance"
        severity="warn"
        outlined
        class="custom-btn"
        @click="customOpen = true"
      />
      <Button
        v-if="store.loads.length"
        icon="pi pi-trash"
        severity="danger"
        text
        rounded
        aria-label="Clear all loads"
        @click="store.clearLoads"
      />
    </div>
    </div>

    <div v-if="store.loads.length === 0" class="empty">
      <i class="pi pi-inbox" />
      <p>No loads yet. Pick from the dropdown or add a custom appliance.</p>
    </div>

    <ul v-else class="load-list">
      <li v-for="l in store.loads" :key="l.id" class="load-row">
        <div class="load-head">
          <div class="load-main">
            <div class="load-name">
              {{ l.name }}
              <span v-if="l.id.startsWith('custom-')" class="custom-badge">custom</span>
            </div>
            <div class="load-meta muted">{{ l.watts }}W · surge ×{{ l.surgeFactor }}</div>
          </div>
          <Button
            icon="pi pi-times" severity="danger" text rounded
            aria-label="Remove"
            @click="store.removeLoad(l.id)"
          />
        </div>
        <div class="load-controls">
          <label>
            <span>Qty</span>
            <InputNumber
              fluid
              :model-value="l.qty" :min="1" :max="99"
              :step="1"
              @update:model-value="(v) => store.updateLoad(l.id, { qty: Number(v ?? 1) })"
            />
          </label>
          <label>
            <span>Hrs/day</span>
            <InputNumber
              fluid
              :model-value="l.hoursPerDay" :min="0" :max="24" :step="0.5"
              :max-fraction-digits="1"
              @update:model-value="(v) => store.updateLoad(l.id, { hoursPerDay: Number(v ?? 0) })"
            />
          </label>
        </div>
      </li>
    </ul>

    <div class="totals" v-if="store.loads.length">
      <span class="chip"><i class="pi pi-bolt" /> {{ Math.round(store.totalDailyWh) }} Wh / day</span>
      <span class="chip"><i class="pi pi-power-off" /> {{ runningW }} W running</span>
    </div>

    <CustomApplianceDialog
      v-model:visible="customOpen"
      @add="onAddCustom"
    />
  </div>
</template>

<script setup lang="ts">
import Select from 'primevue/select'
import Button from 'primevue/button'
import InputNumber from 'primevue/inputnumber'
import { ref, computed } from 'vue'
import { usePlanStore } from '~/stores/plan'
import appliancesData from '~/content/appliances.json'
import CustomApplianceDialog from './CustomApplianceDialog.vue'

interface Appliance {
  id: string
  name: string
  watts: number
  surgeFactor: number
  typicalHours: number
  category: string
}

const APPLIANCES = appliancesData as Appliance[]
const store = usePlanStore()

const picked = ref<Appliance | null>(null)
const customOpen = ref(false)

// Group by category for the Select dropdown — easier to scan than a flat list.
const grouped = computed(() => {
  const groups: Record<string, Appliance[]> = {}
  for (const a of APPLIANCES) {
    (groups[a.category] ??= []).push(a)
  }
  return Object.entries(groups)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([label, items]) => ({
      label: label.charAt(0).toUpperCase() + label.slice(1),
      items: items.sort((x, y) => x.name.localeCompare(y.name)),
    }))
})

function onPick(a: Appliance | null) {
  if (!a) return
  store.addLoad({
    id: a.id,
    name: a.name,
    watts: a.watts,
    surgeFactor: a.surgeFactor,
    hoursPerDay: a.typicalHours,
  })
  picked.value = null
}

function onAddCustom(payload: {
  id: string; name: string; watts: number; surgeFactor: number; hoursPerDay: number
}) {
  store.addLoad(payload)
}

const runningW = computed(() =>
  store.loads.reduce((sum, l) => sum + l.watts * l.qty, 0),
)
</script>

<style scoped>
/* Container query: react to the actual width available to the load builder
   instead of guessing from the viewport. When the row gets tighter than ~340px
   the Custom button collapses to icon-only automatically. */
.builder-wrap {
  container-type: inline-size;
  container-name: loadbuilder;
}
.builder-header {
  display: flex;
  gap: 6px;
  margin-bottom: 12px;
  align-items: stretch;
}
.builder-select { flex: 1 1 0; min-width: 0; }
.builder-select :deep(.p-select) { width: 100%; }
.builder-select :deep(.p-select-label) {
  text-overflow: ellipsis;
  overflow: hidden;
  white-space: nowrap;
}
.custom-btn { flex-shrink: 0; }
@container loadbuilder (max-width: 340px) {
  .custom-btn :deep(.p-button-label) { display: none; }
}
.opt { display: flex; justify-content: space-between; gap: 12px; align-items: center; }
.opt-name { font-weight: 500; }
.opt-meta { font-size: 11px; color: var(--solar-muted); }
.empty {
  text-align: center;
  padding: 32px 12px;
  color: var(--solar-muted);
}
.empty i { font-size: 32px; display: block; margin-bottom: 8px; }
.load-list { list-style: none; padding: 0; margin: 0; }
.load-row {
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 12px 0;
  border-bottom: 1px solid var(--solar-border);
}
.load-row:last-child { border-bottom: none; }
.load-head {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 8px;
}
.load-main { flex: 1; min-width: 0; }
.load-name {
  font-weight: 600;
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
  word-break: break-word;
}
.load-meta { font-size: 12px; }
.custom-badge {
  font-size: 10px; text-transform: uppercase; padding: 2px 6px;
  background: rgba(245, 158, 11, 0.15); color: var(--solar-yellow);
  border: 1px solid rgba(245, 158, 11, 0.3); border-radius: 999px;
  letter-spacing: 0.05em;
}
.load-controls {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}
.load-controls label {
  display: flex;
  flex-direction: column;
  font-size: 11px;
  color: var(--solar-muted);
  text-transform: uppercase;
  gap: 4px;
  min-width: 0;
}
.load-controls :deep(.p-inputnumber) { width: 100%; }
.load-controls :deep(.p-inputnumber-input) { min-width: 0; text-align: center; }
.totals {
  display: flex;
  gap: 8px;
  margin-top: 12px;
  flex-wrap: wrap;
}
</style>
