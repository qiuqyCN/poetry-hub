<script setup lang="ts">
import type { DynastyListResponse, PoemListResponse } from '#shared/types/poetry'
import { poemKey } from '#shared/utils/poem'

const route = useRoute()
const { hasPrev, goNext, goPrev } = useCursorPager()

const id = computed(() => String(route.params.id ?? ''))
const after = computed(() => {
  const value = route.query.after
  return typeof value === 'string' ? value : ''
})

const { data: list } = await useFetch<DynastyListResponse>('/api/poetry/dynasties', {
  key: 'dynasty-list',
})

const dynasty = computed(() => (list.value?.data ?? []).find(item => String(item.id) === id.value) ?? null)

const { data, status, error, refresh } = await useAsyncData(
  () => `dynasty-poems:${id.value}:${after.value}`,
  () => {
    const item = dynasty.value
    if (!item) return Promise.resolve(null)
    return $fetch<PoemListResponse>('/api/poetry/poems', {
      query: { dynasty: item.name, page_size: 24, after: after.value || undefined },
    })
  },
  { watch: [id, after] },
)

useHead(() => ({
  title: dynasty.value?.name ?? '朝代',
  meta: [
    {
      name: 'description',
      content: dynasty.value
        ? `${dynasty.value.name}代诗词，共 ${dynasty.value.poem_count.toLocaleString('zh-CN')} 首`
        : '诗词文库朝代',
    },
  ],
}))

function formatYear(year: number) {
  return year < 0 ? `前 ${Math.abs(year)}` : `${year}`
}

const yearRange = computed(() => {
  const item = dynasty.value
  if (!item || item.start_year == null || item.end_year == null) return ''
  return `${formatYear(item.start_year)} — ${formatYear(item.end_year)}`
})
</script>

<template>
  <div>
    <nav class="mb-8 flex items-center gap-2 font-sans text-xs text-muted-foreground">
      <NuxtLink to="/dynasties" class="transition-colors hover:text-primary">
        朝代
      </NuxtLink>
      <span class="text-border">/</span>
      <span class="text-foreground/70">{{ dynasty?.name ?? id }}</span>
    </nav>

    <PoetryEmptyState
      v-if="!dynasty"
      title="没有找到这个朝代"
      description="编号可能已经失效，回到朝代列表重新看看"
    >
      <NuxtLink to="/dynasties" class="mt-5 font-sans text-sm font-medium text-primary transition-opacity hover:opacity-80">
        朝代列表
      </NuxtLink>
    </PoetryEmptyState>

    <template v-else>
      <header class="ink-panel relative overflow-hidden rounded-3xl px-7 py-9 text-paper md:px-11 md:py-12">
        <span class="pointer-events-none absolute -right-2 -top-10 select-none font-serif text-[12rem] font-semibold leading-none text-white/[0.055] md:text-[15rem]">
          {{ dynasty.name.slice(0, 1) }}
        </span>

        <div class="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-6">
          <PoetrySeal :text="dynasty.name.slice(0, 1)" size="lg" class="-rotate-3" />
          <div>
            <h1 class="font-serif text-3xl font-semibold tracking-[0.16em] text-paper md:text-4xl">
              {{ dynasty.name }}
            </h1>
            <div class="mt-3 flex flex-wrap items-center gap-2.5 font-sans text-xs text-paper/65">
              <span
                v-if="yearRange"
                class="rounded-full border border-paper/20 bg-white/5 px-3 py-1 tracking-[0.16em]"
              >
                {{ yearRange }}
              </span>
              <span class="tracking-[0.1em]">
                收录
                <span class="font-serif text-sm text-paper">{{ dynasty.poem_count.toLocaleString('zh-CN') }}</span>
                首
              </span>
              <template v-if="dynasty.author_count">
                <span class="text-paper/25">·</span>
                <span class="tracking-[0.1em]">
                  {{ dynasty.author_count.toLocaleString('zh-CN') }} 位作者
                </span>
              </template>
            </div>
          </div>
        </div>
      </header>

      <section class="mt-12">
        <PoetrySectionHeading title="收录诗词" kicker="Poems" />

        <PoetryErrorState
          v-if="error"
          :title="error.statusMessage || '没有加载出来'"
          @retry="refresh"
        />

        <div v-else-if="status === 'pending' && !data" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <PoetryPoemCardSkeleton v-for="index in 9" :key="index" />
        </div>

        <PoetryEmptyState
          v-else-if="data && !data.data.length"
          title="这个朝代还没有收录诗词"
        />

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
      </section>
    </template>
  </div>
</template>
