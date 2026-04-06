<template>
  <Dialog
    :visible="visible"
    modal
    header="Add custom appliance"
    :style="{ width: '90vw', maxWidth: '420px' }"
    @update:visible="(v) => emit('update:visible', v)"
  >
    <div class="custom-form">
      <div class="form-field">
        <label>Name</label>
        <InputText v-model="name" placeholder="e.g. Garage door opener" autofocus />
      </div>
      <div class="form-row">
        <div class="form-field">
          <label>Wattage (W)</label>
          <InputNumber v-model="watts" :min="1" :max="20000" />
        </div>
        <div class="form-field">
          <label>Surge factor</label>
          <InputNumber v-model="surgeFactor" :min="1" :max="10" :step="0.5" :max-fraction-digits="1" />
        </div>
      </div>
      <div class="form-field">
        <label>Hours per day</label>
        <InputNumber v-model="hoursPerDay" :min="0" :max="24" :step="0.5" :max-fraction-digits="1" />
      </div>
      <small class="muted">
        Surge factor: 1 for resistive (LEDs, kettles), 2–3 for fans/fridges, 3–4 for motors and compressors.
      </small>
    </div>
    <template #footer>
      <Button label="Cancel" text @click="cancel" />
      <Button label="Add" icon="pi pi-plus" severity="warn" :disabled="!canSubmit" @click="submit" />
    </template>
  </Dialog>
</template>

<script setup lang="ts">
import Dialog from 'primevue/dialog'
import InputText from 'primevue/inputtext'
import InputNumber from 'primevue/inputnumber'
import Button from 'primevue/button'
import { ref, computed, watch } from 'vue'

const props = defineProps<{ visible: boolean }>()
const emit = defineEmits<{
  (e: 'update:visible', v: boolean): void
  (e: 'add', payload: { id: string; name: string; watts: number; surgeFactor: number; hoursPerDay: number }): void
}>()

const name = ref('')
const watts = ref<number>(100)
const surgeFactor = ref<number>(1)
const hoursPerDay = ref<number>(2)

watch(() => props.visible, v => {
  if (v) {
    name.value = ''
    watts.value = 100
    surgeFactor.value = 1
    hoursPerDay.value = 2
  }
})

const canSubmit = computed(() =>
  name.value.trim().length > 0 && watts.value > 0 && hoursPerDay.value >= 0,
)

function cancel() {
  emit('update:visible', false)
}

function submit() {
  if (!canSubmit.value) return
  emit('add', {
    id: `custom-${Date.now()}`,
    name: name.value.trim(),
    watts: watts.value,
    surgeFactor: surgeFactor.value,
    hoursPerDay: hoursPerDay.value,
  })
  emit('update:visible', false)
}
</script>

<style scoped>
.custom-form { display: flex; flex-direction: column; gap: 14px; }
.form-row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
.form-field { display: flex; flex-direction: column; gap: 6px; }
.form-field label { font-size: 11px; text-transform: uppercase; color: var(--solar-muted); letter-spacing: 0.05em; }
</style>
