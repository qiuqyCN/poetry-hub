<script setup lang="ts">
import type { AuthorListResponse, DynastyListResponse } from '#shared/types/poetry'
import { Search, X } from '@lucide/vue'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const localePath = useLocalePath()
const { lang, formatNumber } = usePoetryLang()

const PAGE_SIZE = 24

function text(key: string) {
  const value = route.query[key]
  return typeof value === 'string' ? value : ''
}

const q = computed(() => text('q').trim())
const dynastyId = computed(() => text('dynasty_id'))
const dynastyNameParam = computed(() => text('dynasty'))
const page = computed(() => Math.max(Number(text('page')) || 1, 1))

const { data: dynasties } = await useAsyncData(
  () => `authors-dynasties:${lang.value}`,
  () => $fetch<DynastyListResponse>('/api/poetry/dynasties', { query: { lang: lang.value } }),
)

const dynastyOptions = computed(() =>
  (dynasties.value?.data ?? [])
    .filter(item => item.poem_count > 0)
    .sort((a, b) => b.poem_count - a.poem_count),
)
const dynastyChips = computed(() => dynastyOptions.value.map(item => ({ label: item.name, value: String(item.id) })))

const selectedDynastyName = computed(() => {
  if (dynastyId.value) {
    return dynastyOptions.value.find(item => String(item.id) === dynastyId.value)?.name ?? ''
  }
  return dynastyNameParam.value
})

const query = computed(() => ({
  lang: lang.value,
  page_size: PAGE_SIZE,
  page: page.value,
  q: q.value || undefined,
  dynasty_id: dynastyId.value || undefined,
  dynasty: dynastyId.value ? undefined : dynastyNameParam.value || undefined,
}))

const { data, status, error, refresh } = await useAsyncData(
  () => `authors-list:${JSON.stringify(query.value)}`,
  () => $fetch<AuthorListResponse>('/api/poetry/authors', { query: query.value }),
  { watch: [query] },
)

const hasFilter = computed(() => Boolean(q.value || selectedDynastyName.value))

usePageSeo({
  title: () => q.value ? t('authors.seoSearchTitle', { q: q.value }) : t('authors.seoTitle'),
  description: () => t('authors.seoDescription'),
  path: () => route.fullPath,
  noindex: () => Boolean(q.value),
  breadcrumbs: () => [
    { name: t('nav.home'), path: '/' },
    { name: t('nav.authors'), path: '/authors' },
  ],
})

const nameInput = ref(q.value)
watch(q, value => { nameInput.value = value })

function go(patch: Record<string, string | undefined>) {
  const next: Record<string, string> = {}
  for (const [key, value] of Object.entries({ ...route.query, ...patch })) {
    if (typeof value === 'string' && value) next[key] = value
  }
  if (!('page' in patch)) delete next.page
  void router.push({ path: localePath('/authors'), query: next })
}

function submitName() {
  const value = nameInput.value.trim()
  go({ q: value || undefined, dynasty_id: undefined, dynasty: undefined })
}

function clearName() {
  nameInput.value = ''
  go({ q: undefined })
}

function setDynasty(value: string) {
  go({ dynasty_id: value || undefined, dynasty: undefined })
}

function clearAll() {
  nameInput.value = ''
  void router.push({ path: localePath('/authors') })
}

function goPage(next: number) {
  go({ page: next > 1 ? String(next) : undefined })
}

const emptyDescription = computed(() => {
  if (q.value && selectedDynastyName.value) {
    return t('authors.emptyDescFiltered', { dynasty: selectedDynastyName.value, q: q.value })
  }
  if (q.value) return t('authors.emptyDescQuery', { q: q.value })
  if (selectedDynastyName.value) return t('authors.emptyDescDynasty', { dynasty: selectedDynastyName.value })
  return t('authors.emptyDescPlain')
})
</script>

<template>
  <div>
    <header class="mb-8">
      <p class="eyebrow">
        {{ t('authors.eyebrow') }}
      </p>
      <div class="mt-3 flex flex-wrap items-end justify-between gap-4">
        <h1 class="font-serif text-3xl font-semibold tracking-[0.12em] text-foreground md:text-[2.5rem]">
          {{ t('authors.title') }}
        </h1>
        <p class="pb-1.5 font-sans text-sm text-muted-foreground">
          <template v-if="data">
            {{ hasFilter ? t('authors.found') : t('authors.total') }}
            <span class="font-serif text-base font-medium text-foreground">{{ formatNumber(data.pagination.total) }}</span>
            {{ t('common.authorUnit') }}
          </template>
          <template v-else>
            {{ t('authors.loading') }}
          </template>
        </p>
      </div>
    </header>

    <div class="mb-7 space-y-4 rounded-2xl border border-border/80 bg-card/70 p-4 md:p-5">
      <form class="flex flex-wrap items-center gap-x-3 gap-y-2" @submit.prevent="submitName">
        <span class="w-12 shrink-0 whitespace-nowrap font-sans text-[11px] tracking-[0.22em] text-muted-foreground">{{ t('authors.nameLabel') }}</span>
        <div class="relative min-w-[200px] flex-1 sm:max-w-xs">
          <Search class="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/70" />
          <input
            v-model="nameInput"
            type="search"
            maxlength="30"
            :placeholder="t('authors.placeholder')"
            class="w-full rounded-full border border-border/80 bg-background/70 py-1.5 pl-8 pr-8 font-sans text-[13px] text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-primary/40"
          >
          <button
            v-if="nameInput"
            type="button"
            class="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            :aria-label="t('authors.clearNameAria')"
            @click="clearName"
          >
            <X class="h-3.5 w-3.5" />
          </button>
        </div>
        <button
          type="submit"
          class="rounded-full bg-primary px-4 py-1.5 font-sans text-xs font-medium text-primary-foreground transition-colors hover:bg-vermilion-deep"
        >
          {{ t('keyword.search') }}
        </button>
      </form>

      <div class="h-px bg-border/60" />

      <PoetryFilterChips
        :label="t('filter.dynasty')"
        :options="dynastyChips"
        :model-value="dynastyId"
        @update:model-value="setDynasty"
      />
    </div>

    <PoetryErrorState
      v-if="error"
      :title="error.statusMessage || t('common.loadError')"
      @retry="refresh"
    />

    <div v-else-if="status === 'pending' && !data" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <div v-for="index in 9" :key="index" class="h-32 animate-pulse rounded-xl border border-border/60 bg-card/60" />
    </div>

    <PoetryEmptyState
      v-else-if="!data?.data.length"
      :title="hasFilter ? t('authors.emptyTitle') : t('authors.emptyTitlePlain')"
      :description="emptyDescription"
    >
      <button
        v-if="hasFilter"
        type="button"
        class="mt-5 font-sans text-sm font-medium text-primary transition-opacity hover:opacity-80"
        @click="clearAll"
      >
        {{ t('common.clearFilters') }}
      </button>
    </PoetryEmptyState>

    <template v-else-if="data">
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <NuxtLink
          v-for="author in data.data"
          :key="author.id"
          :to="localePath(`/authors/${author.id}`)"
          class="group relative flex items-center gap-4 overflow-hidden rounded-xl border border-border/80 bg-card px-5 py-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-lift"
        >
          <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-background font-serif text-lg text-primary transition-colors group-hover:border-primary/40 group-hover:bg-accent/60">
            {{ author.name.slice(0, 1) }}
          </span>
          <span class="min-w-0 flex-1">
            <span class="flex items-center gap-2">
              <span class="truncate font-serif text-lg font-semibold tracking-[0.04em] text-foreground transition-colors group-hover:text-primary">
                {{ author.name }}
              </span>
              <span v-if="author.dynasty" class="shrink-0 rounded-full border border-border/70 px-2 py-0.5 font-sans text-[10px] text-muted-foreground">
                {{ author.dynasty }}
              </span>
            </span>
            <span class="mt-1.5 block font-sans text-xs text-muted-foreground">
              {{ formatNumber(author.poem_count) }} {{ t('authors.countSuffix') }}
            </span>
          </span>
        </NuxtLink>
      </div>

      <PoetryPager
        :page="page"
        :total-pages="data.pagination.total_pages ?? 1"
        @change="goPage"
      />
    </template>
  </div>
</template>
