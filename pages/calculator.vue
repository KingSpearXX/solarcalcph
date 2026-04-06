<template>
  <div>
    <div class="card">
      <h2><i class="pi pi-calculator" /> Solar Calculator</h2>
      <p class="muted" style="margin-top: 0;">
        Pick your mode, system type, and loads — see sizing, cost, wiring, and safety devices.
      </p>

      <label class="section-label">Mode</label>
      <SelectButton
        :model-value="store.calcMode"
        :options="calcModes" option-label="label" option-value="value"
        @update:model-value="(v) => v && store.setCalcMode(v as any)"
      />
      <p class="muted system-help">{{ modeHelp }}</p>

      <label class="section-label">System type</label>
      <SelectButton
        :model-value="store.systemType"
        :options="systemTypes" option-label="label" option-value="value"
        @update:model-value="(v) => v && store.setSystemType(v as any)"
      />
      <p class="muted system-help">{{ systemHelp }}</p>
    </div>

    <ExistingSystemForm v-if="store.calcMode === 'check'" />

    <GridTieConfig v-if="store.systemType === 'grid-tie' && store.calcMode === 'plan'" />

    <Accordion :value="['0','1']" multiple>
      <AccordionPanel value="0">
        <AccordionHeader><i class="pi pi-list" />&nbsp;1. Loads</AccordionHeader>
        <AccordionContent>
          <Tabs :value="store.loadMode" @update:value="(v) => store.setLoadMode(v as any)">
            <TabList>
              <Tab value="appliances"><i class="pi pi-bolt" />&nbsp;Appliances</Tab>
              <Tab value="bill"><i class="pi pi-receipt" />&nbsp;From bill</Tab>
            </TabList>
            <TabPanels>
              <TabPanel value="appliances">
                <LoadBuilder />
              </TabPanel>
              <TabPanel value="bill">
                <BillInput />
              </TabPanel>
            </TabPanels>
          </Tabs>
        </AccordionContent>
      </AccordionPanel>

      <AccordionPanel value="1">
        <AccordionHeader><i class="pi pi-map-marker" />&nbsp;2. Location &amp; system</AccordionHeader>
        <AccordionContent>
          <div class="form-grid">
            <div class="form-field">
              <label>Region (sets PSH)</label>
              <Select
                v-model="selectedRegion"
                :options="regions"
                option-label="name"
                option-value="id"
                placeholder="Select region"
                @change="onRegionChange"
              />
              <small class="muted">{{ store.psh }} kWh/m²/day</small>
            </div>

            <template v-if="store.systemType !== 'grid-tie'">
              <div class="form-field">
                <label>Battery system voltage</label>
                <SelectButton
                  :model-value="store.systemVoltage"
                  :options="[12, 24, 48]"
                  @update:model-value="(v) => v && store.setSystemVoltage(v as 12|24|48)"
                />
              </div>
              <div class="form-field">
                <label>Battery chemistry</label>
                <Select
                  :model-value="store.chemistry"
                  :options="chemistryOptions"
                  option-label="label"
                  option-value="value"
                  @update:model-value="(v) => v && store.setChemistry(v as any)"
                />
              </div>
              <div class="form-field">
                <label>Autonomy days {{ store.systemType === 'hybrid' ? '(grid backs up the rest)' : '' }}</label>
                <InputNumber
                  :model-value="store.autonomyDays"
                  :min="store.systemType === 'hybrid' ? 0 : 1" :max="7" :step="0.5"
                  show-buttons
                  @update:model-value="(v) => store.autonomyDays = Number(v ?? 1)"
                />
              </div>
            </template>

            <template v-else>
              <div class="form-field full">
                <Message severity="info" :closable="false">
                  Grid-tie systems have no battery — your solar offsets daytime usage and excess
                  energy is exported via Meralco / your DU's net-metering program.
                </Message>
              </div>
            </template>
          </div>
        </AccordionContent>
      </AccordionPanel>

      <AccordionPanel value="2">
        <AccordionHeader><i class="pi pi-cog" />&nbsp;3. Advanced (optional)</AccordionHeader>
        <AccordionContent>
          <div class="form-grid">
            <div class="form-field">
              <label>System loss factor</label>
              <InputNumber
                :model-value="store.systemLossFactor" :min="1" :max="2" :step="0.05"
                :max-fraction-digits="2"
                @update:model-value="(v) => store.systemLossFactor = Number(v ?? 1.2)"
              />
              <small class="muted">Default 1.20 — covers misc losses</small>
            </div>
            <div class="form-field">
              <label>Inverter efficiency</label>
              <InputNumber
                :model-value="store.inverterEff" :min="0.5" :max="1" :step="0.01"
                :max-fraction-digits="2"
                @update:model-value="(v) => store.inverterEff = Number(v ?? 0.9)"
              />
            </div>
            <div class="form-field">
              <label>Temperature derate</label>
              <InputNumber
                :model-value="store.tempDerate" :min="0.5" :max="1" :step="0.01"
                :max-fraction-digits="2"
                @update:model-value="(v) => store.tempDerate = Number(v ?? 0.95)"
              />
            </div>
            <div class="form-field">
              <label>PV system efficiency</label>
              <InputNumber
                :model-value="store.systemEff" :min="0.5" :max="1" :step="0.01"
                :max-fraction-digits="2"
                @update:model-value="(v) => store.systemEff = Number(v ?? 0.75)"
              />
            </div>
            <div class="form-field">
              <label>PSH override</label>
              <InputNumber
                :model-value="store.psh" :min="2" :max="7" :step="0.1"
                :max-fraction-digits="2"
                @update:model-value="(v) => store.psh = Number(v ?? 4.7)"
              />
            </div>
            <template v-if="store.systemType !== 'grid-tie'">
              <div class="form-field">
                <label>PV → CC run length (m)</label>
                <InputNumber
                  :model-value="store.wirePvToCc" :min="1" :max="100"
                  @update:model-value="(v) => store.wirePvToCc = Number(v ?? 5)"
                />
              </div>
              <div class="form-field">
                <label>CC → Battery run (m)</label>
                <InputNumber
                  :model-value="store.wireCcToBattery" :min="1" :max="100"
                  @update:model-value="(v) => store.wireCcToBattery = Number(v ?? 2)"
                />
              </div>
              <div class="form-field">
                <label>Battery → Inverter run (m)</label>
                <InputNumber
                  :model-value="store.wireBatteryToInverter" :min="1" :max="100"
                  @update:model-value="(v) => store.wireBatteryToInverter = Number(v ?? 2)"
                />
              </div>
            </template>
            <template v-else>
              <div class="form-field">
                <label>PV → Inverter run (m)</label>
                <InputNumber
                  :model-value="store.wirePvToInverter" :min="1" :max="100"
                  @update:model-value="(v) => store.wirePvToInverter = Number(v ?? 8)"
                />
              </div>
              <div class="form-field">
                <label>Inverter → AC panel (m)</label>
                <InputNumber
                  :model-value="store.wireInverterToAcPanel" :min="1" :max="100"
                  @update:model-value="(v) => store.wireInverterToAcPanel = Number(v ?? 3)"
                />
              </div>
            </template>
          </div>
        </AccordionContent>
      </AccordionPanel>
    </Accordion>

    <div v-if="store.hasInput">
      <SystemCheckResults v-if="store.calcMode === 'check'" :plan="store.result" />
      <ResultsView v-else :plan="store.result" />
    </div>
    <div v-else class="card empty-results">
      <i class="pi pi-arrow-up" />
      <p class="muted">
        {{ store.loadMode === 'bill'
            ? 'Enter your monthly consumption above to see your sizing, costs, and wiring.'
            : 'Add at least one load above to see your sizing, costs, and wiring.' }}
      </p>
    </div>
  </div>
</template>

<script setup lang="ts">
import Accordion from 'primevue/accordion'
import AccordionPanel from 'primevue/accordionpanel'
import AccordionHeader from 'primevue/accordionheader'
import AccordionContent from 'primevue/accordioncontent'
import Tabs from 'primevue/tabs'
import TabList from 'primevue/tablist'
import Tab from 'primevue/tab'
import TabPanels from 'primevue/tabpanels'
import TabPanel from 'primevue/tabpanel'
import Select from 'primevue/select'
import SelectButton from 'primevue/selectbutton'
import InputNumber from 'primevue/inputnumber'
import Message from 'primevue/message'
import { ref, computed, watch } from 'vue'
import LoadBuilder from '~/components/load-builder/LoadBuilder.vue'
import BillInput from '~/components/load-builder/BillInput.vue'
import GridTieConfig from '~/components/calculator/GridTieConfig.vue'
import ExistingSystemForm from '~/components/calculator/ExistingSystemForm.vue'
import SystemCheckResults from '~/components/calculator/SystemCheckResults.vue'
import ResultsView from '~/components/calculator/ResultsView.vue'
import { usePlanStore } from '~/stores/plan'
import regionsData from '~/content/regions.json'

useHead({ title: 'Calculator — SolarCalc PH' })

interface Region { id: string; name: string; psh: number; ambientTempC: number }
const regions = regionsData as Region[]

const store = usePlanStore()
const selectedRegion = ref(store.regionId)

const calcModes = [
  { label: 'Plan new system', value: 'plan' },
  { label: 'Check my setup',  value: 'check' },
]
const modeHelp = computed(() =>
  store.calcMode === 'check'
    ? "Enter what you already own and we'll tell you if it's sufficient for your loads."
    : 'Build a load list and we\'ll recommend a system you can buy.',
)

const systemTypes = [
  { label: 'Off-grid', value: 'off-grid' },
  { label: 'Hybrid',   value: 'hybrid' },
  { label: 'Grid-tie', value: 'grid-tie' },
]

const chemistryOptions = [
  { label: 'LiFePO4 (LFP)', value: 'LiFePO4' },
  { label: 'AGM',           value: 'AGM' },
  { label: 'GEL',           value: 'GEL' },
  { label: 'Flooded (FLA)', value: 'FLA' },
]

const systemHelp = computed(() => {
  switch (store.systemType) {
    case 'off-grid':
      return 'Fully independent of the grid. Battery is mandatory and sized for full autonomy.'
    case 'hybrid':
      return 'Solar + battery + grid. Battery is sized smaller (default 0.5 day) since the grid backs up the rest.'
    case 'grid-tie':
      return 'No battery. Solar offsets daytime consumption; excess is exported via net-metering. Inverter is sized to the PV array.'
  }
  return ''
})

function onRegionChange() {
  const r = regions.find(x => x.id === selectedRegion.value)
  if (r) store.setRegion(r.id, r.psh)
}

// Persist on any state change
watch(
  () => store.$state,
  () => store.persist(),
  { deep: true },
)
</script>

<style scoped>
.form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; }
.form-field { display: flex; flex-direction: column; gap: 6px; }
.form-field.full { grid-column: 1 / -1; }
.form-field label { font-size: 12px; text-transform: uppercase; color: var(--solar-muted); letter-spacing: 0.05em; }
.form-field small { font-size: 11px; }
.section-label { font-size: 12px; text-transform: uppercase; color: var(--solar-muted); letter-spacing: 0.05em; display: block; margin-top: 12px; margin-bottom: 6px; }
.system-help { font-size: 12px; margin: 8px 0 0; }
.empty-results { text-align: center; padding: 32px 16px; }
.empty-results i { font-size: 28px; color: var(--solar-yellow); display: block; margin-bottom: 8px; }
</style>
