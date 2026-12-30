<script setup lang="ts">
import type { AuthorListResponse, DynastyWithStats, PoemResponse, PoetryTypeWithStats, StatisticsResponse } from '#shared/types/poetry'
import { ArrowRight, RefreshCw, Search } from '@lucide/vue'
import { poemPath } from '#shared/utils/poem'

const { t } = useI18n()
const localePath = useLocalePath()
const router = useRouter()
const { lang, isHant, formatNumber } = usePoetryLang()
const siteUrl = useSiteUrl()

const hotKeywords = computed(() => (isHant.value
  ? ['明月', '春風', '相思', '江南', '故人']
  : ['明月', '春风', '相思', '江南', '故人']))

const hotPoets = computed(() => (isHant.value
  ? [
      { name: '李白', dynasty: '唐', desc: '詩仙 · 飄逸豪放' },
      { name: '杜甫', dynasty: '唐', desc: '詩聖 · 沉鬱頓挫' },
      { name: '蘇軾', dynasty: '宋', desc: '坡仙 · 曠達自在' },
      { name: '李清照', dynasty: '宋', desc: '易安 · 婉約清麗' },
      { name: '辛棄疾', dynasty: '宋', desc: '稼軒 · 豪放雄渾' },
      { name: '王維', dynasty: '唐', desc: '詩佛 · 空靈澄澈' },
    ]
  : [
      { name: '李白', dynasty: '唐', desc: '诗仙 · 飘逸豪放' },
      { name: '杜甫', dynasty: '唐', desc: '诗圣 · 沉郁顿挫' },
      { name: '苏轼', dynasty: '宋', desc: '坡仙 · 旷达自在' },
      { name: '李清照', dynasty: '宋', desc: '易安 · 婉约清丽' },
      { name: '辛弃疾', dynasty: '宋', desc: '稼轩 · 豪放雄浑' },
      { name: '王维', dynasty: '唐', desc: '诗佛 · 空灵澄澈' },
    ]))

const { data: stats } = await useAsyncData(
  () => `home-stats:${lang.value}`,
  () => $fetch<StatisticsResponse>('/api/poetry/stats', { query: { lang: lang.value } }),
  { watch: [lang] },
)
const { data: randomData, refresh: refreshRandom } = await useAsyncData(
  () => `home-random:${lang.value}`,
  () => $fetch<PoemResponse>('/api/poetry/random', { query: { lang: lang.value } }),
  { watch: [lang] },
)
const { data: popularAuthors } = await useAsyncData(
  () => `home-authors:${lang.value}`,
  () => $fetch<AuthorListResponse>('/api/poetry/authors', { query: { lang: lang.value, page_size: 6 } }),
  { watch: [lang] },
)

const statsData = computed(() => stats.value?.data ?? null)
const randomPoem = computed(() => randomData.value?.data ?? null)
const drawing = ref(false)
const drawFailed = ref(false)

const dynasties = computed<DynastyWithStats[]>(() =>
  (statsData.value?.poems_by_dynasty ?? [])
    .filter(item => item.poem_count > 0)
    .sort((a, b) => b.poem_count - a.poem_count)
    .slice(0, 8),
)

const typeList = computed<PoetryTypeWithStats[]>(() => {
  const seen = new Set<string>()
  return [...(statsData.value?.poems_by_type ?? [])]
    .filter((item) => {
      if (!item.poem_count || seen.has(item.name)) return false
      seen.add(item.name)
      return true
    })
    .sort((a, b) => b.poem_count - a.poem_count)
    .slice(0, 6)
})

const searchInput = ref('')
function submitSearch() {
  const q = searchInput.value.trim()
  if (!q) return
  void router.push({ path: localePath('/search'), query: { q } })
}

function searchQuick(word: string) {
  searchInput.value = word
  submitSearch()
}

async function drawPoem() {
  if (drawing.value) return
  drawing.value = true
  drawFailed.value = false
  try {
    await refreshRandom()
  } catch {
    drawFailed.value = true
  } finally {
    drawing.value = false
  }
}

function dynastyRange(item: DynastyWithStats) {
  if (item.start_year == null || item.end_year == null) return ''
  const format = (year: number) => {
    if (year >= 0) return String(year)
    return `${t('dynasties.yearPrefix')}${Math.abs(year)}`
  }
  return `${format(item.start_year)} – ${format(item.end_year)}`
}

usePageSeo({
  title: () => t('site.title'),
  description: () => t('home.seoDescription'),
  path: '/',
  jsonLd: () => ({
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: t('site.name'),
    alternateName: 'Poetry Hub',
    description: t('home.seoDescription'),
    inLanguage: lang.value,
    url: siteUrl.value,
    potentialAction: {
      '@type': 'SearchAction',
      target: `${siteUrl.value}${localePath('/search')}?q={search_term_string}`,
      'query-input': 'required name=search_term_string',
    },
  }),
})
</script>

<template>
  <div class="space-y-16 md:space-y-20">
    <section class="relative">
      <div class="grid gap-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center">
        <div>
          <p class="eyebrow">
            {{ t('home.eyebrow') }}
          </p>
          <h1 class="mt-5 font-serif text-4xl font-semibold leading-[1.25] tracking-[0.08em] text-foreground sm:text-5xl md:text-[3.5rem]">
            {{ t('home.heroLine1') }}
            <br>
            <span class="text-primary">{{ t('home.heroLine2') }}</span>
          </h1>
          <p class="mt-6 max-w-xl font-sans text-sm leading-7 text-muted-foreground md:text-[15px]">
            {{ statsData
              ? t('home.intro', {
                  poems: formatNumber(statsData.total_poems),
                  authors: formatNumber(statsData.total_authors),
                })
              : t('home.intro', { poems: t('home.poemsFallback'), authors: t('home.authorsFallback') }) }}
          </p>

          <form class="mt-7 flex max-w-lg gap-2.5" @submit.prevent="submitSearch">
            <div class="relative flex-1">
              <Search class="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground/70" />
              <input
                v-model="searchInput"
                type="search"
                maxlength="60"
                :placeholder="t('home.searchPlaceholder')"
                class="h-11 w-full rounded-full border border-border bg-card/80 pl-11 pr-4 font-serif text-[15px] text-foreground outline-none transition-colors placeholder:font-sans placeholder:text-muted-foreground/55 focus:border-primary/45 focus:ring-2 focus:ring-primary/10"
              >
            </div>
            <button
              type="submit"
              class="h-11 shrink-0 rounded-full bg-primary px-6 font-sans text-sm text-primary-foreground transition-colors hover:bg-vermilion-deep"
            >
              {{ t('home.searchButton') }}
            </button>
          </form>

          <div class="mt-4 flex flex-wrap items-center gap-2 font-sans text-xs text-muted-foreground">
            <span>{{ t('home.try') }}</span>
            <button
              v-for="word in hotKeywords"
              :key="word"
              type="button"
              class="rounded-full border border-border/80 bg-card/60 px-3 py-1 text-foreground/70 transition-colors hover:border-primary/40 hover:text-primary"
              @click="searchQuick(word)"
            >
              {{ word }}
            </button>
          </div>
        </div>

        <div class="relative">
          <div class="relative overflow-hidden rounded-2xl border border-border bg-card px-6 py-7 shadow-paper md:px-8 md:py-9">
            <span class="pointer-events-none absolute inset-3 rounded-xl border border-border/50" />
            <div class="relative flex items-center justify-between gap-3">
              <div class="flex items-center gap-2">
                <span class="h-1.5 w-1.5 rotate-45 bg-primary/60" />
                <p class="eyebrow">
                  {{ t('home.todayPoem') }}
                </p>
              </div>
              <button
                type="button"
                class="inline-flex items-center gap-1.5 rounded-full border border-border/80 bg-background/60 px-3 py-1 font-sans text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
                :disabled="drawing"
                @click="drawPoem"
              >
                <RefreshCw class="h-3 w-3" :class="drawing ? 'animate-spin' : ''" />
                {{ t('home.changePoem') }}
              </button>
            </div>

            <template v-if="randomPoem">
              <h2 class="relative mt-5 text-center font-serif text-2xl font-semibold tracking-[0.12em] text-foreground">
                {{ randomPoem.title }}
              </h2>
              <p class="relative mt-2 text-center font-sans text-xs tracking-[0.18em] text-muted-foreground">
                {{ randomPoem.author?.name ?? t('common.unknownAuthor') }}
                <template v-if="randomPoem.dynasty?.name"> · {{ randomPoem.dynasty.name }}</template>
              </p>
              <div class="relative mt-6 space-y-2 text-center font-serif text-[15px] leading-8 tracking-[0.04em] text-foreground/85 md:text-base">
                <p v-for="(line, index) in randomPoem.content.slice(0, 6)" :key="index" class="break-words">
                  {{ line }}
                </p>
              </div>
              <div class="relative mt-6 flex justify-center">
                <NuxtLink
                  :to="localePath(poemPath(randomPoem))"
                  class="group inline-flex items-center gap-1.5 font-sans text-xs text-primary transition-opacity hover:opacity-80"
                >
                  {{ t('home.viewPoem') }}
                  <ArrowRight class="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </NuxtLink>
              </div>
            </template>
            <div v-else class="relative flex h-64 flex-col items-center justify-center gap-3 font-sans text-sm text-muted-foreground">
              <RefreshCw class="h-5 w-5 animate-spin text-primary/60" />
              {{ t('common.loading') }}
            </div>
          </div>
          <p v-if="drawFailed" class="mt-2 text-center font-sans text-xs text-muted-foreground">
            {{ t('detail.drawFailed') }}
          </p>
        </div>
      </div>

      <div class="mt-12 grid grid-cols-3 gap-3 rounded-2xl border border-border/80 bg-card/60 px-4 py-5 md:mt-16 md:gap-6 md:px-8 md:py-6">
        <div class="text-center md:text-left">
          <p class="font-serif text-2xl font-semibold text-foreground md:text-3xl">
            {{ statsData ? formatNumber(statsData.total_poems) : '…' }}
          </p>
          <p class="mt-1.5 font-sans text-[11px] tracking-[0.18em] text-muted-foreground">
            {{ t('home.statPoems') }}
          </p>
        </div>
        <div class="border-l border-border/60 pl-4 text-center md:pl-6 md:text-left">
          <p class="font-serif text-2xl font-semibold text-foreground md:text-3xl">
            {{ statsData ? formatNumber(statsData.total_authors) : '…' }}
          </p>
          <p class="mt-1.5 font-sans text-[11px] tracking-[0.18em] text-muted-foreground">
            {{ t('home.statAuthors') }}
          </p>
        </div>
        <div class="border-l border-border/60 pl-4 text-center md:pl-6 md:text-left">
          <p class="font-serif text-2xl font-semibold text-foreground md:text-3xl">
            {{ statsData ? formatNumber(statsData.total_dynasties) : '…' }}
          </p>
          <p class="mt-1.5 font-sans text-[11px] tracking-[0.18em] text-muted-foreground">
            {{ t('home.statDynasties') }}
          </p>
        </div>
      </div>
    </section>

    <section>
      <PoetrySectionHeading
        :title="t('home.dynastyOverview')"
        :kicker="t('home.dynastyKicker')"
        :more-to="localePath('/dynasties')"
        :more-label="t('home.dynastyMore')"
      />
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <NuxtLink
          v-for="item in dynasties"
          :key="item.id"
          :to="localePath(`/dynasties/${item.id}`)"
          class="group relative overflow-hidden rounded-xl border border-border/80 bg-card px-5 py-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-lift"
        >
          <span class="absolute inset-y-0 left-0 w-[3px] origin-top scale-y-0 bg-primary transition-transform duration-300 group-hover:scale-y-100" />
          <div class="flex items-baseline justify-between gap-3">
            <h3 class="font-serif text-xl font-semibold tracking-[0.08em] text-foreground transition-colors group-hover:text-primary">
              {{ item.name }}
            </h3>
            <span v-if="dynastyRange(item)" class="font-sans text-[10px] tracking-wide text-muted-foreground">{{ dynastyRange(item) }}</span>
          </div>
          <p class="mt-2.5 font-sans text-xs text-muted-foreground">
            {{ formatNumber(item.poem_count) }} {{ t('common.poemUnit') }}
          </p>
        </NuxtLink>
      </div>
    </section>

    <section>
      <PoetrySectionHeading
        :title="t('types.title')"
        :kicker="t('home.genreKicker')"
        :more-to="localePath('/types')"
        :more-label="t('home.genreMore')"
      />
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <NuxtLink
          v-for="item in typeList"
          :key="item.id"
          :to="localePath(`/types/${item.id}`)"
          class="group rounded-xl border border-border/80 bg-card px-5 py-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-lift"
        >
          <div class="flex items-center justify-between gap-3">
            <h3 class="font-serif text-lg font-semibold tracking-[0.08em] text-foreground transition-colors group-hover:text-primary">
              {{ item.name }}
            </h3>
            <span class="font-sans text-[11px] text-muted-foreground">{{ formatNumber(item.poem_count) }} {{ t('common.poemUnit') }}</span>
          </div>
          <p class="mt-2 line-clamp-2 font-sans text-xs leading-5 text-muted-foreground">
            {{ item.description || t('home.genreNote') }}
          </p>
        </NuxtLink>
      </div>
    </section>

    <section>
      <PoetrySectionHeading
        :title="t('home.poetsMore')"
        :kicker="t('home.poetsKicker')"
        :more-to="localePath('/authors')"
        :more-label="t('common.viewAll')"
      />
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <template v-if="popularAuthors?.data?.length">
          <NuxtLink
            v-for="author in popularAuthors.data"
            :key="author.id"
            :to="localePath(`/authors/${author.id}`)"
            class="group flex items-center gap-4 rounded-xl border border-border/80 bg-card px-5 py-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-lift"
          >
            <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-background font-serif text-base text-primary transition-colors group-hover:border-primary/40 group-hover:bg-accent/60">
              {{ author.name.slice(0, 1) }}
            </span>
            <span class="min-w-0 flex-1">
              <span class="flex items-center gap-2">
                <span class="truncate font-serif text-base font-semibold tracking-[0.04em] text-foreground transition-colors group-hover:text-primary">
                  {{ author.name }}
                </span>
                <span v-if="author.dynasty" class="font-sans text-[10px] text-muted-foreground">{{ author.dynasty }}</span>
              </span>
              <span class="mt-1 block font-sans text-[11px] text-muted-foreground">
                {{ formatNumber(author.poem_count) }} {{ t('common.poemUnit') }}
              </span>
            </span>
          </NuxtLink>
        </template>
        <template v-else>
          <NuxtLink
            v-for="poet in hotPoets"
            :key="poet.name"
            :to="localePath({ path: '/authors', query: { q: poet.name } })"
            class="group flex items-center gap-4 rounded-xl border border-border/80 bg-card px-5 py-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-lift"
          >
            <span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-border bg-background font-serif text-base text-primary transition-colors group-hover:border-primary/40 group-hover:bg-accent/60">
              {{ poet.name.slice(0, 1) }}
            </span>
            <span class="min-w-0 flex-1">
              <span class="flex items-center gap-2">
                <span class="font-serif text-base font-semibold text-foreground transition-colors group-hover:text-primary">
                  {{ poet.name }}
                </span>
                <span class="font-sans text-[10px] text-muted-foreground">{{ poet.dynasty }}</span>
              </span>
              <span class="mt-1 block font-sans text-[11px] text-muted-foreground">{{ poet.desc }}</span>
            </span>
          </NuxtLink>
        </template>
      </div>
    </section>

    <section class="relative overflow-hidden rounded-2xl border border-primary/20 bg-gradient-to-br from-accent/70 via-card to-card px-6 py-9 md:px-10 md:py-11">
      <span class="pointer-events-none absolute -right-6 -top-8 font-serif text-[9rem] leading-none text-primary/[0.06] select-none md:text-[13rem]">令</span>
      <div class="relative flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
        <div class="max-w-xl">
          <p class="eyebrow">
            {{ t('home.feihuaEyebrow') }}
          </p>
          <h2 class="mt-3 font-serif text-2xl font-semibold tracking-[0.1em] text-foreground md:text-[32px]">
            {{ t('home.feihuaTitle') }}
          </h2>
          <p class="mt-3 font-sans text-sm leading-7 text-muted-foreground">
            {{ t('home.feihuaDesc') }}
          </p>
        </div>
        <NuxtLink
          :to="localePath('/feihualing')"
          class="group inline-flex w-fit shrink-0 items-center gap-2 rounded-full bg-primary px-6 py-2.5 font-sans text-sm text-primary-foreground transition-colors hover:bg-vermilion-deep"
        >
          {{ t('home.feihuaCta') }}
          <ArrowRight class="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
        </NuxtLink>
      </div>
    </section>
  </div>
</template>
