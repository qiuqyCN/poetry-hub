<script setup lang="ts">
import type { DynastyListResponse, PoemListResponse, SearchScope } from '#shared/types/poetry'
import { Search } from '@lucide/vue'
import { poemKey } from '#shared/utils/poem'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const localePath = useLocalePath()
const { lang, isHant, formatNumber } = usePoetryLang()

const PAGE_SIZE = 20

function text(key: string) {
  const value = route.query[key]
  return typeof value === 'string' ? value : ''
}

const q = computed(() => text('q').trim())
const scope = computed<SearchScope>(() => {
  const value = text('type')
  return ['all', 'title', 'content', 'author'].includes(value) ? value as SearchScope : 'all'
})
const dynastyId = computed(() => text('dynasty_id'))
const dynastyNameParam = computed(() => text('dynasty'))
const page = computed(() => Math.max(Number(text('page')) || 1, 1))

const scopes = computed<{ value: SearchScope; label: string }[]>(() => [
  { value: 'all', label: t('search.scopeAll') },
  { value: 'title', label: t('search.scopeTitle') },
  { value: 'content', label: t('search.scopeContent') },
  { value: 'author', label: t('search.scopeAuthor') },
])

const hotKeywords = computed(() => (isHant.value
  ? ['明月', '春風', '相思', '江南', '故人', '白雲', '青山', '秋雨']
  : ['明月', '春风', '相思', '江南', '故人', '白云', '青山', '秋雨']))
const hotPoets = computed(() => (isHant.value ? ['李白', '杜甫', '蘇軾', '李清照'] : ['李白', '杜甫', '苏轼', '李清照']))
const quote = computed(() => (isHant.value
  ? { text: '人生若只如初見，何事秋風悲畫扇。', author: '納蘭性德' }
  : { text: '人生若只如初见，何事秋风悲画扇。', author: '纳兰性德' }))

const { data: dynasties } = await useAsyncData(
  () => `search-dynasties:${lang.value}`,
  () => $fetch<DynastyListResponse>('/api/poetry/dynasties', { query: { lang: lang.value } }),
)
const dynastyOptions = computed(() =>
  (dynasties.value?.data ?? [])
    .filter(item => item.poem_count > 0)
    .sort((a, b) => b.poem_count - a.poem_count),
)
const dynastyChips = computed(() => dynastyOptions.value.map(item => ({ label: item.name, value: String(item.id) })))

const query = computed(() => ({
  lang: lang.value,
  q: q.value,
  type: scope.value,
  page_size: PAGE_SIZE,
  page: page.value,
  dynasty_id: dynastyId.value || undefined,
  dynasty: dynastyId.value ? undefined : dynastyNameParam.value || undefined,
}))

const { data, status, error, refresh } = await useAsyncData(
  () => `search-results:${JSON.stringify(query.value)}`,
  async () => {
    if (!q.value) return null
    return $fetch<PoemListResponse>('/api/poetry/search', { query: query.value })
  },
  { watch: [query] },
)

usePageSeo({
  title: () => q.value ? `${q.value} · ${t('nav.search')}` : t('nav.search'),
  description: () => t('search.seoDescription'),
  path: () => route.fullPath,
  noindex: () => Boolean(q.value),
})

const input = ref(q.value)
watch(q, value => { input.value = value })

function push(patch: Record<string, string | undefined>) {
  const next: Record<string, string> = {}
  for (const [key, value] of Object.entries({ ...route.query, ...patch })) {
    if (typeof value === 'string' && value) next[key] = value
  }
  if (!('page' in patch)) delete next.page
  void router.push({ path: localePath('/search'), query: next })
}

function submit() {
  const value = input.value.trim()
  if (!value) {
    setKeyword('', 'all')
    return
  }
  push({ q: value, dynasty_id: dynastyId.value || undefined, dynasty: dynastyNameParam.value || undefined })
}

function setKeyword(value: string, type: SearchScope) {
  input.value = value
  push({
    q: value || undefined,
    type: value && type !== 'all' ? type : undefined,
    dynasty_id: dynastyId.value || undefined,
    dynasty: dynastyNameParam.value || undefined,
  })
}

function quickSearch(value: string, type: SearchScope) {
  input.value = value
  push({
    q: value,
    type: type !== 'all' ? type : undefined,
    dynasty_id: dynastyId.value || undefined,
    dynasty: dynastyNameParam.value || undefined,
  })
}

function chooseScope(type: SearchScope) {
  if (q.value) {
    push({ type: type !== 'all' ? type : undefined })
    return
  }
  push({ type: type !== 'all' ? type : undefined })
}

function setDynasty(value: string) {
  push({ dynasty_id: value || undefined, dynasty: undefined })
}

function goPage(next: number) {
  push({ page: next > 1 ? String(next) : undefined })
}

function clearSearch() {
  input.value = ''
  void router.push({ path: localePath('/search') })
}
</script>

<template>
  <div>
    <header class="mb-8">
      <p class="eyebrow">
        {{ t('search.eyebrow') }}
      </p>
      <h1 class="mt-3 font-serif text-3xl font-semibold tracking-[0.12em] text-foreground md:text-[2.5rem]">
        {{ t('search.title') }}
      </h1>
      <p class="mt-3 font-sans text-sm text-muted-foreground">
        {{ t('search.subtitle') }}
      </p>
    </header>

    <form
      class="rounded-2xl border border-border/80 bg-card/75 p-4 shadow-paper md:p-6"
      @submit.prevent="submit"
    >
      <div class="flex flex-col gap-3 sm:flex-row">
        <div class="relative flex-1">
          <Search class="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/70" />
          <input
            v-model="input"
            type="search"
            maxlength="60"
            :placeholder="t('search.placeholder')"
            class="h-11 w-full rounded-full border border-border bg-background/80 pl-11 pr-4 font-serif text-[15px] text-foreground outline-none transition-colors placeholder:font-sans placeholder:text-muted-foreground/55 focus:border-primary/45 focus:ring-2 focus:ring-primary/10"
          >
        </div>
        <button
          type="submit"
          class="h-11 shrink-0 rounded-full bg-primary px-7 font-sans text-sm text-primary-foreground transition-colors hover:bg-vermilion-deep disabled:opacity-60"
          :disabled="status === 'pending'"
        >
          {{ t('search.button') }}
        </button>
      </div>

      <div class="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2">
        <span class="font-sans text-[11px] tracking-[0.22em] text-muted-foreground">{{ t('search.scopeLabel') }}</span>
        <div class="inline-flex rounded-full border border-border/80 bg-background/60 p-0.5">
          <button
            v-for="item in scopes"
            :key="item.value"
            type="button"
            class="rounded-full px-3.5 py-1 font-sans text-xs transition-colors"
            :class="scope === item.value ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'"
            @click="chooseScope(item.value)"
          >
            {{ item.label }}
          </button>
        </div>

        <PoetryFilterChips
          class="min-w-[260px] flex-1"
          :label="t('filter.dynasty')"
          :options="dynastyChips"
          :model-value="dynastyId"
          :all-label="t('common.allDynasties')"
          @update:model-value="setDynasty"
        />
      </div>

      <div class="mt-4 space-y-2.5 border-t border-border/60 pt-4 font-sans text-xs">
        <div class="flex flex-wrap items-center gap-2">
          <span class="w-12 shrink-0 text-muted-foreground">{{ t('home.try') }}</span>
          <button
            v-for="word in hotKeywords"
            :key="word"
            type="button"
            class="rounded-full border border-border/80 bg-background/60 px-3 py-1 text-foreground/75 transition-colors hover:border-primary/40 hover:text-primary"
            @click="quickSearch(word, 'all')"
          >
            {{ word }}
          </button>
          <button
            v-for="poet in hotPoets"
            :key="poet"
            type="button"
            class="rounded-full border border-border/80 bg-background/60 px-3 py-1 text-foreground/75 transition-colors hover:border-primary/40 hover:text-primary"
            @click="quickSearch(poet, 'author')"
          >
            {{ poet }}
          </button>
        </div>

        <div v-if="!q" class="border-t border-border/50 pt-4">
          <p class="font-serif text-sm leading-7 text-foreground/70">
            「{{ quote.text }}」
          </p>
          <p class="mt-2 font-sans text-[11px] tracking-[0.18em] text-muted-foreground">
            — {{ quote.author }}
          </p>
        </div>
      </div>
    </form>

    <div class="mt-8">
      <template v-if="q">
        <div class="mb-5 flex flex-wrap items-end justify-between gap-3">
          <p class="font-sans text-sm text-muted-foreground">
            {{ t('search.resultsPrefix', { q }) }}
            <span class="font-serif text-base font-medium text-foreground">{{ data ? formatNumber(data.pagination.total) : '…' }}</span>
            {{ t('search.resultsSuffix') }}
          </p>
          <button
            type="button"
            class="font-sans text-xs text-muted-foreground transition-colors hover:text-primary"
            @click="clearSearch"
          >
            {{ t('search.clear') }}
          </button>
        </div>

        <PoetryErrorState
          v-if="error"
          :title="error.statusMessage || t('common.loadError')"
          @retry="refresh"
        />

        <div v-else-if="status === 'pending' && !data" class="grid gap-4 sm:grid-cols-2">
          <PoetryPoemCardSkeleton v-for="index in 6" :key="index" />
        </div>

        <PoetryEmptyState
          v-else-if="!data?.data.length"
          :title="t('search.emptyTitle')"
          :description="t('search.emptyDesc')"
        />

        <template v-else-if="data">
          <div class="grid gap-4 sm:grid-cols-2">
            <PoetryPoemCard v-for="poem in data.data" :key="poemKey(poem)" :poem="poem" />
          </div>
          <PoetryPager
            :page="page"
            :total-pages="data.pagination.total_pages ?? 1"
            @change="goPage"
          />
        </template>
      </template>
    </div>
  </div>
</template>
