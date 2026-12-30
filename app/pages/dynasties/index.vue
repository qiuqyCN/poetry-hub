<script setup lang="ts">
import type { DynastyListResponse, DynastyWithStats } from '#shared/types/poetry'

const { t } = useI18n()
const localePath = useLocalePath()
const { lang, formatNumber } = usePoetryLang()

usePageSeo({
  title: () => t('dynasties.seoTitle'),
  description: () => t('dynasties.seoDescription'),
  path: '/dynasties',
  breadcrumbs: () => [
    { name: t('nav.home'), path: '/' },
    { name: t('nav.dynasties'), path: '/dynasties' },
  ],
})

const { data, status, error, refresh } = await useAsyncData(
  () => `dynasties-list:${lang.value}`,
  () => $fetch<DynastyListResponse>('/api/poetry/dynasties', { query: { lang: lang.value } }),
)

const dynasties = computed<DynastyWithStats[]>(() =>
  [...(data.value?.data ?? [])]
    .filter(item => item.poem_count > 0)
    .sort((a, b) => b.poem_count - a.poem_count),
)

function yearRange(item: DynastyWithStats) {
  if (item.start_year == null || item.end_year == null) return ''
  const format = (year: number) => (year >= 0 ? String(year) : `${t('dynasties.yearPrefix')}${Math.abs(year)}`)
  return `${format(item.start_year)} – ${format(item.end_year)}`
}
</script>

<template>
  <div>
    <header class="mb-8">
      <p class="eyebrow">
        {{ t('dynasties.eyebrow') }}
      </p>
      <div class="mt-3 flex flex-wrap items-end justify-between gap-4">
        <h1 class="font-serif text-3xl font-semibold tracking-[0.12em] text-foreground md:text-[2.5rem]">
          {{ t('dynasties.title') }}
        </h1>
        <p class="pb-1.5 font-sans text-sm text-muted-foreground">
          {{ t('dynasties.subtitle') }}
        </p>
      </div>
    </header>

    <PoetryErrorState
      v-if="error"
      :title="error.statusMessage || t('common.loadError')"
      @retry="refresh"
    />

    <div v-else-if="status === 'pending' && !data" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <div v-for="index in 6" :key="index" class="h-36 animate-pulse rounded-xl border border-border/60 bg-card/60" />
    </div>

    <div v-else class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <NuxtLink
        v-for="item in dynasties"
        :key="item.id"
        :to="localePath(`/dynasties/${item.id}`)"
        class="group relative overflow-hidden rounded-xl border border-border/80 bg-card px-6 py-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-lift"
      >
        <span class="absolute inset-y-0 left-0 w-[3px] origin-top scale-y-0 bg-primary transition-transform duration-300 group-hover:scale-y-100" />
        <div class="flex items-baseline justify-between gap-3">
          <h2 class="font-serif text-2xl font-semibold tracking-[0.1em] text-foreground transition-colors group-hover:text-primary">
            {{ item.name }}
          </h2>
          <span v-if="yearRange(item)" class="font-sans text-[11px] tracking-wide text-muted-foreground">
            {{ yearRange(item) }}
          </span>
        </div>
        <div class="mt-5 flex flex-wrap items-center gap-2 font-sans text-xs text-muted-foreground">
          <span class="rounded-full border border-border/70 bg-background/60 px-3 py-1">
            {{ formatNumber(item.poem_count) }} {{ t('common.poemUnit') }}
          </span>
          <span class="rounded-full border border-border/70 bg-background/60 px-3 py-1">
            {{ t('dynasties.authorCount', { count: formatNumber(item.author_count) }) }}
          </span>
        </div>
      </NuxtLink>
    </div>
  </div>
</template>
