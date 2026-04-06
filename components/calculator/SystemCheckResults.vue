<template>
  <div>
    <div class="card">
      <h2>
        <i class="pi pi-check-circle" />
        System Check
        <span class="overall-chip" :class="`status-${plan.check?.overall}`">
          {{ overallLabel }}
        </span>
      </h2>
      <p class="muted" style="margin-top: 0;">
        Comparing your existing setup against your daily loads ({{ Math.round(plan.sizing.dailyWh) }} Wh/day,
        {{ plan.sizing.monthlyKwh.toFixed(1) }} kWh/month).
      </p>
    </div>

    <div class="card">
      <h2><i class="pi pi-list-check" /> Component breakdown</h2>
      <ul class="check-list">
        <li v-for="row in plan.check!.rows" :key="row.id" class="check-row" :class="`status-${row.status}`">
          <div class="check-icon">
            <i :class="iconFor(row.status)" />
          </div>
          <div class="check-body">
            <div class="check-head">
              <span class="check-label">{{ row.label }}</span>
              <span class="check-margin" :class="`status-${row.status}`">
                {{ row.marginPct >= 0 ? '+' : '' }}{{ row.marginPct }}%
              </span>
            </div>
            <div class="check-numbers">
              <strong>{{ row.have.toLocaleString('en-PH') }} {{ row.unit }}</strong>
              <span class="muted">/ needs {{ row.needed.toLocaleString('en-PH') }} {{ row.unit }}</span>
            </div>
            <div class="check-message muted">{{ row.message }}</div>
          </div>
        </li>
      </ul>
    </div>

    <WiringTopology :plan="plan" />

    <div class="card">
      <h2><i class="pi pi-bolt" /> What the engine recommends</h2>
      <p class="muted" style="margin-top: 0;">
        For reference — this is the system the calculator would recommend for your loads if you were starting fresh.
      </p>
      <div class="stat-grid">
        <div class="stat">
          <div class="label">PV array</div>
          <div class="value">{{ (s.pv.wp / 1000).toFixed(2) }}<span class="unit">kWp</span></div>
        </div>
        <div v-if="s.battery.required" class="stat">
          <div class="label">Battery bank</div>
          <div class="value">{{ Math.round(s.battery.wh).toLocaleString('en-PH') }}<span class="unit">Wh</span></div>
        </div>
        <div v-if="s.chargeController.required && !hasBuiltInMppt" class="stat">
          <div class="label">Charge controller</div>
          <div class="value">
            <template v-if="s.chargeController.count > 1">
              {{ s.chargeController.count }}<span class="unit">× {{ s.chargeController.perUnitAmps }}A {{ s.chargeController.type }}</span>
            </template>
            <template v-else>
              {{ s.chargeController.perUnitAmps }}<span class="unit">A {{ s.chargeController.type }}</span>
            </template>
          </div>
        </div>
        <div class="stat">
          <div class="label">{{ inverterRecommendLabel }}</div>
          <div class="value">{{ s.inverter.continuousW }}<span class="unit">W ({{ s.inverter.surgeW }}W surge)</span></div>
          <div v-if="hasBuiltInMppt" class="muted cc-note">
            Built-in MPPT covers the array — no separate charge controller needed.
          </div>
        </div>
      </div>
    </div>

    <div class="card">
      <h2><i class="pi pi-download" /> Download check</h2>
      <div class="export-row">
        <Button label="CSV" icon="pi pi-file" outlined @click="exporter.downloadCsv(plan)" />
        <Button label="TXT" icon="pi pi-file-edit" outlined @click="exporter.downloadTxt(plan)" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import Button from 'primevue/button'
import { computed } from 'vue'
import type { PlanResult, CheckStatus } from '~/utils/types'
import { useExport } from '~/composables/useExport'
import WiringTopology from '~/components/calculator/WiringTopology.vue'

const props = defineProps<{ plan: PlanResult }>()
const s = computed(() => props.plan.sizing)
const exporter = useExport()

const overallLabel = computed(() => {
  switch (props.plan.check?.overall) {
    case 'pass':  return 'Sufficient'
    case 'tight': return 'Tight'
    case 'fail':  return 'Insufficient'
    default:      return ''
  }
})

function iconFor(status: CheckStatus): string {
  switch (status) {
    case 'pass':  return 'pi pi-check-circle'
    case 'tight': return 'pi pi-exclamation-triangle'
    case 'fail':  return 'pi pi-times-circle'
    default:      return 'pi pi-minus-circle'
  }
}

// Detect whether the user's existing inverter has built-in MPPT (hybrid /
// grid-tie all-in-ones). If so, hide the standalone CC stat in the engine
// recommends panel and label the inverter accordingly.
const hasBuiltInMppt = computed(() => {
  const t = props.plan.input.existing?.inverter.type
  return t === 'hybrid' || t === 'grid-tie'
})
const inverterRecommendLabel = computed(() => {
  const t = props.plan.sizing.inverter.type
  if (hasBuiltInMppt.value) return 'Inverter (with built-in MPPT)'
  if (t === 'hybrid')   return 'Hybrid inverter'
  if (t === 'grid-tie') return 'Grid-tie inverter'
  return 'Inverter'
})
</script>

<style scoped>
.overall-chip {
  margin-left: auto;
  padding: 4px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.05em;
  border: 1px solid;
}
.overall-chip.status-pass  { background: rgba(16, 185, 129, 0.15); color: #10b981; border-color: rgba(16, 185, 129, 0.4); }
.overall-chip.status-tight { background: rgba(245, 158, 11, 0.15); color: #f59e0b; border-color: rgba(245, 158, 11, 0.4); }
.overall-chip.status-fail  { background: rgba(239, 68, 68, 0.15);  color: #ef4444; border-color: rgba(239, 68, 68, 0.4); }

.check-list { list-style: none; padding: 0; margin: 0; }
.check-row {
  display: flex; gap: 12px;
  padding: 12px 0;
  border-bottom: 1px solid var(--solar-border);
}
.check-row:last-child { border-bottom: none; }
.check-icon { font-size: 22px; flex-shrink: 0; }
.check-row.status-pass  .check-icon { color: #10b981; }
.check-row.status-tight .check-icon { color: #f59e0b; }
.check-row.status-fail  .check-icon { color: #ef4444; }
.check-body { flex: 1; min-width: 0; }
.check-head { display: flex; justify-content: space-between; align-items: center; gap: 12px; }
.check-label { font-weight: 600; }
.check-margin { font-size: 13px; font-weight: 700; padding: 2px 8px; border-radius: 999px; }
.check-margin.status-pass  { background: rgba(16, 185, 129, 0.15); color: #10b981; }
.check-margin.status-tight { background: rgba(245, 158, 11, 0.15); color: #f59e0b; }
.check-margin.status-fail  { background: rgba(239, 68, 68, 0.15);  color: #ef4444; }
.check-numbers { font-size: 14px; margin: 4px 0; }
.check-message { font-size: 12px; line-height: 1.4; }
.export-row { display: flex; gap: 8px; flex-wrap: wrap; }
.cc-note { font-size: 11px; line-height: 1.3; margin-top: 4px; }
</style>
