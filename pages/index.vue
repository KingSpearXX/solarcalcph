<template>
  <div>
    <section class="card hero">
      <div class="hero-row">
        <i class="pi pi-sun hero-icon" />
        <div>
          <h2>Plan your off-grid solar in minutes</h2>
          <p class="muted">Free, mobile-first solar sizing for the Philippines. No signup. Works offline once installed.</p>
        </div>
      </div>
      <div class="cta-row">
        <NuxtLink to="/calculator">
          <Button label="Start Calculator" icon="pi pi-bolt" severity="warn" />
        </NuxtLink>
        <NuxtLink to="/appliances">
          <Button label="Browse Appliances" icon="pi pi-list" severity="secondary" outlined />
        </NuxtLink>
      </div>
    </section>

    <div class="feature-grid">
      <div class="card feature">
        <i class="pi pi-bolt" />
        <h3>Tiered calculator</h3>
        <p class="muted">Start simple. Open Advanced for DoD, derating, autonomy days, and wire sizing.</p>
      </div>
      <div class="card feature">
        <i class="pi pi-shopping-bag" />
        <h3>PH-priced catalog</h3>
        <p class="muted">Curated panels, batteries, controllers, inverters with PHP estimates and source links.</p>
      </div>
      <div class="card feature">
        <i class="pi pi-share-alt" />
        <h3>Wiring + safety</h3>
        <p class="muted">Auto-generated SVG diagram and rule-based fuse / breaker / SPD recommendations.</p>
      </div>
      <div class="card feature">
        <i class="pi pi-download" />
        <h3>Export anywhere</h3>
        <p class="muted">Download your plan as CSV or TXT. Install as a PWA for offline use.</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import Button from 'primevue/button'
useHead({ title: 'Solar Calculator PH — Off-grid sizing made easy' })
</script>

<style scoped>
.hero { background: linear-gradient(135deg, rgba(245,158,11,0.18), rgba(14,165,233,0.12)); }
.hero-row { display: flex; gap: 16px; align-items: flex-start; }
.hero-icon { font-size: 36px; color: var(--solar-yellow); flex-shrink: 0; }
.hero h2 { margin: 0 0 6px; font-size: 22px; }
.cta-row { display: flex; gap: 10px; margin-top: 16px; flex-wrap: wrap; }
.feature-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 12px; }
.feature i { font-size: 22px; color: var(--solar-yellow); }
.feature h3 { margin: 8px 0 4px; font-size: 15px; }
</style>
