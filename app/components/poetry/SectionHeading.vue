<script setup lang="ts">
import { ArrowRight } from '@lucide/vue'

defineProps<{
  title: string
  kicker?: string
  moreTo?: string
  moreLabel?: string
}>()

const { t } = useI18n()
</script>

<template>
  <div class="mb-6 flex items-end justify-between gap-4">
    <div class="flex items-center gap-3">
      <span class="h-6 w-1 rounded-full bg-primary" />
      <div>
        <p v-if="kicker" class="eyebrow mb-1.5 leading-none">
          {{ kicker }}
        </p>
        <h2 class="font-serif text-xl font-semibold tracking-[0.14em] text-foreground md:text-[22px]">
          {{ title }}
        </h2>
      </div>
    </div>
    <NuxtLink
      v-if="moreTo"
      :to="moreTo"
      class="group inline-flex shrink-0 items-center gap-1 font-sans text-xs text-muted-foreground transition-colors hover:text-primary"
    >
      {{ moreLabel ?? t('common.viewAll') }}
      <ArrowRight class="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
    </NuxtLink>
  </div>
</template>
