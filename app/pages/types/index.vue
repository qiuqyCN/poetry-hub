<script setup lang="ts">
import type { PoetryTypeListResponse, PoetryTypeWithStats } from '#shared/types/poetry'

const { t } = useI18n()
const localePath = useLocalePath()
const { lang, formatNumber } = usePoetryLang()

usePageSeo({
  title: () => t('types.seoTitle'),
  description: () => t('types.seoDescription'),
  path: '/types',
  breadcrumbs: () => [
    { name: t('nav.home'), path: '/' },
    { name: t('nav.types'), path: '/types' },
  ],
})

const { data, status, error, refresh } = await useAsyncData(
  () => `types-list:${lang.value}`,
  () => $fetch<PoetryTypeListResponse>('/api/poetry/types', { query: { lang: lang.value } }),
)

const total = computed(() => (data.value?.data ?? []).reduce((sum, item) => sum + item.poem_count, 0))

const types = computed<PoetryTypeWithStats[]>(() =>
  [...(data.value?.data ?? [])]
    .filter(item => item.poem_count > 0)
    .sort((a, b) => b.poem_count - a.poem_count),
)
</script>

<template>
  <div>
    <header class="mb-8">
      <p class="eyebrow">
        {{ t('types.eyebrow') }}
      </p>
      <div class="mt-3 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 class="font-serif text-3xl font-semibold tracking-[0.12em] text-foreground md:text-[2.5rem]">
            {{ t('types.title') }}
          </h1>
          <p class="mt-2 font-sans text-sm text-muted-foreground">
            {{ t('types.subtitle') }}
          </p>
        </div>
        <p v-if="data" class="pb-1.5 font-sans text-sm text-muted-foreground">
          {{ t('types.total', { count: formatNumber(total) }) }}
        </p>
      </div>
    </header>

    <PoetryErrorState
      v-if="error"
      :title="error.statusMessage || t('common.loadError')"
      @retry="refresh"
    />

    <div v-else-if="status === 'pending' && !data" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <div v-for="index in 9" :key="index" class="h-36 animate-pulse rounded-xl border border-border/60 bg-card/60" />
    </div>

    <div v-else class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <NuxtLink
        v-for="item in types"
        :key="item.id"
        :to="localePath(`/types/${item.id}`)"
        class="group relative flex flex-col overflow-hidden rounded-xl border border-border/80 bg-card px-6 py-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-lift"
      >
        <span class="absolute inset-y-0 left-0 w-[3px] origin-top scale-y-0 bg-primary transition-transform duration-300 group-hover:scale-y-100" />
        <div class="flex items-center justify-between gap-3">
          <h2 class="font-serif text-xl font-semibold tracking-[0.1em] text-foreground transition-colors group-hover:text-primary">
            {{ item.name }}
          </h2>
          <span class="rounded-full border border-border/70 bg-background/60 px-2.5 py-0.5 font-sans text-[10px] text-muted-foreground">
            {{ item.category || t('types.other') }}
          </span>
        </div>
        <p class="mt-3 flex-1 font-sans text-xs leading-6 text-muted-foreground">
          {{ item.description || t('types.seoItemDescriptionFallback') }}
        </p>
        <div class="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-border/60 pt-3 font-sans text-[11px] text-muted-foreground">
          <span class="font-serif text-sm text-foreground/80">{{ formatNumber(item.poem_count) }}</span> {{ t('common.poemUnit') }}
          <template v-if="item.lines">
            <span class="text-border">·</span>
            <span>{{ t('types.lines', { count: item.lines }) }}</span>
          </template>
          <template v-if="item.chars_per_line">
            <span class="text-border">·</span>
            <span>{{ t('types.charsPerLine', { count: item.chars_per_line }) }}</span>
          </template>
        </div>
      </NuxtLink>
    </div>
  </div>
</template>
