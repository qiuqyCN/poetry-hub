<script setup lang="ts">
defineProps<{
  kicker: string
  title: string
  description?: string
}>()
</script>

<template>
  <div class="mx-auto w-full max-w-md">
    <header class="text-center">
      <p class="eyebrow">
        {{ kicker }}
      </p>
      <h1 class="mt-3 font-serif text-3xl font-semibold tracking-[0.14em] text-foreground">
        {{ title }}
      </h1>
      <p v-if="description" class="mt-3 font-sans text-sm leading-6 text-muted-foreground">
        {{ description }}
      </p>
    </header>

    <div class="relative mt-8 overflow-hidden rounded-2xl border border-border bg-card p-6 shadow-paper md:p-8">
      <span class="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full border border-primary/10" />
      <span class="pointer-events-none absolute -bottom-14 -left-12 h-36 w-36 rounded-full border border-pine/10" />
      <div class="relative">
        <slot />
      </div>
    </div>

    <div class="mt-6 text-center font-sans text-xs leading-6 text-muted-foreground">
      <slot name="footer" />
    </div>
  </div>
</template>
