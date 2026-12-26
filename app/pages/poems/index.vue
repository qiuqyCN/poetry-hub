<script setup lang="ts">
import type { DynastyListResponse, PoemListResponse, PoetryTypeListResponse } from '#shared/types/poetry'
import { X } from '@lucide/vue'
import { poemKey } from '#shared/utils/poem'

useHead({ title: '诗词' })

const PAGE_SIZE = 24

const route = useRoute()
const { hasPrev, goNext, goPrev, resetCursors, pushQuery } = useCursorPager()

function text(key: string) {
  const value = route.query[key]
  return typeof value === 'string' ? value : ''
}

const filters = computed(() => ({
  dynasty: text('dynasty'),
  typeName: text('type_name'),
  author: text('author'),
  after: text('after'),
}))

const query = computed(() => ({
  page_size: PAGE_SIZE,
  dynasty: filters.value.dynasty || undefined,
  type_name: filters.value.typeName || undefined,
  author: filters.value.author || undefined,
  after: filters.value.after || undefined,
}))

const { data: dynasties } = await useFetch<DynastyListResponse>('/api/poetry/dynasties', { key: 'poems-dynasties' })
const { data: types } = await useFetch<PoetryTypeListResponse>('/api/poetry/types', { key: 'poems-types' })

const { data, status, error, refresh } = await useFetch<PoemListResponse>('/api/poetry/poems', {
  key: 'poems-list',
  query,
  watch: [query],
})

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

const hasFilter = computed(() => Boolean(filters.value.dynasty || filters.value.typeName || filters.value.author))

function setFilter(key: 'dynasty' | 'type_name', value: string) {
  resetCursors()
  pushQuery({ [key]: value || undefined, after: undefined })
}

function clearFilters() {
  resetCursors()
  void navigateTo('/poems')
}
</script>

<template>
  <div>
    <header class="mb-8">
      <p class="eyebrow">
        Collection
      </p>
      <div class="mt-3 flex flex-wrap items-end justify-between gap-4">
        <h1 class="font-serif text-3xl font-semibold tracking-[0.12em] text-foreground md:text-[2.5rem]">
          诗词卷帙
        </h1>
        <p class="pb-1.5 font-sans text-sm text-muted-foreground">
          <template v-if="data">
            共
            <span class="font-serif text-base font-medium text-foreground">{{ data.pagination.total.toLocaleString('zh-CN') }}</span>
            首
          </template>
          <template v-else>
            正在翻阅卷帙…
          </template>
        </p>
      </div>
    </header>

    <div class="mb-7 space-y-4 rounded-2xl border border-border/80 bg-card/70 p-4 md:p-5">
      <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span class="w-10 shrink-0 font-sans text-[11px] tracking-[0.22em] text-muted-foreground">朝代</span>
        <div class="flex flex-1 flex-wrap gap-1.5">
          <button
            type="button"
            class="rounded-full px-3.5 py-1.5 font-sans text-[13px] transition-colors"
            :class="!filters.dynasty ? 'bg-primary text-primary-foreground' : 'text-foreground/70 hover:bg-secondary hover:text-foreground'"
            @click="setFilter('dynasty', '')"
          >
            全部
          </button>
          <button
            v-for="item in dynastyOptions"
            :key="item.id"
            type="button"
            class="rounded-full px-3.5 py-1.5 font-sans text-[13px] transition-colors"
            :class="filters.dynasty === item.name ? 'bg-primary text-primary-foreground' : 'text-foreground/70 hover:bg-secondary hover:text-foreground'"
            @click="setFilter('dynasty', item.name)"
          >
            {{ item.name }}
          </button>
        </div>
      </div>

      <div class="h-px bg-border/60" />

      <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
        <span class="w-10 shrink-0 font-sans text-[11px] tracking-[0.22em] text-muted-foreground">体裁</span>
        <div class="flex flex-1 flex-wrap gap-1.5">
          <button
            type="button"
            class="rounded-full px-3.5 py-1.5 font-sans text-[13px] transition-colors"
            :class="!filters.typeName ? 'bg-primary text-primary-foreground' : 'text-foreground/70 hover:bg-secondary hover:text-foreground'"
            @click="setFilter('type_name', '')"
          >
            全部
          </button>
          <button
            v-for="item in typeOptions"
            :key="item.id"
            type="button"
            class="rounded-full px-3.5 py-1.5 font-sans text-[13px] transition-colors"
            :class="filters.typeName === item.name ? 'bg-primary text-primary-foreground' : 'text-foreground/70 hover:bg-secondary hover:text-foreground'"
            @click="setFilter('type_name', item.name)"
          >
            {{ item.name }}
          </button>
        </div>
      </div>

      <template v-if="hasFilter">
        <div class="h-px bg-border/60" />
        <div class="flex flex-wrap items-center gap-3">
          <span class="inline-flex items-center gap-2 rounded-full border border-primary/30 bg-accent/50 py-1 pl-3.5 pr-2 font-sans text-xs text-accent-foreground">
            <template v-if="filters.author">
              作者：<span class="font-serif text-sm">{{ filters.author }}</span>
            </template>
            <template v-else>
              已筛选
            </template>
            <button
              type="button"
              class="rounded-full p-0.5 transition-colors hover:bg-primary/15"
              aria-label="清空筛选"
              @click="clearFilters"
            >
              <X class="h-3.5 w-3.5" />
            </button>
          </span>
          <button
            type="button"
            class="font-sans text-xs text-muted-foreground transition-colors hover:text-primary"
            @click="clearFilters"
          >
            清空全部
          </button>
        </div>
      </template>
    </div>

    <PoetryErrorState
      v-if="error"
      :title="error.statusMessage || '没有加载出来'"
      @retry="refresh"
    />

    <div v-else-if="status === 'pending' && !data" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <PoetryPoemCardSkeleton v-for="index in 9" :key="index" />
    </div>

    <PoetryEmptyState
      v-else-if="!data?.data.length"
      title="没有符合条件的结果"
      description="换个朝代或体裁看看，也可以直接搜索诗句"
    >
      <NuxtLink to="/search" class="mt-5 font-sans text-sm font-medium text-primary transition-opacity hover:opacity-80">
        去搜索
      </NuxtLink>
    </PoetryEmptyState>

    <template v-else-if="data">
      <div class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <PoetryPoemCard v-for="poem in data.data" :key="poemKey(poem)" :poem="poem" compact />
      </div>
      <PoetryCursorNav
        :has-prev="hasPrev"
        :has-next="Boolean(data.pagination.next_cursor)"
        :disabled="status === 'pending'"
        @prev="goPrev"
        @next="goNext(data.pagination.next_cursor)"
      />
    </template>
  </div>
</template>
