<script setup lang="ts">
import type { HistoryEntry, HistoryListResponse } from '#shared/types/user'
import { formatDayLabel } from '#shared/utils/date'
import { poemKey } from '#shared/utils/poem'

definePageMeta({ middleware: 'auth' })

const { t } = useI18n()
const localePath = useLocalePath()
const { lang, dateLocale, formatNumber } = usePoetryLang()

usePageSeo({
  title: () => t('history.seoTitle'),
  description: () => t('history.seoDescription'),
  noindex: true,
})

const PAGE_SIZE = 20
const route = useRoute()

const page = computed(() => {
  const value = route.query.page
  return Math.max(Number(typeof value === 'string' ? value : '') || 1, 1)
})

const query = computed(() => ({ page: page.value, page_size: PAGE_SIZE, lang: lang.value }))

const { data, status, error, refresh } = await useFetch<HistoryListResponse>('/api/me/history', {
  key: computed(() => `me-history:${lang.value}`),
  query,
  watch: [lang, query],
})

const groups = computed(() => {
  const map = new Map<string, { label: string; items: HistoryEntry[] }>()
  const options = {
    locale: dateLocale.value,
    today: t('history.today'),
    yesterday: t('history.yesterday'),
  }
  for (const item of data.value?.data ?? []) {
    const label = formatDayLabel(item.viewedAt, options)
    const group = map.get(label) ?? { label, items: [] }
    group.items.push(item)
    map.set(label, group)
  }
  return [...map.values()]
})

function goPage(next: number) {
  void navigateTo({ path: localePath('/me/history'), query: next > 1 ? { page: String(next) } : {} })
}
</script>

<template>
  <div>
    <MeNav />

    <header class="mb-7">
      <p class="eyebrow">
        {{ t('history.eyebrow') }}
      </p>
      <div class="mt-3 flex flex-wrap items-end justify-between gap-4">
        <h1 class="font-serif text-3xl font-semibold tracking-[0.12em] text-foreground md:text-[2.5rem]">
          {{ t('history.title') }}
        </h1>
        <p class="pb-1.5 font-sans text-sm text-muted-foreground">
          <template v-if="data">
            {{ t('history.countPrefix') }}
            <span class="font-serif text-base font-medium text-foreground">{{ formatNumber(data.pagination.total) }}</span>
            {{ t('history.poemUnit') }}
          </template>
        </p>
      </div>
    </header>

    <PoetryErrorState
      v-if="error"
      :title="error.statusMessage || t('common.loadError')"
      @retry="refresh"
    />

    <div v-else-if="status === 'pending' && !data" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <PoetryPoemCardSkeleton v-for="index in 6" :key="index" />
    </div>

    <PoetryEmptyState
      v-else-if="!data?.data.length"
      :title="t('history.emptyTitle')"
      :description="t('history.emptyDesc')"
    >
      <NuxtLink :to="localePath('/poems')" class="mt-5 font-sans text-sm font-medium text-primary transition-opacity hover:opacity-80">
        {{ t('common.goPoems') }}
      </NuxtLink>
    </PoetryEmptyState>

    <template v-else-if="data">
      <div class="space-y-9">
        <section v-for="group in groups" :key="group.label">
          <div class="mb-4 flex items-center gap-3">
            <span class="h-4 w-1 rounded-full bg-primary" />
            <h2 class="font-serif text-lg font-semibold tracking-[0.12em] text-foreground">
              {{ group.label }}
            </h2>
            <span class="font-sans text-xs text-muted-foreground">{{ group.items.length }} {{ t('history.poemUnit') }}</span>
          </div>
          <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <PoetryPoemCard v-for="item in group.items" :key="poemKey(item.poem)" :poem="item.poem" compact />
          </div>
        </section>
      </div>

      <PoetryPager
        :page="page"
        :total-pages="data.pagination.total_pages ?? 1"
        @change="goPage"
      />
    </template>
  </div>
</template>
