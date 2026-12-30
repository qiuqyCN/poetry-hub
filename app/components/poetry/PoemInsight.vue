<script setup lang="ts">
import type { Poem, PoetryLang } from '#shared/types/poetry'
import type { InsightResponse, InsightStateResponse } from '#shared/types/insight'
import { RefreshCw, Sparkles } from '@lucide/vue'
import { poemInsightKey } from '#shared/utils/poem'

const props = withDefaults(defineProps<{
  poem: Poem
  lang?: PoetryLang
}>(), { lang: 'zh-Hans' })

const { t } = useI18n()

const key = computed(() => poemInsightKey(props.poem))
const requestKey = computed(() => `${key.value}:${props.lang}`)

const { data } = await useAsyncData(
  () => `poem-insight:${requestKey.value}`,
  () => $fetch<InsightStateResponse>('/api/poetry/insight', {
    query: { key: key.value, lang: props.lang },
  }),
  {
    watch: [requestKey],
    default: () => ({ data: { enabled: false, insight: null, limits: { guestPerHour: 3, userPerHour: 10 } } }),
  },
)

const visibleInsight = computed(() => {
  const item = data.value?.data.insight
  return item && item.key === key.value ? item : null
})
const enabled = computed(() => Boolean(data.value?.data.enabled))
const limits = computed(() => data.value?.data.limits ?? { guestPerHour: 3, userPerHour: 10 })

const generating = ref(false)
const genError = ref('')
let requestToken = 0

watch(requestKey, () => {
  requestToken += 1
  generating.value = false
  genError.value = ''
})

async function generate() {
  if (generating.value) return
  const token = ++requestToken
  const targetKey = requestKey.value
  generating.value = true
  genError.value = ''
  try {
    const res = await $fetch<InsightResponse>('/api/poetry/insight', {
      method: 'POST',
      body: { poem: props.poem, lang: props.lang },
    })
    if (token !== requestToken || requestKey.value !== targetKey) return
    data.value = { data: { enabled: true, insight: res.data, limits: limits.value } }
  } catch (err) {
    if (token !== requestToken || requestKey.value !== targetKey) return
    genError.value = authErrorMessage(err, t('insight.error'))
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
          {{ t('insight.eyebrow') }}
        </p>
      </div>
      <span v-if="visibleInsight" class="font-sans text-[11px] text-muted-foreground">
        {{ t('insight.aiNote') }}
      </span>
    </div>

    <div v-if="visibleInsight" class="mt-5 space-y-6">
      <div>
        <h3 class="font-serif text-sm font-semibold tracking-[0.14em] text-foreground/85">
          {{ t('insight.translation') }}
        </h3>
        <p class="mt-2.5 whitespace-pre-line font-serif text-[15px] leading-8 text-foreground/90 md:text-base">
          {{ visibleInsight.translation }}
        </p>
      </div>

      <div class="h-px bg-border/60" />

      <div>
        <h3 class="font-serif text-sm font-semibold tracking-[0.14em] text-foreground/85">
          {{ t('insight.appreciation') }}
        </h3>
        <p class="mt-2.5 whitespace-pre-line font-serif text-[15px] leading-8 text-foreground/90 md:text-base">
          {{ visibleInsight.appreciation }}
        </p>
      </div>

      <template v-if="visibleInsight.annotations.length">
        <div class="h-px bg-border/60" />
        <div>
          <h3 class="font-serif text-sm font-semibold tracking-[0.14em] text-foreground/85">
            {{ t('insight.annotations') }}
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
        {{ t('insight.disclaimer') }}
      </p>
    </div>

    <div
      v-else-if="generating"
      class="mt-5 flex items-center gap-3 rounded-xl border border-border/70 bg-background/50 px-4 py-5 font-sans text-sm text-muted-foreground"
    >
      <RefreshCw class="h-4 w-4 shrink-0 animate-spin text-primary" />
      {{ t('insight.generating') }}
    </div>

    <div v-else class="mt-4">
      <p class="font-sans text-sm leading-7 text-muted-foreground">
        <template v-if="enabled">
          {{ t('insight.intro') }}
        </template>
        <template v-else>
          {{ t('insight.unavailable') }}
        </template>
      </p>
      <p v-if="enabled" class="mt-1.5 font-sans text-xs leading-6 text-muted-foreground/80">
        {{ t('insight.quotaHint', { guest: limits.guestPerHour, user: limits.userPerHour }) }}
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
          {{ t('insight.button') }}
        </button>
        <p v-if="genError" class="font-sans text-xs leading-6 text-primary">
          {{ genError }}
        </p>
      </div>
    </div>
  </section>
</template>
