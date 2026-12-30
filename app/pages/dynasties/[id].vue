<script setup lang="ts">
import type { DynastyListResponse, PoemListResponse, PoetryTypeListResponse } from '#shared/types/poetry'
import { poemKey } from '#shared/utils/poem'

const route = useRoute()
const { t } = useI18n()
const localePath = useLocalePath()
const { lang, formatNumber } = usePoetryLang()
const siteUrl = useSiteUrl()

const PAGE_SIZE = 24

const dynastyId = computed(() => String(route.params.id ?? ''))

function text(key: string) {
  const value = route.query[key]
  return typeof value === 'string' ? value : ''
}

const filters = computed(() => {
  const scopeValue = text('scope')
  const scope: 'all' | 'title' | 'content' = ['all', 'title', 'content'].includes(scopeValue)
    ? scopeValue as 'all' | 'title' | 'content'
    : 'all'
  return {
    typeId: text('type_id'),
    typeName: text('type_name'),
    author: text('author'),
    authorId: text('author_id'),
    q: text('q').trim(),
    scope,
    page: Math.max(Number(text('page')) || 1, 1),
    after: text('after'),
  }
})

const hasKeyword = computed(() => Boolean(filters.value.q))
const hasFilter = computed(() => Boolean(
  filters.value.typeId || filters.value.typeName
  || filters.value.author || filters.value.authorId || filters.value.q,
))

const { data: dynasties, error: dynastiesError } = await useAsyncData(
  () => `dynasty-page-dynasties:${lang.value}`,
  () => $fetch<DynastyListResponse>('/api/poetry/dynasties', { query: { lang: lang.value } }),
)
const { data: types } = await useAsyncData(
  () => `dynasty-page-types:${lang.value}`,
  () => $fetch<PoetryTypeListResponse>('/api/poetry/types', { query: { lang: lang.value } }),
)

const currentDynasty = computed(() =>
  (dynasties.value?.data ?? []).find(item => String(item.id) === dynastyId.value) ?? null,
)

const query = computed(() => ({
  lang: lang.value,
  page_size: PAGE_SIZE,
  dynasty_id: dynastyId.value,
  type_id: filters.value.typeId || undefined,
  type_name: filters.value.typeId ? undefined : filters.value.typeName || undefined,
  author: filters.value.author || undefined,
  author_id: filters.value.authorId || undefined,
  q: filters.value.q || undefined,
  scope: hasKeyword.value ? filters.value.scope : undefined,
  page: hasKeyword.value ? filters.value.page : undefined,
  after: hasKeyword.value ? undefined : filters.value.after || undefined,
}))

const { data, status, error, refresh } = await useAsyncData(
  () => `dynasty-poems:${JSON.stringify(query.value)}`,
  async () => {
    if (!currentDynasty.value) return null
    return $fetch<PoemListResponse>('/api/poetry/poems', { query: query.value })
  },
  { watch: [query, currentDynasty] },
)

const typeOptions = computed(() => {
  const seen = new Set<string>()
  return (types.value?.data ?? [])
    .filter((item) => {
      if (!item.poem_count || seen.has(item.name)) return false
      seen.add(item.name)
      return true
    })
    .sort((a, b) => b.poem_count - a.poem_count)
})

const typeChips = computed(() => typeOptions.value.map(item => ({ label: item.name, value: String(item.id) })))

const selectedTypeName = computed(() => {
  if (filters.value.typeId) {
    return typeOptions.value.find(item => String(item.id) === filters.value.typeId)?.name ?? ''
  }
  return filters.value.typeName
})

const summaryItems = computed(() => {
  const items: { key: string; label: string; value: string }[] = []
  if (selectedTypeName.value) {
    items.push({ key: 'type', label: t('filter.type'), value: selectedTypeName.value })
  }
  if (filters.value.author || filters.value.authorId) {
    items.push({ key: 'author', label: t('filter.author'), value: filters.value.author || `#${filters.value.authorId}` })
  }
  if (filters.value.q) {
    items.push({ key: 'q', label: t('filter.keyword'), value: filters.value.q })
  }
  return items
})

function formatYear(year: number | null | undefined) {
  if (year === null || year === undefined) return ''
  return year < 0 ? `${t('dynasties.yearPrefix')}${Math.abs(year)}` : String(year)
}

const yearRange = computed(() => {
  const item = currentDynasty.value
  if (!item || item.start_year == null || item.end_year == null) return ''
  return `${formatYear(item.start_year)} – ${formatYear(item.end_year)}`
})

usePageSeo({
  title: () => currentDynasty.value
    ? t('dynasties.seoItemTitle', { name: currentDynasty.value.name })
    : t('dynasties.seoItemFallback'),
  description: () => currentDynasty.value
    ? t('dynasties.seoItemDescription', {
        label: currentDynasty.value.name,
        count: formatNumber(currentDynasty.value.poem_count),
      })
    : t('dynasties.seoItemDescriptionFallback'),
  path: () => route.fullPath,
  breadcrumbs: () => currentDynasty.value
    ? [
        { name: t('nav.home'), path: '/' },
        { name: t('nav.dynasties'), path: '/dynasties' },
        { name: currentDynasty.value.name, path: `/dynasties/${currentDynasty.value.id}` },
      ]
    : [],
  jsonLd: () => currentDynasty.value
    ? {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: `${currentDynasty.value.name} · ${t('site.name')}`,
        description: t('dynasties.seoItemDescription', {
          label: currentDynasty.value.name,
          count: formatNumber(currentDynasty.value.poem_count),
        }),
        inLanguage: lang.value,
        url: `${siteUrl.value}${route.fullPath}`,
        isPartOf: { '@type': 'WebSite', name: t('site.name'), url: siteUrl.value },
      }
    : null,
})

const { resetCursors, pushQuery, hasPrev, goNext, goPrev } = useCursorPager()

function pushFilter(patch: Record<string, string | undefined>) {
  resetCursors()
  pushQuery({ ...patch, after: undefined, page: undefined })
}

function setType(value: string) {
  pushFilter({ type_id: value || undefined, type_name: undefined })
}

function setAuthor(value: { id: number; name: string } | null) {
  if (!value) {
    pushFilter({ author_id: undefined, author: undefined })
    return
  }
  pushFilter({ author_id: String(value.id), author: value.name })
}

function searchKeyword(value: { q: string; scope: 'all' | 'title' | 'content' }) {
  resetCursors()
  pushQuery({
    q: value.q || undefined,
    scope: value.q && value.scope !== 'all' ? value.scope : undefined,
    page: undefined,
    after: undefined,
  })
}

function clearKeyword() {
  resetCursors()
  pushQuery({ q: undefined, scope: undefined, page: undefined, after: undefined })
}

function removeFilter(key: string) {
  if (key === 'q') {
    clearKeyword()
    return
  }
  if (key === 'author') {
    pushFilter({ author_id: undefined, author: undefined })
    return
  }
  if (key === 'type') {
    pushFilter({ type_id: undefined, type_name: undefined })
  }
}

function clearFilters() {
  resetCursors()
  void navigateTo(localePath(`/dynasties/${dynastyId.value}`))
}

function goPage(next: number) {
  pushQuery({ page: next > 1 ? String(next) : undefined })
}
</script>

<template>
  <div>
    <nav class="mb-8 flex items-center gap-2 font-sans text-xs text-muted-foreground">
      <NuxtLink :to="localePath('/')" class="transition-colors hover:text-primary">
        {{ t('nav.poems') }}
      </NuxtLink>
      <span class="text-border">/</span>
      <NuxtLink :to="localePath('/dynasties')" class="transition-colors hover:text-primary">
        {{ t('dynasties.seoTitle') }}
      </NuxtLink>
      <span class="text-border">/</span>
      <span class="truncate text-foreground/70">{{ currentDynasty?.name ?? dynastyId }}</span>
    </nav>

    <PoetryErrorState
      v-if="dynastiesError"
      :title="t('dynasties.errorTitle')"
      @retry="refresh"
    />

    <PoetryEmptyState
      v-else-if="!currentDynasty"
      :title="t('dynasties.errorTitle')"
      :description="t('dynasties.errorDesc')"
    >
      <NuxtLink :to="localePath('/dynasties')" class="mt-5 font-sans text-sm font-medium text-primary transition-opacity hover:opacity-80">
        {{ t('dynasties.listLink') }}
      </NuxtLink>
    </PoetryEmptyState>

    <template v-else>
      <header class="mb-8">
        <p class="eyebrow">
          {{ t('dynasties.eyebrow') }}
        </p>
        <div class="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 class="font-serif text-3xl font-semibold tracking-[0.12em] text-foreground md:text-[2.5rem]">
              {{ currentDynasty.name }}
            </h1>
            <p v-if="yearRange" class="mt-2 font-sans text-sm tracking-[0.08em] text-muted-foreground">
              {{ yearRange }}
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2 pb-1 font-sans text-xs text-muted-foreground">
            <span class="rounded-full border border-border/80 bg-card/70 px-3 py-1">
              {{ t('poems.countPrefix') }}
              <span class="font-serif text-sm text-foreground/85">{{ formatNumber(currentDynasty.poem_count) }}</span>
              {{ t('common.poemUnit') }}
            </span>
            <span class="rounded-full border border-border/80 bg-card/70 px-3 py-1">
              {{ t('dynasties.authorCount', { count: formatNumber(currentDynasty.author_count) }) }}
            </span>
          </div>
        </div>
      </header>

      <div class="mb-7 space-y-4 rounded-2xl border border-border/80 bg-card/70 p-4 md:p-5">
        <PoetryFilterChips
          :label="t('filter.type')"
          :options="typeChips"
          :model-value="filters.typeId || ''"
          @update:model-value="setType"
        />

        <div class="h-px bg-border/60" />

        <PoetryAuthorPicker
          :author-name="filters.author"
          :dynasty="currentDynasty.name"
          @change="setAuthor"
        />

        <div class="h-px bg-border/60" />

        <PoetryKeywordSearch
          :q="filters.q"
          :scope="filters.scope"
          :loading="status === 'pending'"
          @search="searchKeyword"
          @clear="clearKeyword"
        />

        <PoetryFilterSummary :items="summaryItems" @remove="removeFilter" @clear="clearFilters" />
      </div>

      <div class="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div class="flex items-center gap-3">
          <span class="h-6 w-1 rounded-full bg-primary" />
          <div>
            <p class="eyebrow mb-1.5 leading-none">
              {{ t('types.sectionKicker') }}
            </p>
            <h2 class="font-serif text-xl font-semibold tracking-[0.14em] text-foreground md:text-[22px]">
              {{ t('types.sectionTitle') }}
            </h2>
          </div>
        </div>
        <p v-if="data" class="pb-0.5 font-sans text-sm text-muted-foreground">
          {{ hasKeyword ? t('types.filteredPrefix') : t('poems.countPrefix') }}
          <span class="font-serif text-base font-medium text-foreground">{{ formatNumber(data.pagination.total) }}</span>
          {{ t('common.poemUnit') }}
        </p>
      </div>

      <PoetryErrorState
        v-if="error"
        :title="error.statusMessage || t('common.loadError')"
        @retry="refresh"
      />

      <div v-else-if="status === 'pending' && !data" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <PoetryPoemCardSkeleton v-for="index in 9" :key="index" />
      </div>

      <PoetryEmptyState
        v-else-if="!data?.data.length"
        :title="hasKeyword || hasFilter ? t('types.emptyFilteredTitle') : t('types.emptyTitle')"
        :description="hasKeyword || hasFilter ? t('poems.emptyDesc') : t('types.emptyDesc')"
      >
        <button
          v-if="hasFilter"
          type="button"
          class="mt-5 font-sans text-sm font-medium text-primary transition-opacity hover:opacity-80"
          @click="clearFilters"
        >
          {{ t('common.clearFilters') }}
        </button>
      </PoetryEmptyState>

      <template v-else-if="data">
        <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <PoetryPoemCard v-for="poem in data.data" :key="poemKey(poem)" :poem="poem" compact />
        </div>

        <PoetryPager
          v-if="hasKeyword"
          :page="filters.page"
          :total-pages="data.pagination.total_pages ?? 1"
          @change="goPage"
        />
        <PoetryCursorNav
          v-else
          :has-prev="hasPrev"
          :has-next="Boolean(data.pagination.next_cursor)"
          :disabled="status === 'pending'"
          @prev="goPrev"
          @next="goNext(data.pagination.next_cursor)"
        />
      </template>
    </template>
  </div>
</template>
