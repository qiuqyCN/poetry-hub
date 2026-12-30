<script setup lang="ts">
import type { DynastyListResponse, PoemListResponse, PoetryTypeListResponse } from '#shared/types/poetry'
import { poemKey } from '#shared/utils/poem'

const route = useRoute()
const { t } = useI18n()
const localePath = useLocalePath()
const { lang, formatNumber } = usePoetryLang()
const siteUrl = useSiteUrl()

const PAGE_SIZE = 24

const typeId = computed(() => String(route.params.id ?? ''))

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
    dynastyId: text('dynasty_id'),
    dynastyName: text('dynasty'),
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
  filters.value.dynastyId || filters.value.dynastyName
  || filters.value.author || filters.value.authorId || filters.value.q,
))

const { data: types, error: typesError } = await useAsyncData(
  () => `types-page-types:${lang.value}`,
  () => $fetch<PoetryTypeListResponse>('/api/poetry/types', { query: { lang: lang.value } }),
)
const { data: dynasties } = await useAsyncData(
  () => `types-page-dynasties:${lang.value}`,
  () => $fetch<DynastyListResponse>('/api/poetry/dynasties', { query: { lang: lang.value } }),
)

const currentType = computed(() =>
  (types.value?.data ?? []).find(item => String(item.id) === typeId.value) ?? null,
)

const query = computed(() => ({
  lang: lang.value,
  page_size: PAGE_SIZE,
  type_id: typeId.value,
  dynasty_id: filters.value.dynastyId || undefined,
  dynasty: filters.value.dynastyId ? undefined : filters.value.dynastyName || undefined,
  author: filters.value.author || undefined,
  author_id: filters.value.authorId || undefined,
  q: filters.value.q || undefined,
  scope: hasKeyword.value ? filters.value.scope : undefined,
  page: hasKeyword.value ? filters.value.page : undefined,
  after: hasKeyword.value ? undefined : filters.value.after || undefined,
}))

const { data, status, error, refresh } = await useAsyncData(
  () => `type-poems:${JSON.stringify(query.value)}`,
  async () => {
    if (!currentType.value) return null
    return $fetch<PoemListResponse>('/api/poetry/poems', { query: query.value })
  },
  { watch: [query, currentType] },
)

const dynastyOptions = computed(() =>
  (dynasties.value?.data ?? [])
    .filter(item => item.poem_count > 0)
    .sort((a, b) => b.poem_count - a.poem_count),
)
const dynastyChips = computed(() => dynastyOptions.value.map(item => ({ label: item.name, value: String(item.id) })))

const selectedDynastyName = computed(() => {
  if (filters.value.dynastyId) {
    return dynastyOptions.value.find(item => String(item.id) === filters.value.dynastyId)?.name ?? ''
  }
  return filters.value.dynastyName
})

const summaryItems = computed(() => {
  const items: { key: string; label: string; value: string }[] = []
  if (selectedDynastyName.value) {
    items.push({ key: 'dynasty', label: t('filter.dynasty'), value: selectedDynastyName.value })
  }
  if (filters.value.author || filters.value.authorId) {
    items.push({ key: 'author', label: t('filter.author'), value: filters.value.author || `#${filters.value.authorId}` })
  }
  if (filters.value.q) {
    items.push({ key: 'q', label: t('filter.keyword'), value: filters.value.q })
  }
  return items
})

usePageSeo({
  title: () => currentType.value?.name ?? t('types.seoItemFallback'),
  description: () => currentType.value
    ? t('types.seoItemDescription', {
        name: currentType.value.name,
        count: formatNumber(currentType.value.poem_count),
      })
    : t('types.seoItemDescriptionFallback'),
  path: () => route.fullPath,
  breadcrumbs: () => currentType.value
    ? [
        { name: t('nav.home'), path: '/' },
        { name: t('nav.types'), path: '/types' },
        { name: currentType.value.name, path: `/types/${currentType.value.id}` },
      ]
    : [],
  jsonLd: () => currentType.value
    ? {
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: `${currentType.value.name} · ${t('site.name')}`,
        description: t('types.seoItemDescription', {
          name: currentType.value.name,
          count: formatNumber(currentType.value.poem_count),
        }),
        inLanguage: lang.value,
        url: `${siteUrl.value}${route.fullPath}`,
        isPartOf: { '@type': 'WebSite', name: t('site.name'), url: siteUrl.value },
      }
    : null,
})

function setDynasty(value: string) {
  pushFilter({ dynasty_id: value || undefined, dynasty: undefined })
}

function setAuthor(value: { id: number; name: string } | null) {
  if (!value) {
    pushFilter({ author_id: undefined, author: undefined })
    return
  }
  pushFilter({ author_id: String(value.id), author: value.name })
}

const { resetCursors, pushQuery, hasPrev, goNext, goPrev } = useCursorPager()

function pushFilter(patch: Record<string, string | undefined>) {
  resetCursors()
  pushQuery({ ...patch, after: undefined, page: undefined })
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
  if (key === 'dynasty') {
    pushFilter({ dynasty_id: undefined, dynasty: undefined })
  }
}

function clearFilters() {
  resetCursors()
  void navigateTo(localePath(`/types/${typeId.value}`))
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
      <NuxtLink :to="localePath('/types')" class="transition-colors hover:text-primary">
        {{ t('types.seoTitle') }}
      </NuxtLink>
      <span class="text-border">/</span>
      <span class="truncate text-foreground/70">{{ currentType?.name ?? typeId }}</span>
    </nav>

    <PoetryErrorState
      v-if="typesError"
      :title="t('types.errorTitle')"
      @retry="refresh"
    />

    <PoetryEmptyState
      v-else-if="!currentType"
      :title="t('types.errorTitle')"
      :description="t('types.errorDesc')"
    >
      <NuxtLink :to="localePath('/types')" class="mt-5 font-sans text-sm font-medium text-primary transition-opacity hover:opacity-80">
        {{ t('types.listLink') }}
      </NuxtLink>
    </PoetryEmptyState>

    <template v-else>
      <header class="mb-8">
        <p class="eyebrow">
          {{ t('types.eyebrow') }}
        </p>
        <div class="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 class="font-serif text-3xl font-semibold tracking-[0.12em] text-foreground md:text-[2.5rem]">
              {{ currentType.name }}
            </h1>
            <p v-if="currentType.description" class="mt-2 font-sans text-sm leading-7 text-muted-foreground">
              {{ currentType.description }}
            </p>
          </div>
          <div class="flex flex-wrap items-center gap-2 pb-1 font-sans text-xs text-muted-foreground">
            <span class="rounded-full border border-border/80 bg-card/70 px-3 py-1">
              {{ t('types.collected') }}
              <span class="font-serif text-sm text-foreground/85">{{ formatNumber(currentType.poem_count) }}</span>
              {{ t('common.poemUnit') }}
            </span>
            <span v-if="currentType.lines" class="rounded-full border border-border/80 bg-card/70 px-3 py-1">
              {{ t('types.lines', { count: currentType.lines }) }}
            </span>
            <span v-if="currentType.chars_per_line" class="rounded-full border border-border/80 bg-card/70 px-3 py-1">
              {{ t('types.charsPerLine', { count: currentType.chars_per_line }) }}
            </span>
          </div>
        </div>
      </header>

      <div class="mb-7 space-y-4 rounded-2xl border border-border/80 bg-card/70 p-4 md:p-5">
        <PoetryFilterChips
          :label="t('filter.dynasty')"
          :options="dynastyChips"
          :model-value="filters.dynastyId || ''"
          @update:model-value="setDynasty"
        />

        <div class="h-px bg-border/60" />

        <PoetryAuthorPicker
          :author-name="filters.author"
          :dynasty="selectedDynastyName"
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
