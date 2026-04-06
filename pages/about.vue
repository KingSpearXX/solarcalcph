<template>
  <div>
    <div class="card">
      <h2><i class="pi pi-info-circle" /> About SolarCalc PH</h2>
      <p>
        A free, open, mobile-first solar calculator built for home users, DIYers, students, and small businesses
        in the Philippines. Sizes off-grid systems based on your daily loads, location (PSH), and battery chemistry.
      </p>
      <p>
        No accounts. No tracking. All data stays on your device. Install it from your browser to use offline.
      </p>
    </div>

    <div class="card">
      <h2><i class="pi pi-list" /> What it does</h2>
      <ul>
        <li>Builds a daily energy budget from a library of common appliances</li>
        <li>Sizes battery, PV array, charge controller, and inverter</li>
        <li>Recommends wire gauges with voltage drop calculations</li>
        <li>Suggests fuses, breakers, SPDs, and grounding (NEC/PEC-style rules)</li>
        <li>Auto-generates an SVG wiring diagram from your numbers</li>
        <li>Shows curated PHP product estimates with links to verify</li>
        <li>Exports your plan as CSV, TXT, or SVG</li>
      </ul>
    </div>

    <div class="card">
      <h2><i class="pi pi-shield" /> Disclaimer</h2>
      <p class="muted">{{ disclaimers.results }}</p>
      <p class="muted">{{ disclaimers.pricing }}</p>
      <p class="muted">{{ disclaimers.safety }}</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import disclaimers from '~/content/disclaimers.json'
useHead({ title: 'About — SolarCalc PH' })
</script>
