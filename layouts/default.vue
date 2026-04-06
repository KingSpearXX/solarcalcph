<template>
  <div>
    <header class="app-header">
      <NuxtLink to="/" style="display: flex; align-items: center; gap: 10px; color: inherit;">
        <i class="pi pi-sun" style="color: var(--solar-yellow); font-size: 22px;" />
        <h1>Solar<span class="accent">Calc</span> PH</h1>
      </NuxtLink>
    </header>

    <nav class="bottom-nav">
      <NuxtLink to="/"><i class="pi pi-home" /><span>Home</span></NuxtLink>
      <NuxtLink to="/calculator"><i class="pi pi-calculator" /><span>Calculator</span></NuxtLink>
      <NuxtLink to="/appliances"><i class="pi pi-list" /><span>Appliances</span></NuxtLink>
      <NuxtLink to="/catalog"><i class="pi pi-shopping-bag" /><span>Catalog</span></NuxtLink>
      <NuxtLink to="/about"><i class="pi pi-info-circle" /><span>About</span></NuxtLink>
    </nav>

    <main class="app-shell">
      <slot />
    </main>
  </div>
</template>
