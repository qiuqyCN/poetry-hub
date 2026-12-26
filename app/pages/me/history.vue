<script setup lang="ts">
import type { HistoryEntry, HistoryListResponse } from '#shared/types/user'
import { formatDayLabel } from '#shared/utils/date'
import { poemKey } from '#shared/utils/poem'

definePageMeta({ middleware: 'auth' })

useHead({ title: '浏览足迹' })

const PAGE_SIZE = 20
const route = useRoute()

const page = computed(() => {
  const value = route.query.page
  return Math.max(Number(typeof value === 'string' ? value : '') || 1, 1)
})

const query = computed(() => ({ page: page.value, page_size: PAGE_SIZE }))

const { data, status, error, refresh } = await useFetch<HistoryListResponse>('/api/me/history', {
  key: 'me-history',
  query,
  watch: [query],
})

const groups = computed(() => {
  const map = new Map<string, { label: string; items: HistoryEntry[] }>()
  for (const item of data.value?.data ?? []) {
    const label = formatDayLabel(item.viewedAt)
    const group = map.get(label) ?? { label, items: [] }
    group.items.push(item)
    map.set(label, group)
  }
  return [...map.values()]
})

function goPage(next: number) {
  void navigateTo({ path: '/me/history', query: next > 1 ? { page: String(next) } : {} })
}
</script>

<template>
  <div>
    <MeNav />

    <header class="mb-7">
      <p class="eyebrow">
        History
      </p>
      <div class="mt-3 flex flex-wrap items-end justify-between gap-4">
        <h1 class="font-serif text-3xl font-semibold tracking-[0.12em] text-foreground md:text-[2.5rem]">
          浏览足迹
        </h1>
        <p class="pb-1.5 font-sans text-sm text-muted-foreground">
          <template v-if="data">
            共读过
            <span class="font-serif text-base font-medium text-foreground">{{ data.pagination.total.toLocaleString('zh-CN') }}</span>
            首
          </template>
        </p>
      </div>
    </header>

    <PoetryErrorState
      v-if="error"
      :title="error.statusMessage || '没有加载出来'"
      @retry="refresh"
    />

    <div v-else-if="status === 'pending' && !data" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <PoetryPoemCardSkeleton v-for="index in 6" :key="index" />
    </div>

    <PoetryEmptyState
      v-else-if="!data?.data.length"
      title="还没有留下足迹"
      description="翻开一首诗词，它就会出现在这里"
    >
      <NuxtLink to="/poems" class="mt-5 font-sans text-sm font-medium text-primary transition-opacity hover:opacity-80">
        去翻诗词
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
            <span class="font-sans text-xs text-muted-foreground">{{ group.items.length }} 首</span>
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
