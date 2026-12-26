<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'

const props = defineProps<{
  page: number
  totalPages: number
}>()

const emit = defineEmits<{ change: [page: number] }>()

const total = computed(() => Math.max(props.totalPages, 1))
</script>

<template>
  <div class="mt-10 flex items-center justify-center gap-5">
    <button
      type="button"
      class="inline-flex items-center gap-1 rounded-full border border-border bg-card/60 px-5 py-2 font-sans text-sm text-foreground/80 transition-colors hover:border-primary/40 hover:text-primary disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-border disabled:hover:text-foreground/80"
      :disabled="page <= 1"
      @click="emit('change', page - 1)"
    >
      <ChevronRight class="h-4 w-4 rotate-180" />
      上一页
    </button>
    <p class="font-serif text-sm tracking-[0.12em] text-muted-foreground">
      <span class="text-foreground">{{ page }}</span>
      <span class="mx-1.5 text-border">/</span>
      {{ total }}
    </p>
    <button
      type="button"
      class="inline-flex items-center gap-1 rounded-full border border-border bg-card/60 px-5 py-2 font-sans text-sm text-foreground/80 transition-colors hover:border-primary/40 hover:text-primary disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-border disabled:hover:text-foreground/80"
      :disabled="page >= total"
      @click="emit('change', page + 1)"
    >
      下一页
      <ChevronRight class="h-4 w-4" />
    </button>
  </div>
</template>
