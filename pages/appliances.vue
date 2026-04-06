<template>
  <div>
    <div class="card">
      <h2><i class="pi pi-list" /> Appliance Wattage Library</h2>
      <p class="muted" style="margin-top: 0;">
        Reference for typical Philippine household appliances. Tap any item to add it to your calculator.
      </p>
      <InputText v-model="query" placeholder="Search…" class="search" />
      <SelectButton
        v-model="category" :options="categories" option-label="label" option-value="value"
        class="cat-buttons"
      />
    </div>

    <div class="card">
      <DataTable :value="filtered" responsive-layout="stack" striped-rows :row-hover="true">
        <Column field="name" header="Appliance" />
        <Column field="watts" header="W" :body-style="{ textAlign: 'right' }" />
        <Column field="surgeFactor" header="Surge ×" :body-style="{ textAlign: 'right' }" />
        <Column field="typicalHours" header="Hrs/day" :body-style="{ textAlign: 'right' }" />
        <Column field="category" header="Category" />
        <Column header="">
          <template #body="{ data }">
            <Button icon="pi pi-plus" rounded text severity="warn" aria-label="Add to plan" @click="addToPlan(data)" />
          </template>
        </Column>
      </DataTable>
    </div>
  </div>
</template>

<script setup lang="ts">
import DataTable from 'primevue/datatable'
import Column from 'primevue/column'
import InputText from 'primevue/inputtext'
import SelectButton from 'primevue/selectbutton'
import Button from 'primevue/button'
import { ref, computed } from 'vue'
import appliances from '~/content/appliances.json'
import { usePlanStore } from '~/stores/plan'

useHead({ title: 'Appliance Library — SolarCalc PH' })

interface Appliance {
  id: string; name: string; watts: number; surgeFactor: number; typicalHours: number; category: string
}
const ALL = appliances as Appliance[]

const query = ref('')
const category = ref<string>('all')
const categories = computed(() => {
  const set = new Set(ALL.map(a => a.category))
  return [{ label: 'All', value: 'all' }, ...Array.from(set).map(c => ({ label: c, value: c }))]
})

const filtered = computed(() => {
  const q = query.value.toLowerCase()
  return ALL.filter(a => {
    if (category.value !== 'all' && a.category !== category.value) return false
    if (q && !a.name.toLowerCase().includes(q)) return false
    return true
  })
})

const store = usePlanStore()
function addToPlan(a: Appliance) {
  store.addLoad({
    id: a.id, name: a.name, watts: a.watts, surgeFactor: a.surgeFactor, hoursPerDay: a.typicalHours,
  })
}
</script>

<style scoped>
.search { width: 100%; margin: 8px 0; }
.cat-buttons { margin-top: 8px; flex-wrap: wrap; display: flex; }
.cat-buttons :deep(.p-togglebutton) { font-size: 11px; }
</style>
