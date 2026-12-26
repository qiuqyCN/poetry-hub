<script setup lang="ts">
import type { Poem } from '#shared/types/poetry'
import type { InsightResponse, InsightStateResponse } from '#shared/types/insight'
import { RefreshCw, Sparkles } from '@lucide/vue'
import { poemKey } from '#shared/utils/poem'

const props = defineProps<{
  poem: Poem
}>()

const key = computed(() => poemKey(props.poem))

const { data } = await useAsyncData(
  () => `poem-insight:${key.value}`,
  () => $fetch<InsightStateResponse>('/api/poetry/insight', { query: { key: key.value } }),
  {
    watch: [key],
    default: () => ({ data: { enabled: false, insight: null } }),
  },
)

const visibleInsight = computed(() => {
  const item = data.value?.data.insight
  return item && item.key === key.value ? item : null
})
const enabled = computed(() => Boolean(data.value?.data.enabled))

const generating = ref(false)
const genError = ref('')
let requestToken = 0

watch(key, () => {
  requestToken += 1
  generating.value = false
  genError.value = ''
})

async function generate() {
  if (generating.value) return
  const token = ++requestToken
  const targetKey = key.value
  generating.value = true
  genError.value = ''
  try {
    const res = await $fetch<InsightResponse>('/api/poetry/insight', {
      method: 'POST',
      body: { poem: props.poem },
    })
    if (token !== requestToken || key.value !== targetKey) return
    data.value = { data: { enabled: true, insight: res.data } }
  } catch (err) {
    if (token !== requestToken || key.value !== targetKey) return
    genError.value = authErrorMessage(err, '赏析生成失败，请稍后再试')
  } finally {
    if (token === requestToken) generating.value = false
  }
}
</script>

<template>
  <section class="mt-10 rounded-2xl border border-border/80 bg-card/70 p-5 md:p-6">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex items-center gap-2.5">
        <span class="h-4 w-1 rounded-full bg-primary" />
        <p class="eyebrow">
          Appreciation · 译文赏析
        </p>
      </div>
      <span v-if="visibleInsight" class="font-sans text-[11px] text-muted-foreground">
        AI 生成 · 仅供参考
      </span>
    </div>

    <div v-if="visibleInsight" class="mt-5 space-y-6">
      <div>
        <h3 class="font-serif text-sm font-semibold tracking-[0.14em] text-foreground/85">
          白话译文
        </h3>
        <p class="mt-2.5 whitespace-pre-line font-serif text-[15px] leading-8 text-foreground/90 md:text-base">
          {{ visibleInsight.translation }}
        </p>
      </div>

      <div class="h-px bg-border/60" />

      <div>
        <h3 class="font-serif text-sm font-semibold tracking-[0.14em] text-foreground/85">
          赏析
        </h3>
        <p class="mt-2.5 whitespace-pre-line font-serif text-[15px] leading-8 text-foreground/90 md:text-base">
          {{ visibleInsight.appreciation }}
        </p>
      </div>

      <template v-if="visibleInsight.annotations.length">
        <div class="h-px bg-border/60" />
        <div>
          <h3 class="font-serif text-sm font-semibold tracking-[0.14em] text-foreground/85">
            字词注释
          </h3>
          <dl class="mt-3 grid gap-2.5 sm:grid-cols-2">
            <div
              v-for="(item, index) in visibleInsight.annotations"
              :key="index"
              class="rounded-xl border border-border/70 bg-background/60 px-4 py-3"
            >
              <dt class="font-serif text-sm font-semibold tracking-wide text-foreground">
                {{ item.term }}
              </dt>
              <dd class="mt-1 font-sans text-xs leading-6 text-muted-foreground">
                {{ item.note }}
              </dd>
            </div>
          </dl>
        </div>
      </template>

      <p class="font-sans text-[11px] leading-5 text-muted-foreground/80">
        内容由 AI 生成，仅供参考，请以权威注本为准。
      </p>
    </div>

    <div
      v-else-if="generating"
      class="mt-5 flex items-center gap-3 rounded-xl border border-border/70 bg-background/50 px-4 py-5 font-sans text-sm text-muted-foreground"
    >
      <RefreshCw class="h-4 w-4 shrink-0 animate-spin text-primary" />
      正在请 AI 落笔，约需 10–30 秒，请稍候……
    </div>

    <div v-else class="mt-4">
      <p class="font-sans text-sm leading-7 text-muted-foreground">
        <template v-if="enabled">
          请 AI 为这首诗写一份白话译文、简要赏析与字词注释。生成后会保存下来，之后每次打开都能直接看到。
        </template>
        <template v-else>
          译文赏析暂未开放，敬请期待。
        </template>
      </p>

      <div class="mt-4 flex flex-wrap items-center gap-3">
        <button
          v-if="enabled"
          type="button"
          class="inline-flex items-center gap-2 rounded-full bg-primary px-5 py-2 font-sans text-sm text-primary-foreground transition-colors hover:bg-vermilion-deep disabled:cursor-not-allowed disabled:opacity-60"
          :disabled="generating"
          @click="generate"
        >
          <Sparkles class="h-3.5 w-3.5" />
          生成译文赏析
        </button>
        <p v-if="genError" class="font-sans text-xs leading-6 text-primary">
          {{ genError }}
        </p>
      </div>
    </div>
  </section>
</template>
