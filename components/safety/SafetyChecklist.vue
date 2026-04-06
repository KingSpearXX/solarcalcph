<template>
  <ul class="safety-list">
    <li v-for="r in plan.safety" :key="r.id">
      <div class="safety-row">
        <i class="pi pi-shield" />
        <div class="safety-body">
          <div class="safety-label">
            {{ r.label }}
            <span v-if="r.rating !== null" class="chip">{{ r.rating }} {{ r.unit }}</span>
            <span v-else class="chip-soft">recommended</span>
          </div>
          <div class="safety-rationale muted">{{ r.rationale }}</div>
        </div>
      </div>
    </li>
  </ul>
</template>

<script setup lang="ts">
import type { PlanResult } from '~/utils/types'
defineProps<{ plan: PlanResult }>()
</script>

<style scoped>
.safety-list { list-style: none; padding: 0; margin: 0; }
.safety-list li { padding: 10px 0; border-bottom: 1px solid var(--solar-border); }
.safety-list li:last-child { border-bottom: none; }
.safety-row { display: flex; gap: 12px; align-items: flex-start; }
.safety-row i { color: var(--solar-yellow); font-size: 18px; margin-top: 2px; }
.safety-body { flex: 1; }
.safety-label { font-weight: 600; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.safety-rationale { font-size: 12px; margin-top: 4px; line-height: 1.4; }
.chip-soft {
  display: inline-flex; padding: 2px 8px; border-radius: 999px; font-size: 11px;
  background: rgba(148, 163, 184, 0.15); color: var(--solar-muted);
  border: 1px solid var(--solar-border);
}
</style>
