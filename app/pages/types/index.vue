<script setup lang="ts">
import type { PoetryTypeListResponse, PoetryTypeWithStats } from '#shared/types/poetry'
import { ChevronRight } from '@lucide/vue'

useHead({ title: '体裁' })

const { data, error, refresh } = await useFetch<PoetryTypeListResponse>('/api/poetry/types', {
  key: 'poetry-types-list',
})

const groups = computed(() => {
  const map = new Map<string, PoetryTypeWithStats[]>()
  for (const item of data.value?.data ?? []) {
    if (!item.poem_count) continue
    const list = map.get(item.category) ?? []
    list.push(item)
    map.set(item.category, list)
  }
  return [...map.entries()]
    .map(([category, items]) => ({
      category,
      items: [...items].sort((a, b) => b.poem_count - a.poem_count),
      total: items.reduce((sum, item) => sum + item.poem_count, 0),
    }))
    .sort((a, b) => {
      const otherA = a.category === '其他' ? 1 : 0
      const otherB = b.category === '其他' ? 1 : 0
      return otherA - otherB || b.total - a.total
    })
})

function compactCount(value: number) {
  if (value >= 10000) return `${(value / 10000).toFixed(1).replace(/\.0$/, '')} 万`
  return value.toLocaleString('zh-CN')
}
</script>

<template>
  <div>
    <header class="mb-8">
      <p class="eyebrow">
        Genres
      </p>
      <div class="mt-3 flex flex-wrap items-end justify-between gap-4">
        <h1 class="font-serif text-3xl font-semibold tracking-[0.12em] text-foreground md:text-[2.5rem]">
          体裁
        </h1>
        <p class="pb-1.5 font-sans text-sm text-muted-foreground">
          诗、词、曲、赋，各有其体
        </p>
      </div>
    </header>

    <PoetryErrorState
      v-if="error"
      :title="error.statusMessage || '没有加载出来'"
      @retry="refresh"
    />

    <div v-else-if="!groups.length" class="grid gap-4 md:grid-cols-2">
      <div v-for="index in 4" :key="index" class="h-48 animate-pulse rounded-2xl border border-border/70 bg-card" />
    </div>

    <div v-else class="columns-1 gap-4 md:columns-2">
      <section
        v-for="group in groups"
        :key="group.category"
        class="mb-4 break-inside-avoid rounded-2xl border border-border/80 bg-card p-5 md:p-6"
      >
        <header class="flex items-center justify-between gap-4 border-b border-border/60 pb-4">
          <div class="flex items-center gap-2.5">
            <span class="h-4 w-1 rounded-full bg-primary" />
            <h2 class="font-serif text-lg font-semibold tracking-[0.14em] text-foreground">
              {{ group.category }}
            </h2>
          </div>
          <p class="font-sans text-xs text-muted-foreground">
            共 {{ group.total.toLocaleString('zh-CN') }} 首
          </p>
        </header>

        <div class="mt-2 space-y-0.5">
          <NuxtLink
            v-for="item in group.items"
            :key="item.id"
            :to="`/types/${item.id}`"
            class="group flex items-center justify-between gap-4 rounded-xl px-3 py-3 transition-colors hover:bg-secondary/70"
          >
            <div class="min-w-0">
              <p class="font-serif text-[15px] font-medium tracking-[0.05em] text-foreground transition-colors group-hover:text-primary">
                {{ item.name }}
              </p>
              <p v-if="item.description" class="mt-1 truncate font-sans text-[11px] text-muted-foreground">
                {{ item.description }}
              </p>
            </div>
            <div class="flex shrink-0 items-center gap-2.5">
              <span class="font-sans text-xs text-muted-foreground">{{ compactCount(item.poem_count) }} 首</span>
              <ChevronRight class="h-3.5 w-3.5 text-muted-foreground/40 transition-all duration-300 group-hover:translate-x-0.5 group-hover:text-primary" />
            </div>
          </NuxtLink>
        </div>
      </section>
    </div>
  </div>
</template>
