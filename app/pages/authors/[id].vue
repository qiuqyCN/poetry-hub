<script setup lang="ts">
import type { AuthorDetailResponse, PoemListResponse } from '#shared/types/poetry'
import { ChevronDown } from '@lucide/vue'
import { poemKey } from '#shared/utils/poem'

const route = useRoute()

const id = computed(() => String(route.params.id ?? ''))

const { data: authorData, error, refresh } = await useFetch<AuthorDetailResponse>(
  () => `/api/poetry/authors/${id.value}`,
  { key: `author-detail:${id.value}` },
)

const author = computed(() => authorData.value?.data ?? null)

const { data: poems } = await useAsyncData(
  () => `author-poems:${id.value}`,
  () => {
    if (!author.value) return Promise.resolve(null)
    return $fetch<PoemListResponse>('/api/poetry/poems', {
      query: { author_id: author.value.id, page_size: 12 },
    })
  },
  { watch: [id] },
)

useHead(() => ({
  title: author.value?.name ?? '作者',
  meta: [
    {
      name: 'description',
      content: author.value
        ? `${author.value.name}的诗词作品${author.value.dynasty ? `，${author.value.dynasty}代人` : ''}`
        : '诗词文库作者',
    },
  ],
}))

const paragraphs = computed(() =>
  (author.value?.description ?? '')
    .split(/\n+/)
    .map(item => item.trim())
    .filter(Boolean),
)

const descriptionText = computed(() => paragraphs.value.join('\n\n'))
const isLongDescription = computed(() => descriptionText.value.length > 160)
const expanded = ref(false)
</script>

<template>
  <div>
    <nav class="mb-8 flex items-center gap-2 font-sans text-xs text-muted-foreground">
      <NuxtLink to="/authors" class="transition-colors hover:text-primary">
        作者
      </NuxtLink>
      <span class="text-border">/</span>
      <span class="text-foreground/70">{{ author?.name ?? id }}</span>
    </nav>

    <PoetryErrorState
      v-if="error"
      :title="error.statusMessage || '没有找到这位作者'"
      description="作者编号可能已经失效，回到名录重新找找"
      @retry="refresh"
    />

    <template v-else-if="author">
      <header class="ink-panel relative overflow-hidden rounded-3xl px-7 py-8 text-paper md:px-11 md:py-10">
        <span class="pointer-events-none absolute -right-2 -top-10 select-none font-serif text-[12rem] font-semibold leading-none text-white/[0.055] md:text-[15rem]">
          {{ author.name.slice(0, 1) }}
        </span>

        <div class="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-6">
          <PoetrySeal :text="author.name.slice(0, 1)" size="lg" class="-rotate-3" />
          <div>
            <h1 class="font-serif text-3xl font-semibold tracking-[0.16em] text-paper md:text-4xl">
              {{ author.name }}
            </h1>
            <div class="mt-3 flex flex-wrap items-center gap-2.5 font-sans text-xs text-paper/65">
              <span
                v-if="author.dynasty"
                class="rounded-full border border-paper/20 bg-white/5 px-3 py-1 tracking-[0.18em]"
              >
                {{ author.dynasty }}
              </span>
              <span v-if="poems?.pagination.total" class="tracking-[0.12em]">
                存诗 {{ poems.pagination.total.toLocaleString('zh-CN') }} 首
              </span>
            </div>
            <p v-if="!paragraphs.length" class="mt-4 font-serif text-sm tracking-wide text-paper/50">
              生平事迹，史载不详。
            </p>
          </div>
        </div>
      </header>

      <section v-if="paragraphs.length" class="mt-5 rounded-2xl border border-border/80 bg-card/70 px-5 py-5 md:px-7 md:py-6">
        <div class="flex items-center gap-2.5">
          <span class="h-4 w-1 rounded-full bg-primary" />
          <p class="eyebrow">
            Biography · 作者简介
          </p>
        </div>
        <p
          class="mt-3 whitespace-pre-line font-serif text-[15px] leading-8 text-foreground/80"
          :class="!expanded && isLongDescription ? 'line-clamp-6' : ''"
        >
          {{ descriptionText }}
        </p>
        <button
          v-if="isLongDescription"
          type="button"
          class="mt-3 inline-flex items-center gap-1 font-sans text-xs text-primary transition-opacity hover:opacity-80"
          @click="expanded = !expanded"
        >
          {{ expanded ? '收起' : '展开全文' }}
          <ChevronDown class="h-3.5 w-3.5 transition-transform" :class="expanded ? 'rotate-180' : ''" />
        </button>
      </section>

      <section class="mt-12">
        <PoetrySectionHeading
          title="代表作品"
          kicker="Works"
          :more-to="`/poems?author=${encodeURIComponent(author.name)}`"
          more-label="全部作品"
        />

        <div v-if="poems?.data.length" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <PoetryPoemCard v-for="poem in poems.data" :key="poemKey(poem)" :poem="poem" compact />
        </div>
        <PoetryEmptyState
          v-else
          title="暂未收录作品"
          description="可以到诗词列表按作者名检索"
        />
      </section>
    </template>
  </div>
</template>
