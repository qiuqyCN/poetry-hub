<script setup lang="ts">
import type { DynastyListResponse, PoemListResponse, SearchScope } from '#shared/types/poetry'
import { Search } from '@lucide/vue'
import { poemKey } from '#shared/utils/poem'

useHead({ title: '搜索' })

const PAGE_SIZE = 20

const route = useRoute()

function text(key: string) {
  const value = route.query[key]
  return typeof value === 'string' ? value : ''
}

const scopeLabels: { value: SearchScope; label: string }[] = [
  { value: 'all', label: '全部' },
  { value: 'title', label: '题目' },
  { value: 'content', label: '正文' },
  { value: 'author', label: '作者' },
]

const hotKeywords = ['春', '月', '静夜思', '李白', '相思', '江南', '风雪', '归雁']

const state = computed(() => ({
  q: text('q').trim(),
  scope: (['all', 'title', 'content', 'author'] as string[]).includes(text('type'))
    ? text('type') as SearchScope
    : 'all' as SearchScope,
  dynasty: text('dynasty'),
  page: Math.max(Number(text('page')) || 1, 1),
}))

const input = ref(state.value.q)
watch(() => state.value.q, (value) => {
  input.value = value
})

const { data: dynasties } = await useFetch<DynastyListResponse>('/api/poetry/dynasties', { key: 'search-dynasties' })

const dynastyOptions = computed(() =>
  (dynasties.value?.data ?? [])
    .filter(item => item.poem_count > 0)
    .sort((a, b) => b.poem_count - a.poem_count),
)

const { data, status, error, refresh } = await useAsyncData(
  () => `poem-search:${route.fullPath}`,
  () => {
    const { q, scope, dynasty, page } = state.value
    if (!q) return Promise.resolve(null)
    return $fetch<PoemListResponse>('/api/poetry/search', {
      query: {
        q,
        type: scope === 'all' ? undefined : scope,
        dynasty: dynasty || undefined,
        page,
        page_size: PAGE_SIZE,
      },
    })
  },
  { watch: [() => route.fullPath] },
)

function buildQuery(patch: Partial<Record<'q' | 'type' | 'dynasty' | 'page', string>>) {
  const next: Record<string, string> = {}
  const merged = {
    q: state.value.q,
    type: state.value.scope === 'all' ? '' : state.value.scope,
    dynasty: state.value.dynasty,
    ...patch,
  }
  if (merged.q) next.q = merged.q
  if (merged.type) next.type = merged.type
  if (merged.dynasty) next.dynasty = merged.dynasty
  if (patch.page && patch.page !== '1') next.page = patch.page
  return next
}

function submit() {
  const value = input.value.trim()
  if (!value) return
  void navigateTo({ path: '/search', query: buildQuery({ q: value, page: '1' }) })
}

function setScope(scope: SearchScope) {
  if (!state.value.q) return
  void navigateTo({ path: '/search', query: buildQuery({ type: scope === 'all' ? '' : scope, page: '1' }) })
}

function onDynastyChange(event: Event) {
  const value = (event.target as HTMLSelectElement).value
  if (!state.value.q) return
  void navigateTo({ path: '/search', query: buildQuery({ dynasty: value, page: '1' }) })
}

function goPage(page: number) {
  void navigateTo({ path: '/search', query: buildQuery({ page: String(page) }) })
}
</script>

<template>
  <div class="mx-auto max-w-5xl">
    <header class="text-center">
      <p class="eyebrow">
        Search
      </p>
      <h1 class="mt-3 font-serif text-3xl font-semibold tracking-[0.14em] text-foreground md:text-[2.5rem]">
        寻章摘句
      </h1>
      <p class="mt-3 font-sans text-sm text-muted-foreground">
        题目、诗句、作者，皆可入寻
      </p>
    </header>

    <form
      class="mx-auto mt-8 flex max-w-2xl items-center gap-2 rounded-2xl border border-border bg-card p-2 shadow-paper transition-all focus-within:border-primary/40 focus-within:ring-2 focus-within:ring-primary/10"
      @submit.prevent="submit"
    >
      <Search class="ml-2.5 h-4 w-4 shrink-0 text-muted-foreground" />
      <input
        v-model="input"
        type="search"
        placeholder="搜诗句、诗人或题目"
        class="min-w-0 flex-1 bg-transparent px-1.5 py-2 font-sans text-[15px] text-foreground outline-none placeholder:text-muted-foreground/65"
      >
      <button
        type="submit"
        class="shrink-0 rounded-xl bg-primary px-6 py-2.5 font-sans text-sm font-medium text-primary-foreground transition-colors hover:bg-vermilion-deep"
      >
        搜索
      </button>
    </form>

    <template v-if="!state.q">
      <div class="mx-auto mt-12 max-w-2xl text-center">
        <p class="font-serif text-[15px] leading-8 text-foreground/70">
          “熟读唐诗三百首，不会作诗也会吟。”
        </p>
        <p class="mt-1.5 font-sans text-[11px] tracking-[0.2em] text-muted-foreground">
          —— 孙洙《唐诗三百首序》
        </p>

        <div class="mt-10 flex flex-wrap justify-center gap-2.5">
          <NuxtLink
            v-for="word in hotKeywords"
            :key="word"
            :to="{ path: '/search', query: { q: word } }"
            class="rounded-full border border-border/80 bg-card/70 px-5 py-2 font-serif text-[15px] text-foreground/75 transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:bg-accent/40 hover:text-foreground"
          >
            {{ word }}
          </NuxtLink>
        </div>
      </div>
    </template>

    <template v-else>
      <div class="mt-6 flex flex-wrap items-center justify-between gap-3">
        <div class="inline-flex rounded-full border border-border/80 bg-card/70 p-1">
          <button
            v-for="item in scopeLabels"
            :key="item.value"
            type="button"
            class="rounded-full px-4 py-1.5 font-sans text-[13px] transition-colors"
            :class="state.scope === item.value
              ? 'bg-primary text-primary-foreground'
              : 'text-muted-foreground hover:text-foreground'"
            @click="setScope(item.value)"
          >
            {{ item.label }}
          </button>
        </div>

        <select
          class="rounded-full border border-border/80 bg-card py-2 pl-4 pr-9 font-sans text-[13px] text-foreground/80 outline-none transition-colors hover:border-primary/40 focus:border-primary/40"
          :value="state.dynasty"
          @change="onDynastyChange"
        >
          <option value="">
            全部朝代
          </option>
          <option v-for="item in dynastyOptions" :key="item.id" :value="item.name">
            {{ item.name }}
          </option>
        </select>
      </div>

      <p v-if="data" class="mt-7 font-sans text-sm text-muted-foreground">
        与「<span class="font-serif text-foreground">{{ state.q }}</span>」相关的结果共
        <span class="font-serif text-lg font-semibold text-primary">{{ data.pagination.total.toLocaleString('zh-CN') }}</span>
        条
      </p>

      <PoetryErrorState
        v-if="error"
        class="mt-6"
        :title="error.statusMessage || '没有加载出来'"
        @retry="refresh"
      />

      <div v-else-if="status === 'pending' && !data" class="mt-6 grid gap-4 sm:grid-cols-2">
        <PoetryPoemCardSkeleton v-for="index in 6" :key="index" />
      </div>

      <PoetryEmptyState
        v-else-if="data && !data.data.length"
        class="mt-6"
        title="没有搜到相关内容"
        description="换个说法，或者减少筛选条件"
      />

      <template v-else-if="data">
        <div class="mt-5 grid gap-4 sm:grid-cols-2">
          <PoetryPoemCard v-for="poem in data.data" :key="poemKey(poem)" :poem="poem" compact />
        </div>
        <PoetryPager
          :page="state.page"
          :total-pages="data.pagination.total_pages ?? 1"
          @change="goPage"
        />
      </template>
    </template>
  </div>
</template>
