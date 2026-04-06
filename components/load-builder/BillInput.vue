<template>
  <div>
    <p class="muted help">
      Enter your monthly electric bill (Meralco or your local DU). We'll size your solar
      system to offset your typical consumption. Switch entry mode if you only know the peso amount.
    </p>

    <div class="form-grid">
      <div class="form-field">
        <label>Provider</label>
        <Select
          v-model="store.billProviderId"
          :options="providers"
          option-label="name"
          option-value="id"
          @change="onProviderChange"
        />
      </div>

      <div class="form-field">
        <label>Tariff (₱/kWh)</label>
        <InputNumber
          :model-value="store.billTariffPhpPerKwh"
          :min="1" :max="30" :step="0.1" :max-fraction-digits="2"
          @update:model-value="(v) => store.setBillTariff(Number(v ?? 12))"
        />
        <small class="muted">Estimate; varies by month and tier</small>
      </div>

      <div class="form-field full">
        <label>Entry mode</label>
        <SelectButton
          :model-value="store.billEntryMode"
          :options="entryModes" option-label="label" option-value="value"
          @update:model-value="(v) => v && (store.billEntryMode = v as 'kwh'|'php')"
        />
      </div>

      <div v-if="store.billEntryMode === 'kwh'" class="form-field">
        <label>Monthly consumption (kWh)</label>
        <InputNumber
          :model-value="store.billMonthlyKwh"
          :min="0" :max="5000" :step="10"
          @update:model-value="(v) => store.setBillKwh(Number(v ?? 0))"
        />
      </div>
      <div v-else class="form-field">
        <label>Monthly bill (₱)</label>
        <InputNumber
          :model-value="store.billMonthlyPhp"
          :min="0" :max="200000" :step="100"
          mode="currency" currency="PHP" locale="en-PH"
          @update:model-value="(v) => store.setBillPhp(Number(v ?? 0))"
        />
      </div>

      <div class="form-field">
        <label>Estimated peak load (W) — optional</label>
        <InputNumber
          :model-value="store.billEstimatedPeakLoadW ?? 0"
          :min="0" :max="50000" :step="100"
          @update:model-value="(v) => store.billEstimatedPeakLoadW = (v ? Number(v) : null)"
        />
        <small class="muted">Leave 0 to auto-estimate from your daily usage</small>
      </div>
    </div>

    <div class="bill-summary">
      <div class="bill-card">
        <div class="bill-label">Monthly</div>
        <div class="bill-value">{{ store.billMonthlyKwh.toLocaleString('en-PH') }} <span>kWh</span></div>
        <div class="muted">≈ ₱{{ store.billMonthlyPhp.toLocaleString('en-PH') }}</div>
      </div>
      <div class="bill-card">
        <div class="bill-label">Daily</div>
        <div class="bill-value">{{ Math.round(dailyWh).toLocaleString('en-PH') }} <span>Wh</span></div>
        <div class="muted">{{ (dailyWh / 1000).toFixed(1) }} kWh / day</div>
      </div>
      <div class="bill-card">
        <div class="bill-label">Annual cost</div>
        <div class="bill-value">₱{{ (store.billMonthlyPhp * 12).toLocaleString('en-PH') }}</div>
        <div class="muted">if you stay on grid</div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import Select from 'primevue/select'
import SelectButton from 'primevue/selectbutton'
import InputNumber from 'primevue/inputnumber'
import { computed } from 'vue'
import { usePlanStore } from '~/stores/plan'
import tariffs from '~/content/tariffs.json'

interface Provider { id: string; name: string; phpPerKwh: number; note?: string }
const providers = tariffs.providers as Provider[]

const store = usePlanStore()

const entryModes = [
  { label: 'kWh', value: 'kwh' },
  { label: 'PHP', value: 'php' },
]

function onProviderChange() {
  const p = providers.find(x => x.id === store.billProviderId)
  if (p) store.setBillTariff(p.phpPerKwh)
}

const dailyWh = computed(() => (store.billMonthlyKwh * 1000) / 30)
</script>

<style scoped>
.help { margin-top: 0; }
.form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 14px; }
.form-field { display: flex; flex-direction: column; gap: 6px; }
.form-field.full { grid-column: 1 / -1; }
.form-field label { font-size: 12px; text-transform: uppercase; color: var(--solar-muted); letter-spacing: 0.05em; }
.form-field small { font-size: 11px; }
.bill-summary {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(140px, 1fr));
  gap: 10px;
  margin-top: 16px;
}
.bill-card {
  background: rgba(15, 23, 42, 0.6);
  border: 1px solid var(--solar-border);
  border-radius: 10px;
  padding: 12px;
}
.bill-label { font-size: 11px; text-transform: uppercase; color: var(--solar-muted); letter-spacing: 0.05em; }
.bill-value { font-size: 20px; font-weight: 700; margin: 4px 0; }
.bill-value span { font-size: 12px; color: var(--solar-muted); font-weight: 400; }
</style>
