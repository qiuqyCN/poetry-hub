<script setup lang="ts">
import type { DynastyListResponse, DynastyWithStats } from '#shared/types/poetry'
import { ArrowUpRight } from '@lucide/vue'

useHead({ title: '朝代' })

const { data, error, refresh } = await useFetch<DynastyListResponse>('/api/poetry/dynasties', {
  key: 'dynasty-list',
})

const dynasties = computed(() =>
  [...(data.value?.data ?? [])]
    .filter(item => item.poem_count > 0)
    .sort((a, b) => b.poem_count - a.poem_count),
)

const totalPoems = computed(() =>
  dynasties.value.reduce((sum, item) => sum + item.poem_count, 0),
)

function formatYear(year: number) {
  return year < 0 ? `前 ${Math.abs(year)}` : `${year}`
}

function yearRange(item: DynastyWithStats) {
  if (item.start_year == null || item.end_year == null) return ''
  return `${formatYear(item.start_year)} — ${formatYear(item.end_year)}`
}

function share(count: number) {
  if (!totalPoems.value) return '0%'
  return `${Math.max((count / totalPoems.value) * 100, 2).toFixed(1)}%`
}
</script>

<template>
  <div>
    <header class="mb-8">
      <p class="eyebrow">
        Dynasties
      </p>
      <div class="mt-3 flex flex-wrap items-end justify-between gap-4">
        <h1 class="font-serif text-3xl font-semibold tracking-[0.12em] text-foreground md:text-[2.5rem]">
          朝代
        </h1>
        <p class="pb-1.5 font-sans text-sm text-muted-foreground">
          从先秦到明清，按诗词数量排序
        </p>
      </div>
    </header>

    <PoetryErrorState
      v-if="error"
      :title="error.statusMessage || '没有加载出来'"
      @retry="refresh"
    />

    <div v-else-if="!dynasties.length" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <div v-for="index in 6" :key="index" class="h-44 animate-pulse rounded-2xl border border-border/70 bg-card" />
    </div>

    <div v-else class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <NuxtLink
        v-for="item in dynasties"
        :key="item.id"
        :to="`/dynasties/${item.id}`"
        class="group relative overflow-hidden rounded-2xl border border-border/80 bg-card p-6 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-lift"
      >
        <span class="pointer-events-none absolute -bottom-6 -right-2 select-none font-serif text-[7.5rem] font-semibold leading-none text-foreground/[0.045] transition-colors duration-300 group-hover:text-primary/[0.09]">
          {{ item.name.slice(0, 1) }}
        </span>

        <div class="relative flex items-start justify-between gap-3">
          <div>
            <h2 class="font-serif text-2xl font-semibold tracking-[0.16em] text-foreground">
              {{ item.name }}
            </h2>
            <p class="mt-1.5 font-sans text-[10px] tracking-[0.18em] text-muted-foreground">
              {{ yearRange(item) }}
            </p>
          </div>
          <ArrowUpRight class="mt-1 h-4 w-4 text-muted-foreground/40 transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
        </div>

        <div class="relative mt-9">
          <div class="flex items-baseline justify-between gap-2 font-sans text-xs text-muted-foreground">
            <span>
              <span class="font-serif text-lg font-medium text-foreground/85">{{ item.poem_count.toLocaleString('zh-CN') }}</span>
              首
            </span>
            <span v-if="item.author_count">{{ item.author_count.toLocaleString('zh-CN') }} 位作者</span>
          </div>
          <div class="mt-3 h-1 overflow-hidden rounded-full bg-secondary">
            <div
              class="h-full rounded-full bg-primary/65 transition-colors duration-300 group-hover:bg-primary"
              :style="{ width: share(item.poem_count) }"
            />
          </div>
        </div>
      </NuxtLink>
    </div>
  </div>
</template>
