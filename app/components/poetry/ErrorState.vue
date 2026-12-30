<script setup lang="ts">
import { RefreshCw } from '@lucide/vue'

defineProps<{
  title?: string
  description?: string
}>()

const { t } = useI18n()

const emit = defineEmits<{ retry: [] }>()
</script>

<template>
  <div class="flex flex-col items-center justify-center rounded-2xl border border-border bg-card/80 px-6 py-16 text-center">
    <span class="flex h-12 w-12 items-center justify-center rounded-full border border-primary/30 bg-accent/60 font-serif text-lg text-primary">
      憾
    </span>
    <p class="mt-5 font-serif text-lg tracking-[0.06em] text-foreground/85">
      {{ title ?? t('common.loadError') }}
    </p>
    <p class="mt-2 max-w-sm font-sans text-sm leading-6 text-muted-foreground">
      {{ description ?? t('common.loadErrorDesc') }}
    </p>
    <button
      type="button"
      class="mt-7 inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 font-sans text-sm text-primary-foreground transition-colors hover:bg-vermilion-deep"
      @click="emit('retry')"
    >
      <RefreshCw class="h-3.5 w-3.5" />
      {{ t('common.retry') }}
    </button>
  </div>
</template>
