<script setup lang="ts">
import type { AuthorListResponse } from '#shared/types/poetry'
import { ChevronRight } from '@lucide/vue'

useHead({ title: '作者' })

const PAGE_SIZE = 24

const route = useRoute()

const page = computed(() => {
  const value = route.query.page
  return Math.max(Number(typeof value === 'string' ? value : '') || 1, 1)
})

const query = computed(() => ({ page: page.value, page_size: PAGE_SIZE }))

const { data, status, error, refresh } = await useFetch<AuthorListResponse>('/api/poetry/authors', {
  key: 'authors-list',
  query,
  watch: [query],
})

function goPage(next: number) {
  void navigateTo({ path: '/authors', query: next > 1 ? { page: String(next) } : {} })
}
</script>

<template>
  <div>
    <header class="mb-8">
      <p class="eyebrow">
        Poets
      </p>
      <div class="mt-3 flex flex-wrap items-end justify-between gap-4">
        <h1 class="font-serif text-3xl font-semibold tracking-[0.12em] text-foreground md:text-[2.5rem]">
          诗人名录
        </h1>
        <p class="pb-1.5 font-sans text-sm text-muted-foreground">
          <template v-if="data">
            共
            <span class="font-serif text-base font-medium text-foreground">{{ data.pagination.total.toLocaleString('zh-CN') }}</span>
            位
          </template>
          <template v-else>
            正在清点诗人名录…
          </template>
        </p>
      </div>
    </header>

    <PoetryErrorState
      v-if="error"
      :title="error.statusMessage || '没有加载出来'"
      @retry="refresh"
    />

    <div v-else-if="status === 'pending' && !data" class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
      <div v-for="index in 12" :key="index" class="h-[74px] animate-pulse rounded-xl border border-border/70 bg-card" />
    </div>

    <PoetryEmptyState
      v-else-if="!data?.data.length"
      title="名录暂时为空"
      description="稍后再来看"
    />

    <template v-else-if="data">
      <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <NuxtLink
          v-for="author in data.data"
          :key="author.id"
          :to="`/authors/${author.id}`"
          class="group flex items-center gap-4 rounded-xl border border-border/80 bg-card px-4 py-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-lift"
        >
          <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-border bg-background font-serif text-base text-foreground/75 transition-colors group-hover:border-primary/30 group-hover:bg-accent group-hover:text-primary">
            {{ author.name.slice(0, 1) }}
          </span>
          <div class="min-w-0 flex-1">
            <p class="truncate font-serif text-base font-medium tracking-[0.06em] text-foreground">
              {{ author.name }}
            </p>
            <p class="mt-1 font-sans text-[11px] tracking-[0.12em] text-muted-foreground">
              <template v-if="author.dynasty">{{ author.dynasty }} · </template>{{ author.poem_count.toLocaleString('zh-CN') }} 首
            </p>
          </div>
          <ChevronRight class="h-4 w-4 shrink-0 text-muted-foreground/50 transition-all duration-300 group-hover:translate-x-0.5 group-hover:text-primary" />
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
