<template>
  <div class="card">
    <h2><i class="pi pi-cog" /> My current setup</h2>
    <p class="muted" style="margin-top: 0;">
      Tell us what you already own — we'll compare it to your loads and tell you if it's
      sufficient or where the gaps are. Use the catalog dropdowns to auto-fill, or type values directly.
    </p>

    <h3 class="sub">Panels</h3>
    <div class="form-grid">
      <div class="form-field full">
        <label>Pick from catalog (optional)</label>
        <Select
          :model-value="null"
          :options="panelOptions" option-label="label" option-value="value"
          placeholder="Auto-fill from a known model"
          show-clear filter
          @update:model-value="onPickPanel"
        />
      </div>
      <div class="form-field">
        <label>Panel wattage (W)</label>
        <InputNumber
          fluid
          :model-value="store.existPanelWp" :min="10" :max="800" :step="10"
          @update:model-value="(v) => store.existPanelWp = Number(v ?? 0)"
        />
      </div>
      <div class="form-field">
        <label>How many panels?</label>
        <InputNumber
          fluid
          :model-value="store.existPanelCount" :min="1" :max="200"
          show-buttons button-layout="horizontal"
          increment-button-icon="pi pi-plus"
          decrement-button-icon="pi pi-minus"
          @update:model-value="(v) => store.existPanelCount = Number(v ?? 1)"
        />
      </div>
      <div class="form-field stat">
        <label>Total array</label>
        <div class="stat-value">{{ ((store.existPanelWp * store.existPanelCount) / 1000).toFixed(2) }} <span>kWp</span></div>
      </div>
    </div>

    <template v-if="showBattery">
      <h3 class="sub">Battery bank</h3>
      <div class="form-grid">
        <div class="form-field full">
          <label>Pick from catalog (optional)</label>
          <Select
            :model-value="null"
            :options="batteryOptions" option-label="label" option-value="value"
            placeholder="Auto-fill from a known model"
            show-clear filter
            @update:model-value="onPickBattery"
          />
        </div>
        <div class="form-field">
          <label>Capacity (Ah)</label>
          <InputNumber
            fluid
            :model-value="store.existBatteryAh" :min="1" :max="2000"
            @update:model-value="(v) => store.existBatteryAh = Number(v ?? 0)"
          />
        </div>
        <div class="form-field">
          <label>Voltage</label>
          <SelectButton
            :model-value="store.existBatteryV"
            :options="[12, 24, 48]"
            @update:model-value="(v) => v && (store.existBatteryV = v as 12|24|48)"
          />
        </div>
        <div class="form-field">
          <label>Chemistry</label>
          <Select
            :model-value="store.existBatteryChemistry"
            :options="chemistryOptions"
            option-label="label"
            option-value="value"
            @update:model-value="(v) => v && (store.existBatteryChemistry = v as any)"
          />
        </div>
        <div class="form-field">
          <label>How many batteries?</label>
          <InputNumber
            fluid
            :model-value="store.existBatteryCount" :min="1" :max="50"
            show-buttons button-layout="horizontal"
            increment-button-icon="pi pi-plus"
            decrement-button-icon="pi pi-minus"
            @update:model-value="(v) => store.existBatteryCount = Number(v ?? 1)"
          />
        </div>
        <div class="form-field stat">
          <label>Total bank</label>
          <div class="stat-value">{{ totalBatteryWh.toLocaleString('en-PH') }} <span>Wh</span></div>
        </div>
      </div>

      <template v-if="showSeparateCc">
        <h3 class="sub">Charge controller</h3>
        <div class="form-grid">
          <div class="form-field full">
            <label>Pick from catalog (optional)</label>
            <Select
              :model-value="null"
              :options="ccOptions" option-label="label" option-value="value"
              placeholder="Auto-fill from a known model"
              show-clear filter
              @update:model-value="onPickCc"
            />
          </div>
          <div class="form-field">
            <label>Current rating (A)</label>
            <InputNumber
              fluid
              :model-value="store.existCcAmps" :min="1" :max="200"
              @update:model-value="(v) => store.existCcAmps = Number(v ?? 0)"
            />
          </div>
          <div class="form-field">
            <label>Type</label>
            <SelectButton
              :model-value="store.existCcType"
              :options="['MPPT', 'PWM']"
              @update:model-value="(v) => v && (store.existCcType = v as any)"
            />
          </div>
        </div>
      </template>
    </template>

    <h3 class="sub">Inverter</h3>
    <div class="form-grid">
      <div class="form-field full">
        <label>Pick from catalog (optional)</label>
        <Select
          :model-value="null"
          :options="inverterOptions" option-label="label" option-value="value"
          placeholder="Auto-fill from a known model"
          show-clear filter
          @update:model-value="onPickInverter"
        />
      </div>
      <div class="form-field full">
        <label>Inverter type</label>
        <SelectButton
          :model-value="store.existInverterType"
          :options="inverterTypes" option-label="label" option-value="value"
          @update:model-value="(v) => v && (store.existInverterType = v as any)"
        />
      </div>
      <div class="form-field">
        <label>Continuous (W)</label>
        <InputNumber
          fluid
          :model-value="store.existInverterContW" :min="50" :max="50000" :step="100"
          @update:model-value="(v) => store.existInverterContW = Number(v ?? 0)"
        />
      </div>
      <div class="form-field">
        <label>Surge (W)</label>
        <InputNumber
          fluid
          :model-value="store.existInverterSurgeW" :min="50" :max="100000" :step="100"
          @update:model-value="(v) => store.existInverterSurgeW = Number(v ?? 0)"
        />
      </div>

      <template v-if="hasBuiltInMppt">
        <div class="form-field full">
          <small class="muted">
            Hybrid and grid-tie inverters include MPPT charging built-in, so you don't need a
            separate charge controller. Enter the inverter's max PV input rating below.
          </small>
        </div>
        <div class="form-field">
          <label>Max PV input (W)</label>
          <InputNumber
            fluid
            :model-value="store.existInverterMaxPvW" :min="100" :max="50000" :step="100"
            @update:model-value="(v) => store.existInverterMaxPvW = Number(v ?? 0)"
          />
        </div>
        <div class="form-field">
          <label>Max PV input current (A)</label>
          <InputNumber
            fluid
            :model-value="store.existInverterMaxPvA" :min="1" :max="200"
            @update:model-value="(v) => store.existInverterMaxPvA = Number(v ?? 0)"
          />
        </div>
      </template>
    </div>
  </div>
</template>

<script setup lang="ts">
import Select from 'primevue/select'
import SelectButton from 'primevue/selectbutton'
import InputNumber from 'primevue/inputnumber'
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
    label: `${p.brand} ${p.model} — ${p.specs.wp}W`,
    value: p.id,
  })),
)
const batteryOptions = computed(() =>
  PRODUCTS.filter(p => p.type === 'battery').map(p => ({
    label: `${p.brand} ${p.model} — ${p.specs.voltage}V ${p.specs.ah}Ah ${p.specs.chemistry}`,
    value: p.id,
  })),
)
const ccOptions = computed(() =>
  PRODUCTS.filter(p => p.type === 'charge-controller').map(p => ({
    label: `${p.brand} ${p.model} — ${p.specs.amps}A ${p.specs.type}`,
    value: p.id,
  })),
)
const inverterOptions = computed(() =>
  PRODUCTS.filter(p => p.type === 'inverter').map(p => ({
    label: `${p.brand} ${p.model} — ${p.specs.watts}W ${p.specs.type}`,
    value: p.id,
  })),
)

function onPickPanel(id: string | null) {
  if (!id) return
  const p = PRODUCTS.find(x => x.id === id)
  if (p) store.existPanelWp = Number(p.specs.wp)
}
function onPickBattery(id: string | null) {
  if (!id) return
  const p = PRODUCTS.find(x => x.id === id)
  if (!p) return
  store.existBatteryAh = Number(p.specs.ah)
  // Snap 51.2V LFP to the 48V option for sizing
  const v = Number(p.specs.voltage)
  store.existBatteryV = (v >= 48 ? 48 : v >= 24 ? 24 : 12) as 12 | 24 | 48
  store.existBatteryChemistry = p.specs.chemistry as any
}
function onPickCc(id: string | null) {
  if (!id) return
  const p = PRODUCTS.find(x => x.id === id)
  if (!p) return
  store.existCcAmps = Number(p.specs.amps)
  store.existCcType = (p.specs.type === 'PWM' ? 'PWM' : 'MPPT')
}
function onPickInverter(id: string | null) {
  if (!id) return
  const p = PRODUCTS.find(x => x.id === id)
  if (!p) return
  store.existInverterContW = Number(p.specs.watts)
  store.existInverterSurgeW = Number(p.specs.surgeWatts ?? p.specs.watts * 2)
  const t = String(p.specs.type ?? '')
  if (/grid/.test(t)) store.existInverterType = 'grid-tie'
  else if (/hybrid/.test(t)) store.existInverterType = 'hybrid'
  else store.existInverterType = 'standard'
  // Reasonable PV-input default for all-in-one inverters: ~1.3× continuous AC rating
  if (store.existInverterType !== 'standard') {
    store.existInverterMaxPvW = Math.round(Number(p.specs.watts) * 1.3 / 100) * 100
  }
}

const inverterTypes = [
  { label: 'Standard',  value: 'standard' },
  { label: 'Hybrid',    value: 'hybrid' },
  { label: 'Grid-tie',  value: 'grid-tie' },
]

const chemistryOptions = [
  { label: 'LiFePO4 (LFP)', value: 'LiFePO4' },
  { label: 'AGM',           value: 'AGM' },
  { label: 'GEL',           value: 'GEL' },
  { label: 'Flooded (FLA)', value: 'FLA' },
]

// Visibility flags
const hasBuiltInMppt = computed(
  () => store.existInverterType === 'hybrid' || store.existInverterType === 'grid-tie',
)
// Battery section: hidden for grid-tie systems (no battery at all)
const showBattery = computed(() => store.systemType !== 'grid-tie')
// Separate CC: only shown when the inverter doesn't have built-in MPPT
const showSeparateCc = computed(() => !hasBuiltInMppt.value)

const totalBatteryWh = computed(
  () => store.existBatteryAh * store.existBatteryV * store.existBatteryCount,
)
</script>

<style scoped>
.sub { margin: 18px 0 8px; font-size: 13px; text-transform: uppercase; color: var(--solar-yellow); letter-spacing: 0.05em; }
.form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 14px; }
.form-field { display: flex; flex-direction: column; gap: 6px; }
.form-field.full { grid-column: 1 / -1; }
.form-field label { font-size: 11px; text-transform: uppercase; color: var(--solar-muted); letter-spacing: 0.05em; }
.form-field.stat { background: rgba(15, 23, 42, 0.6); border: 1px solid var(--solar-border); border-radius: 10px; padding: 10px 12px; }
.stat-value { font-size: 20px; font-weight: 700; }
.stat-value span { font-size: 12px; color: var(--solar-muted); font-weight: 400; }
</style>
