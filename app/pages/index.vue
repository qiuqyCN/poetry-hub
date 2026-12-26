<script setup lang="ts">
import type { DynastyListResponse, DynastyWithStats, PoemResponse, PoetryTypeListResponse, StatisticsResponse } from '#shared/types/poetry'
import { ArrowRight, RefreshCw, Search } from '@lucide/vue'
import { poemPath } from '#shared/utils/poem'

useHead({ title: '首页' })

const { data: stats } = await useFetch<StatisticsResponse>('/api/poetry/stats', { key: 'home-stats' })
const { data: random, refresh: refreshRandom, status: randomStatus } = await useFetch<PoemResponse>('/api/poetry/random', { key: 'home-random' })
const { data: dynasties } = await useFetch<DynastyListResponse>('/api/poetry/dynasties', { key: 'home-dynasties' })
const { data: types } = await useFetch<PoetryTypeListResponse>('/api/poetry/types', { key: 'home-types' })

const poets = [
  { name: '李白', dynasty: '唐' },
  { name: '杜甫', dynasty: '唐' },
  { name: '王维', dynasty: '唐' },
  { name: '白居易', dynasty: '唐' },
  { name: '李商隐', dynasty: '唐' },
  { name: '苏轼', dynasty: '宋' },
  { name: '李清照', dynasty: '宋' },
  { name: '辛弃疾', dynasty: '宋' },
]

const hotKeywords = ['春', '月', '静夜思', '李白', '相思', '江南']

const keyword = ref('')

function submitSearch() {
  const value = keyword.value.trim()
  if (!value) return
  navigateTo({ path: '/search', query: { q: value } })
}

const totalPoems = computed(() => stats.value?.data.total_poems ?? 0)
const totalAuthors = computed(() => stats.value?.data.total_authors ?? 0)
const totalDynasties = computed(() =>
  (dynasties.value?.data ?? []).filter(item => item.poem_count > 0).length,
)

const mainDynasties = computed(() =>
  (dynasties.value?.data ?? [])
    .filter(item => item.poem_count > 0)
    .sort((a, b) => b.poem_count - a.poem_count)
    .slice(0, 7),
)

const mainTypes = computed(() => {
  const seen = new Set<string>()
  return (types.value?.data ?? [])
    .filter((item) => {
      if (!item.poem_count || item.name === '其他' || seen.has(item.name)) return false
      seen.add(item.name)
      return true
    })
    .sort((a, b) => b.poem_count - a.poem_count)
    .slice(0, 10)
})

function formatYear(year: number) {
  return year < 0 ? `前 ${Math.abs(year)}` : `${year}`
}

function yearRange(item: DynastyWithStats) {
  if (item.start_year == null || item.end_year == null) return ''
  return `${formatYear(item.start_year)} — ${formatYear(item.end_year)}`
}

function compactCount(value: number) {
  if (value >= 10000) return `${(value / 10000).toFixed(1).replace(/\.0$/, '')} 万`
  return value.toLocaleString('zh-CN')
}
</script>

<template>
  <div>
    <!-- 开卷：标题、搜索与今日一诗 -->
    <section class="relative mb-16 overflow-hidden rounded-3xl border border-border/70 bg-card/60 shadow-paper md:mb-20">
      <div class="pointer-events-none absolute -right-20 -top-24 h-72 w-72 rounded-full border border-primary/10" />
      <div class="pointer-events-none absolute -right-8 -top-12 h-48 w-48 rounded-full border border-primary/10" />
      <div class="pointer-events-none absolute right-16 top-10 h-24 w-24 rounded-full bg-primary/[0.06]" />
      <svg
        class="pointer-events-none absolute inset-x-0 bottom-0 h-32 w-full text-pine/[0.06] md:h-40"
        viewBox="0 0 1200 200"
        preserveAspectRatio="none"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M0 200V152c90-32 152-12 222-42 80-34 140 12 208-14 92-36 152 10 232-16 100-32 170 22 260-8 92-30 170 20 278-10v138z" />
      </svg>

      <div class="relative grid gap-10 p-6 sm:p-8 md:p-12 lg:grid-cols-[1.06fr_0.94fr] lg:items-center lg:gap-12">
        <div>
          <div class="flex items-center gap-3">
            <span class="h-px w-8 bg-primary" />
            <p class="eyebrow text-foreground/60">
              中国古典诗词 · 数字文库
            </p>
          </div>

          <h1 class="mt-5 font-serif text-[2.35rem] font-semibold leading-[1.22] tracking-[0.06em] text-foreground sm:text-5xl md:text-[3.4rem]">
            一卷诗书，<br>
            <span class="text-primary">千年风月</span>。
          </h1>

          <p class="mt-5 max-w-lg font-sans text-sm leading-7 text-muted-foreground md:text-[15px]">
            从先秦到明清，收录
            <span class="text-foreground/85">{{ totalPoems ? totalPoems.toLocaleString('zh-CN') : '三十四万' }}</span>
            首诗词、
            <span class="text-foreground/85">{{ totalAuthors ? totalAuthors.toLocaleString('zh-CN') : '一万三千' }}</span>
            位作者。按朝代、体裁与诗人翻阅，或直接搜一句记得的诗。
          </p>

          <form
            class="mt-8 flex max-w-xl items-center gap-2 rounded-2xl border border-border bg-card p-2 shadow-paper transition-all focus-within:border-primary/40 focus-within:ring-2 focus-within:ring-primary/10"
            @submit.prevent="submitSearch"
          >
            <Search class="ml-2.5 h-4 w-4 shrink-0 text-muted-foreground" />
            <input
              v-model="keyword"
              type="search"
              placeholder="搜诗句、诗人或题目"
              class="min-w-0 flex-1 bg-transparent px-1.5 py-2 font-sans text-[15px] text-foreground outline-none placeholder:text-muted-foreground/65"
            >
            <button
              type="submit"
              class="shrink-0 rounded-xl bg-primary px-6 py-2.5 font-sans text-sm font-medium text-primary-foreground transition-colors hover:bg-vermilion-deep"
            >
              搜寻
            </button>
          </form>

          <div class="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1.5 font-sans text-xs text-muted-foreground">
            <span class="text-[11px] tracking-[0.16em] text-muted-foreground/70">试试</span>
            <NuxtLink
              v-for="word in hotKeywords"
              :key="word"
              :to="{ path: '/search', query: { q: word } }"
              class="transition-colors hover:text-primary"
            >
              {{ word }}
            </NuxtLink>
          </div>

          <dl class="mt-9 grid max-w-lg grid-cols-3 divide-x divide-border/80 border-y border-border/70 py-4">
            <div class="pr-4">
              <dd class="font-serif text-2xl font-semibold tabular-nums text-foreground md:text-[28px]">
                {{ totalPoems ? totalPoems.toLocaleString('zh-CN') : '—' }}
              </dd>
              <dt class="mt-1.5 font-sans text-[11px] tracking-[0.2em] text-muted-foreground">
                收录诗词
              </dt>
            </div>
            <div class="px-4">
              <dd class="font-serif text-2xl font-semibold tabular-nums text-foreground md:text-[28px]">
                {{ totalAuthors ? totalAuthors.toLocaleString('zh-CN') : '—' }}
              </dd>
              <dt class="mt-1.5 font-sans text-[11px] tracking-[0.2em] text-muted-foreground">
                历代作者
              </dt>
            </div>
            <div class="pl-4">
              <dd class="font-serif text-2xl font-semibold tabular-nums text-foreground md:text-[28px]">
                {{ totalDynasties || '—' }}
              </dd>
              <dt class="mt-1.5 font-sans text-[11px] tracking-[0.2em] text-muted-foreground">
                朝代卷帙
              </dt>
            </div>
          </dl>
        </div>

        <div class="relative">
          <div class="relative overflow-hidden rounded-2xl border border-border/80 bg-card p-6 shadow-paper md:p-8">
            <span class="pointer-events-none absolute -bottom-6 -right-3 select-none font-serif text-[7rem] leading-none text-foreground/[0.04]">
              诗
            </span>
            <div class="relative flex items-center justify-between">
              <div class="flex items-center gap-2.5">
                <span class="h-4 w-1 rounded-full bg-primary" />
                <p class="font-sans text-[11px] font-medium tracking-[0.28em] text-foreground/70">
                  今日一诗
                </p>
              </div>
              <button
                type="button"
                class="group inline-flex items-center gap-1.5 rounded-full border border-border/80 px-3 py-1 font-sans text-[11px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
                :disabled="randomStatus === 'pending'"
                @click="refreshRandom()"
              >
                <RefreshCw
                  class="h-3 w-3 transition-transform duration-500"
                  :class="randomStatus === 'pending' ? 'animate-spin' : 'group-hover:rotate-90'"
                />
                换一首
              </button>
            </div>

            <div v-if="random?.data" class="relative mt-5">
              <h3 class="font-serif text-xl font-semibold tracking-[0.1em] text-foreground">
                {{ random.data.title }}
              </h3>
              <p class="mt-2 font-sans text-xs tracking-[0.14em] text-muted-foreground">
                {{ random.data.author?.name ?? '佚名' }}
                <template v-if="random.data.dynasty?.name"> · {{ random.data.dynasty.name }}</template>
              </p>

              <div class="my-5 flex items-center gap-2">
                <span class="h-px w-6 bg-primary/45" />
                <span class="h-1 w-1 rotate-45 bg-primary/55" />
                <span class="h-px flex-1 bg-border/70" />
              </div>

              <div class="space-y-2 text-center font-serif text-[15px] leading-8 tracking-[0.04em] text-foreground/85 md:text-base">
                <p v-for="(line, index) in random.data.content.slice(0, 6)" :key="index">
                  {{ line }}
                </p>
              </div>

              <div class="mt-6 flex items-center justify-between">
                <NuxtLink
                  :to="poemPath(random.data)"
                  class="group inline-flex items-center gap-1.5 font-sans text-xs font-medium text-primary"
                >
                  查看全诗
                  <ArrowRight class="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                </NuxtLink>
                <PoetrySeal text="诗" size="sm" class="-rotate-6 opacity-90" />
              </div>
            </div>
            <PoetryPoemCardSkeleton v-else class="mt-5 border-0 px-0 shadow-none" />
          </div>
        </div>
      </div>
    </section>

    <!-- 朝代 -->
    <section class="mb-16 md:mb-20">
      <PoetrySectionHeading title="朝代" kicker="Dynasties" more-to="/dynasties" more-label="全部朝代" />
      <div class="grid grid-cols-2 gap-3 md:grid-cols-4 md:gap-4">
        <NuxtLink
          v-for="item in mainDynasties"
          :key="item.id"
          :to="`/dynasties/${item.id}`"
          class="group relative overflow-hidden rounded-xl border border-border/80 bg-card px-5 py-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-lift"
        >
          <span class="pointer-events-none absolute -bottom-5 -right-1 select-none font-serif text-[5.5rem] font-semibold leading-none text-foreground/[0.05] transition-colors duration-300 group-hover:text-primary/[0.1]">
            {{ item.name.slice(0, 1) }}
          </span>
          <p class="relative font-serif text-xl font-semibold tracking-[0.14em] text-foreground">
            {{ item.name }}
          </p>
          <p class="relative mt-1.5 font-sans text-[10px] tracking-[0.16em] text-muted-foreground">
            {{ yearRange(item) }}
          </p>
          <p class="relative mt-5 font-sans text-xs text-muted-foreground">
            <span class="font-serif text-base font-medium text-foreground/85">{{ item.poem_count.toLocaleString('zh-CN') }}</span>
            首
          </p>
        </NuxtLink>

        <NuxtLink
          to="/dynasties"
          class="group relative flex flex-col justify-between overflow-hidden rounded-xl border border-primary/25 bg-accent/45 px-5 py-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-lift"
        >
          <span class="font-sans text-[10px] font-medium tracking-[0.26em] text-primary/75">MORE</span>
          <div>
            <p class="font-serif text-lg font-medium tracking-[0.12em] text-foreground">
              朝代总览
            </p>
            <span class="mt-2 inline-flex items-center gap-1 font-sans text-xs text-primary">
              按序浏览
              <ArrowRight class="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
            </span>
          </div>
        </NuxtLink>
      </div>
    </section>

    <!-- 体裁与名家 -->
    <section class="mb-16 grid gap-12 md:mb-20 lg:grid-cols-[1.05fr_0.95fr] lg:gap-12">
      <div>
        <PoetrySectionHeading title="体裁" kicker="Genres" more-to="/types" more-label="全部体裁" />
        <div class="rounded-2xl border border-border/80 bg-card/70 p-5 md:p-6">
          <div class="flex flex-wrap gap-2.5">
            <NuxtLink
              v-for="item in mainTypes"
              :key="item.id"
              :to="`/types/${item.id}`"
              class="inline-flex items-baseline gap-2 rounded-full border border-border/80 bg-background/60 px-4 py-2 font-serif text-[15px] text-foreground/80 transition-all hover:border-primary/40 hover:bg-accent/40 hover:text-foreground"
            >
              {{ item.name }}
              <span class="font-sans text-[10px] tracking-wide text-muted-foreground">{{ compactCount(item.poem_count) }}</span>
            </NuxtLink>
          </div>
          <div class="mt-5 flex items-center justify-between gap-4 border-t border-border/60 pt-4 font-sans text-xs text-muted-foreground">
            <span>诗、词、曲、赋，各体皆备</span>
            <NuxtLink to="/types" class="inline-flex shrink-0 items-center gap-1 text-primary transition-opacity hover:opacity-80">
              按分类查看
              <ArrowRight class="h-3.5 w-3.5" />
            </NuxtLink>
          </div>
        </div>
      </div>

      <div>
        <PoetrySectionHeading title="名家" kicker="Poets" more-to="/authors" more-label="作者名录" />
        <div class="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <NuxtLink
            v-for="poet in poets"
            :key="poet.name"
            :to="{ path: '/poems', query: { author: poet.name } }"
            class="group flex flex-col items-center rounded-xl border border-border/70 bg-card/70 px-3 py-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/35 hover:bg-card hover:shadow-lift"
          >
            <span class="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-background font-serif text-lg text-foreground/80 transition-colors group-hover:border-primary/30 group-hover:bg-accent group-hover:text-primary">
              {{ poet.name.slice(0, 1) }}
            </span>
            <p class="mt-3 font-serif text-[15px] font-medium tracking-[0.08em] text-foreground">
              {{ poet.name }}
            </p>
            <p class="mt-1 font-sans text-[10px] tracking-[0.2em] text-muted-foreground">
              {{ poet.dynasty }}
            </p>
          </NuxtLink>
        </div>
      </div>
    </section>

    <!-- 飞花令入口 -->
    <section class="ink-panel relative overflow-hidden rounded-3xl px-7 py-10 text-paper md:px-12 md:py-14">
      <span class="pointer-events-none absolute -right-3 -top-8 select-none font-serif text-[11rem] leading-none text-white/[0.05] md:text-[14rem]">
        令
      </span>
      <div class="relative flex flex-col gap-7 md:flex-row md:items-center md:justify-between md:gap-10">
        <div class="max-w-xl">
          <p class="font-sans text-[11px] font-medium uppercase tracking-[0.34em] text-paper/50">
            Feihualing · 飞花令
          </p>
          <h2 class="mt-3 font-serif text-2xl font-semibold tracking-[0.14em] text-paper md:text-3xl">
            以字会诗，一令飞花
          </h2>
          <p class="mt-3 font-sans text-sm leading-7 text-paper/65">
            任选一个汉字，从三十四万首诗词中随机抽一首含此字的作品，看古人在哪一句里写下了它。
          </p>
        </div>
        <NuxtLink
          to="/feihualing"
          class="inline-flex shrink-0 items-center gap-2 self-start rounded-full bg-paper px-6 py-3 font-sans text-sm font-medium text-pine-deep transition-all hover:bg-white hover:shadow-lg md:self-auto"
        >
          入席对诗
          <ArrowRight class="h-4 w-4" />
        </NuxtLink>
      </div>
    </section>
  </div>
</template>
