<script setup lang="ts">
import type { NuxtError } from '#app'
import { ArrowRight } from '@lucide/vue'

const props = defineProps<{ error: NuxtError }>()

const isNotFound = computed(() => props.error.statusCode === 404)
const title = computed(() => (isNotFound.value ? '此页如烟，已随风去' : '页面暂时走神了'))
const description = computed(() =>
  isNotFound.value
    ? '你要找的内容不存在，不妨回到首页，再翻一卷诗书。'
    : '服务暂时不可用，请稍后再来。',
)

function goHome() {
  clearError({ redirect: '/' })
}
</script>

<template>
  <div class="relative z-10 flex min-h-screen flex-col items-center justify-center px-6 py-16 text-center">
    <PoetrySeal text="诗" size="lg" class="-rotate-3" />
    <p class="eyebrow mt-8">
      Error · {{ error.statusCode }}
    </p>
    <h1 class="mt-4 font-serif text-2xl font-semibold tracking-[0.14em] text-foreground md:text-3xl">
      {{ title }}
    </h1>
    <p class="mt-4 max-w-sm font-sans text-sm leading-7 text-muted-foreground">
      {{ description }}
    </p>
    <button
      type="button"
      class="mt-8 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 font-sans text-sm text-primary-foreground transition-colors hover:bg-vermilion-deep"
      @click="goHome"
    >
      回到首页
      <ArrowRight class="h-4 w-4" />
    </button>
  </div>
</template>
