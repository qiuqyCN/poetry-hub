<script setup lang="ts">
import { X } from '@lucide/vue'

interface FilterSummaryItem {
  key: string
  label: string
  value: string
}

defineProps<{
  items: FilterSummaryItem[]
}>()

const { t } = useI18n()

const emit = defineEmits<{
  remove: [key: string]
  clear: []
}>()
</script>

<template>
  <div v-if="items.length" class="flex flex-wrap items-center gap-2.5 border-t border-border/60 pt-4">
    <span
      v-for="item in items"
      :key="item.key"
      class="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-accent/50 py-1 pl-3.5 pr-2 font-sans text-xs text-accent-foreground"
    >
      {{ item.label }}：<span class="font-serif text-sm">{{ item.value }}</span>
      <button
        type="button"
        class="rounded-full p-0.5 transition-colors hover:bg-primary/15"
        :aria-label="t('common.removeFilter', { label: item.label })"
        @click="emit('remove', item.key)"
      >
        <X class="h-3.5 w-3.5" />
      </button>
    </span>
    <button
      type="button"
      class="font-sans text-xs text-muted-foreground transition-colors hover:text-primary"
      @click="emit('clear')"
    >
      {{ t('common.clearAll') }}
    </button>
  </div>
</template>
