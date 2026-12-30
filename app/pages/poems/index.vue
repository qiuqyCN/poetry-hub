<script setup lang="ts">
import type { DynastyListResponse, PoemListResponse, PoetryTypeListResponse } from '#shared/types/poetry'
import { poemKey } from '#shared/utils/poem'

const { t } = useI18n()
const localePath = useLocalePath()
const { lang, formatNumber } = usePoetryLang()

usePageSeo({
  title: () => t('poems.seoTitle'),
  description: () => t('poems.seoDescription'),
  path: '/poems',
  breadcrumbs: () => [
    { name: t('nav.home'), path: '/' },
    { name: t('nav.poems'), path: '/poems' },
  ],
})

const PAGE_SIZE = 24

const route = useRoute()
const { hasPrev, goNext, goPrev, resetCursors, pushQuery } = useCursorPager()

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
  filters.value.dynastyId || filters.value.dynastyName
  || filters.value.typeId || filters.value.typeName
  || filters.value.author || filters.value.authorId || filters.value.q,
))

const query = computed(() => ({
  lang: lang.value,
  page_size: PAGE_SIZE,
  dynasty_id: filters.value.dynastyId || undefined,
  dynasty: filters.value.dynastyId ? undefined : filters.value.dynastyName || undefined,
  type_id: filters.value.typeId || undefined,
  type_name: filters.value.typeId ? undefined : filters.value.typeName || undefined,
  author: filters.value.author || undefined,
  author_id: filters.value.authorId || undefined,
  q: filters.value.q || undefined,
  scope: hasKeyword.value ? filters.value.scope : undefined,
  page: hasKeyword.value ? filters.value.page : undefined,
  after: hasKeyword.value ? undefined : filters.value.after || undefined,
}))

const { data: dynasties } = await useAsyncData(
  () => `poems-dynasties:${lang.value}`,
  () => $fetch<DynastyListResponse>('/api/poetry/dynasties', { query: { lang: lang.value } }),
)
const { data: types } = await useAsyncData(
  () => `poems-types:${lang.value}`,
  () => $fetch<PoetryTypeListResponse>('/api/poetry/types', { query: { lang: lang.value } }),
)

const { data, status, error, refresh } = await useAsyncData(
  () => `poems-list:${JSON.stringify(query.value)}`,
  () => $fetch<PoemListResponse>('/api/poetry/poems', { query: query.value }),
  { watch: [query] },
)

const dynastyOptions = computed(() =>
  (dynasties.value?.data ?? [])
    .filter(item => item.poem_count > 0)
    .sort((a, b) => b.poem_count - a.poem_count),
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

const dynastyChips = computed(() => dynastyOptions.value.map(item => ({ label: item.name, value: String(item.id) })))
const typeChips = computed(() => typeOptions.value.map(item => ({ label: item.name, value: String(item.id) })))

const summaryItems = computed(() => {
  const items: { key: string; label: string; value: string }[] = []
  const dynastyId = filters.value.dynastyId
  const dynastyLabel = dynastyId
    ? (dynastyOptions.value.find(item => String(item.id) === dynastyId)?.name ?? `#${dynastyId}`)
    : filters.value.dynastyName
  if (dynastyLabel) items.push({ key: 'dynasty', label: t('filter.dynasty'), value: dynastyLabel })
  const typeId = filters.value.typeId
  const typeLabel = typeId
    ? (typeOptions.value.find(item => String(item.id) === typeId)?.name ?? `#${typeId}`)
    : filters.value.typeName
  if (typeLabel) items.push({ key: 'type', label: t('filter.type'), value: typeLabel })
  if (filters.value.author || filters.value.authorId) {
    items.push({ key: 'author', label: t('filter.author'), value: filters.value.author || `#${filters.value.authorId}` })
  }
  if (filters.value.q) {
    items.push({ key: 'q', label: t('filter.keyword'), value: filters.value.q })
  }
  return items
})

function setDynasty(value: string) {
  resetCursors()
  pushQuery({ dynasty_id: value || undefined, dynasty: undefined, after: undefined, page: undefined })
}

function setType(value: string) {
  resetCursors()
  pushQuery({ type_id: value || undefined, type_name: undefined, after: undefined, page: undefined })
}

function setAuthor(value: { id: number; name: string } | null) {
  resetCursors()
  if (!value) {
    pushQuery({ author_id: undefined, author: undefined, after: undefined, page: undefined })
    return
  }
  pushQuery({ author_id: String(value.id), author: value.name, after: undefined, page: undefined })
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
  resetCursors()
  if (key === 'author') {
    pushQuery({ author_id: undefined, author: undefined, after: undefined, page: undefined })
    return
  }
  if (key === 'dynasty') {
    pushQuery({ dynasty_id: undefined, dynasty: undefined, after: undefined, page: undefined })
    return
  }
  if (key === 'type') {
    pushQuery({ type_id: undefined, type_name: undefined, after: undefined, page: undefined })
    return
  }
}

function clearFilters() {
  resetCursors()
  void navigateTo(localePath('/poems'))
}

function goPage(next: number) {
  pushQuery({ page: next > 1 ? String(next) : undefined })
}
</script>

<template>
  <div>
    <header class="mb-8">
      <p class="eyebrow">
        {{ t('poems.eyebrow') }}
      </p>
      <div class="mt-3 flex flex-wrap items-end justify-between gap-4">
        <h1 class="font-serif text-3xl font-semibold tracking-[0.12em] text-foreground md:text-[2.5rem]">
          {{ t('poems.title') }}
        </h1>
        <p class="pb-1.5 font-sans text-sm text-muted-foreground">
          <template v-if="data">
            {{ hasKeyword ? t('poems.filteredPrefix') : t('poems.countPrefix') }}
            <span class="font-serif text-base font-medium text-foreground">{{ formatNumber(data.pagination.total) }}</span>
            {{ t('common.poemUnit') }}
          </template>
          <template v-else>
            {{ t('poems.loading') }}
          </template>
        </p>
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

      <PoetryFilterChips
        :label="t('filter.type')"
        :options="typeChips"
        :model-value="filters.typeId || ''"
        @update:model-value="setType"
      />

      <div class="h-px bg-border/60" />

      <PoetryAuthorPicker :author-name="filters.author" :dynasty="filters.dynastyName" @change="setAuthor" />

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
      :title="t('poems.emptyTitle')"
      :description="t('poems.emptyDesc')"
    >
      <div class="mt-5 flex items-center gap-4">
        <button
          v-if="hasFilter"
          type="button"
          class="font-sans text-sm font-medium text-primary transition-opacity hover:opacity-80"
          @click="clearFilters"
        >
          {{ t('common.clearFilters') }}
        </button>
        <NuxtLink :to="localePath('/search')" class="font-sans text-sm font-medium text-primary transition-opacity hover:opacity-80">
          {{ t('poems.goSearch') }}
        </NuxtLink>
      </div>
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
  </div>
</template>
