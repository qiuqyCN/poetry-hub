<script setup lang="ts">
import type { Poem, PoemListResponse, PoemResponse } from '#shared/types/poetry'
import { ArrowRight, RefreshCw } from '@lucide/vue'
import { isSamePoem, parsePoemSlug, poemPath } from '#shared/utils/poem'

const route = useRoute()

const authorName = computed(() => String(route.params.author ?? ''))
const slug = computed(() => String(route.params.title ?? ''))
const parsedTitle = computed(() => parsePoemSlug(slug.value).title)

/** 先按标题检索，找不到再翻作者的作品列表兜底 */
async function findPoem(author: string, title: string, key: string): Promise<Poem | null> {
  try {
    const result = await $fetch<PoemListResponse>('/api/poetry/search', {
      query: { q: title, type: 'title', page_size: 50 },
    })
    const hit = result.data.find(poem =>
      isSamePoem(poem, title, key) && (poem.author?.name ?? '佚名') === author,
    )
    if (hit) return hit
  } catch {
    // 检索无结果时继续按作者兜底
  }

  let after: string | undefined
  for (let index = 0; index < 5; index++) {
    const result = await $fetch<PoemListResponse>('/api/poetry/poems', {
      query: { author, page_size: 100, after },
    })
    const hit = result.data.find(poem => isSamePoem(poem, title, key))
    if (hit) return hit
    after = result.pagination.next_cursor
    if (!after) break
  }
  return null
}

const { data: poem, status, error, refresh } = await useAsyncData(
  () => `poem:${authorName.value}:${slug.value}`,
  async () => {
    const parsed = parsePoemSlug(slug.value)
    return findPoem(authorName.value, parsed.title, parsed.key)
  },
  { watch: [authorName, slug] },
)

useHead(() => ({
  title: poem.value?.title ?? parsedTitle.value ?? '诗词',
  meta: [
    {
      name: 'description',
      content: poem.value
        ? `${poem.value.author?.name ?? '佚名'}《${poem.value.title}》：${poem.value.content[0] ?? ''}`
        : '诗词文库',
    },
  ],
}))

const drawing = ref(false)
const drawFailed = ref(false)

async function drawSameAuthor() {
  const name = poem.value?.author?.name
  if (!name) return
  drawing.value = true
  drawFailed.value = false
  try {
    const result = await $fetch<PoemResponse>('/api/poetry/random', { query: { author: name } })
    await navigateTo(poemPath(result.data))
  } catch {
    drawFailed.value = true
  } finally {
    drawing.value = false
  }
}
</script>

<template>
  <div>
    <nav class="mb-8 flex items-center gap-2 font-sans text-xs text-muted-foreground">
      <NuxtLink to="/poems" class="transition-colors hover:text-primary">
        诗词
      </NuxtLink>
      <span class="text-border">/</span>
      <span>{{ authorName }}</span>
      <span class="text-border">/</span>
      <span class="truncate text-foreground/70">{{ poem?.title ?? parsedTitle }}</span>
    </nav>

    <PoetryErrorState
      v-if="error"
      :title="error.statusMessage || '没有加载出来'"
      @retry="refresh"
    />

    <PoetryEmptyState
      v-else-if="status === 'pending' && !poem"
      title="正在取卷"
      description="稍候片刻"
    />

    <PoetryEmptyState
      v-else-if="!poem"
      title="没有找到这首诗"
      description="链接可能已经失效，可以回到诗词列表重新找找"
    >
      <NuxtLink to="/poems" class="mt-5 font-sans text-sm font-medium text-primary transition-opacity hover:opacity-80">
        浏览诗词
      </NuxtLink>
    </PoetryEmptyState>

    <article v-else class="mx-auto max-w-3xl">
      <header class="text-center">
        <p class="eyebrow">
          {{ poem.type?.name ?? '古典诗词' }}
        </p>
        <h1 class="mt-4 font-serif text-3xl font-semibold tracking-[0.14em] text-foreground md:text-[2.75rem] md:leading-tight">
          {{ poem.title }}
        </h1>

        <div class="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 font-sans text-sm text-muted-foreground">
          <NuxtLink
            v-if="poem.author"
            :to="`/authors/${poem.author.id}`"
            class="group inline-flex items-center gap-2 transition-colors hover:text-primary"
          >
            <span class="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card font-serif text-[11px] text-foreground/70 transition-colors group-hover:border-primary/35 group-hover:text-primary">
              {{ poem.author.name.slice(0, 1) }}
            </span>
            <span class="font-serif text-[15px] text-foreground/85">{{ poem.author.name }}</span>
          </NuxtLink>
          <span v-else class="font-serif text-[15px] text-foreground/85">佚名</span>

          <template v-if="poem.dynasty">
            <span class="text-border">·</span>
            <NuxtLink :to="`/dynasties/${poem.dynasty.id}`" class="transition-colors hover:text-primary">
              {{ poem.dynasty.name }}
            </NuxtLink>
          </template>
          <template v-if="poem.type">
            <span class="text-border">·</span>
            <NuxtLink :to="`/types/${poem.type.id}`" class="transition-colors hover:text-primary">
              {{ poem.type.name }}
            </NuxtLink>
          </template>
        </div>
      </header>

      <div class="relative mt-9 overflow-hidden rounded-2xl border border-border bg-card px-6 py-12 shadow-paper md:px-16 md:py-16">
        <span class="pointer-events-none absolute inset-3 rounded-xl border border-border/50" />
        <span class="pointer-events-none absolute left-6 top-6 h-4 w-4 border-l border-t border-primary/40" />
        <span class="pointer-events-none absolute bottom-6 right-6 h-4 w-4 border-b border-r border-primary/40" />

        <div class="relative space-y-3 text-center font-serif text-[17px] leading-9 tracking-[0.05em] text-foreground/90 md:text-lg md:leading-10">
          <p v-for="(line, index) in poem.content" :key="index" class="break-words">
            {{ line }}
          </p>
        </div>

        <div class="relative mt-10 flex items-center justify-center gap-2">
          <span class="h-px w-8 bg-border" />
          <span class="h-1 w-1 rotate-45 bg-primary/50" />
          <span class="h-px w-8 bg-border" />
        </div>
        <div class="relative mt-5 flex justify-center">
          <PoetrySeal text="诗" size="sm" class="-rotate-6" />
        </div>
      </div>

      <div class="mt-7 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-5 py-2 font-sans text-sm text-foreground/80 transition-colors hover:border-primary/40 hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="drawing || !poem.author"
          @click="drawSameAuthor"
        >
          <RefreshCw class="h-3.5 w-3.5" :class="drawing ? 'animate-spin' : ''" />
          {{ drawing ? '正在抽诗' : '同作者再抽一首' }}
        </button>
        <NuxtLink
          v-if="poem.author"
          :to="{ path: '/poems', query: { author: poem.author.name } }"
          class="inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2 font-sans text-sm text-primary-foreground transition-colors hover:bg-vermilion-deep"
        >
          该作者全部作品
          <ArrowRight class="h-3.5 w-3.5" />
        </NuxtLink>
      </div>

      <p v-if="drawFailed" class="mt-3 text-center font-sans text-xs text-muted-foreground">
        这次没有抽到，稍后再试
      </p>
    </article>
  </div>
</template>
