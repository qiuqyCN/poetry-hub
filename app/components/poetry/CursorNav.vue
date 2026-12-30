<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'

defineProps<{
  hasPrev: boolean
  hasNext: boolean
  disabled?: boolean
}>()

const { t } = useI18n()

const emit = defineEmits<{ prev: []; next: [] }>()
</script>

<template>
  <div class="mt-10 flex items-center justify-center gap-3">
    <button
      type="button"
      class="inline-flex items-center gap-1 rounded-full border border-border bg-card/60 px-5 py-2 font-sans text-sm text-foreground/80 transition-colors hover:border-primary/40 hover:text-primary disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-border disabled:hover:text-foreground/80"
      :disabled="!hasPrev || disabled"
      @click="emit('prev')"
    >
      <ChevronRight class="h-4 w-4 rotate-180" />
      {{ t('common.prev') }}
    </button>
    <button
      type="button"
      class="inline-flex items-center gap-1 rounded-full border border-border bg-card/60 px-5 py-2 font-sans text-sm text-foreground/80 transition-colors hover:border-primary/40 hover:text-primary disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-border disabled:hover:text-foreground/80"
      :disabled="!hasNext || disabled"
      @click="emit('next')"
    >
      {{ t('common.next') }}
      <ChevronRight class="h-4 w-4" />
    </button>
  </div>
</template>
