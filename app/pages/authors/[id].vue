<script setup lang="ts">
import type { AuthorDetailResponse, PoemListResponse, Poem } from '#shared/types/poetry'
import { poemKey } from '#shared/utils/poem'

const route = useRoute()
const { t } = useI18n()
const localePath = useLocalePath()
const { lang, formatNumber } = usePoetryLang()
const siteUrl = useSiteUrl()

const authorId = computed(() => String(route.params.id ?? ''))

const { data: author, status: authorStatus, error: authorError, refresh: refreshAuthor } = await useAsyncData(
  () => `author-detail:${authorId.value}:${lang.value}`,
  async (): Promise<AuthorDetailResponse['data'] | null> => {
    if (!/^\d+$/.test(authorId.value)) return null
    try {
      const result = await $fetch<AuthorDetailResponse>(`/api/poetry/authors/${authorId.value}`, {
        query: { lang: lang.value },
      })
      return result.data
    } catch (err) {
      const statusCode = (err as { statusCode?: number; status?: number })?.statusCode
        ?? (err as { status?: number })?.status
      if (statusCode === 404) return null
      throw err
    }
  },
  { watch: [authorId, lang] },
)

const { data: poemData, status: poemStatus, error: poemError, refresh: refreshPoems } = await useAsyncData(
  () => `author-poems:${authorId.value}:${lang.value}`,
  async () => {
    if (!author.value) return null
    return $fetch<PoemListResponse>('/api/poetry/poems', {
      query: { author_id: authorId.value, page_size: 9, lang: lang.value },
    })
  },
  { watch: [authorId, lang, author] },
)

const poems = computed<Poem[]>(() => poemData.value?.data ?? [])
const totalPoems = computed(() => poemData.value?.pagination.total ?? 0)

usePageSeo({
  title: () => author.value?.name ?? t('author.seoFallback'),
  description: () => {
    const item = author.value
    if (!item) return t('author.seoDescriptionFallback')
    const dynasty = item.dynasty ? t('author.seoDescriptionDynasty', { dynasty: item.dynasty }) : ''
    const excerpt = item.description ? t('author.seoDescriptionExcerpt', { excerpt: item.description.slice(0, 80) }) : ''
    return t('author.seoDescription', { name: item.name, dynasty, excerpt })
  },
  path: () => route.fullPath,
  type: 'profile',
  breadcrumbs: () => {
    const item = author.value
    if (!item) return []
    return [
      { name: t('nav.home'), path: '/' },
      { name: t('nav.authors'), path: '/authors' },
      { name: item.name, path: `/authors/${item.id}` },
    ]
  },
  jsonLd: () => {
    const item = author.value
    if (!item) return null
    return {
      '@context': 'https://schema.org',
      '@type': 'Person',
      name: item.name,
      description: item.description || undefined,
      inLanguage: lang.value,
      url: `${siteUrl.value}${route.fullPath}`,
      knowsAbout: t('site.title'),
      isPartOf: { '@type': 'WebSite', name: t('site.name'), url: siteUrl.value },
    }
  },
})

const bioExpanded = ref(false)
const isLongBio = computed(() => (author.value?.description?.length ?? 0) > 120)

const allWorksTo = computed(() => localePath({
  path: '/poems',
  query: author.value
    ? { author_id: String(author.value.id), author: author.value.name }
    : { author_id: authorId.value },
}))

function retry() {
  void refreshAuthor()
  void refreshPoems()
}
</script>

<template>
  <div>
    <nav class="mb-8 flex items-center gap-2 font-sans text-xs text-muted-foreground">
      <NuxtLink :to="localePath('/')" class="transition-colors hover:text-primary">
        {{ t('nav.poems') }}
      </NuxtLink>
      <span class="text-border">/</span>
      <NuxtLink :to="localePath('/authors')" class="transition-colors hover:text-primary">
        {{ t('nav.authors') }}
      </NuxtLink>
      <span class="text-border">/</span>
      <span class="truncate text-foreground/70">{{ author?.name ?? authorId }}</span>
    </nav>

    <PoetryErrorState
      v-if="authorError"
      :title="t('author.errorTitle')"
      @retry="retry"
    />

    <PoetryEmptyState
      v-else-if="authorStatus === 'pending' && !author"
      :title="t('common.loading')"
    />

    <PoetryEmptyState
      v-else-if="!author"
      :title="t('author.errorTitle')"
      :description="t('author.errorDesc')"
    >
      <NuxtLink :to="localePath('/authors')" class="mt-5 font-sans text-sm font-medium text-primary transition-opacity hover:opacity-80">
        {{ t('nav.authors') }}
      </NuxtLink>
    </PoetryEmptyState>

    <template v-else>
      <header class="rounded-2xl border border-border/80 bg-card/70 p-6 md:p-8">
        <div class="flex flex-wrap items-center gap-5">
          <span class="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-primary/25 bg-accent/50 font-serif text-2xl text-primary">
            {{ author.name.slice(0, 1) }}
          </span>
          <div class="min-w-0 flex-1">
            <p class="eyebrow">
              {{ t('authors.eyebrow') }}
            </p>
            <div class="mt-2 flex flex-wrap items-center gap-3">
              <h1 class="font-serif text-3xl font-semibold tracking-[0.12em] text-foreground md:text-[2.5rem]">
                {{ author.name }}
              </h1>
              <span v-if="author.dynasty" class="rounded-full border border-border/80 bg-background/70 px-3 py-1 font-sans text-xs text-muted-foreground">
                {{ author.dynasty }}
              </span>
            </div>
            <p v-if="poemData" class="mt-3 font-sans text-sm text-muted-foreground">
              {{ t('author.poemsCount', { count: formatNumber(totalPoems) }) }}
            </p>
          </div>
          <NuxtLink
            :to="allWorksTo"
            class="shrink-0 rounded-full bg-primary px-5 py-2 font-sans text-sm text-primary-foreground transition-colors hover:bg-vermilion-deep"
          >
            {{ t('author.worksMore') }}
          </NuxtLink>
        </div>

        <div class="mt-7 border-t border-border/60 pt-6">
          <p class="eyebrow">
            {{ t('author.bioEyebrow') }}
          </p>
          <p
            v-if="author.description"
            class="mt-3 whitespace-pre-line font-serif text-[15px] leading-8 text-foreground/85"
            :class="!bioExpanded && isLongBio ? 'line-clamp-3' : ''"
          >
            {{ author.description }}
          </p>
          <p v-else class="mt-3 font-serif text-[15px] leading-8 text-muted-foreground">
            {{ t('author.noBio') }}
          </p>
          <button
            v-if="isLongBio"
            type="button"
            class="mt-2 font-sans text-xs text-primary transition-opacity hover:opacity-80"
            @click="bioExpanded = !bioExpanded"
          >
            {{ bioExpanded ? t('common.collapse') : t('common.expand') }}
          </button>
        </div>
      </header>

      <section class="mt-10">
        <PoetrySectionHeading
          :title="t('author.worksTitle')"
          :kicker="t('author.worksKicker')"
          :more-to="allWorksTo"
          :more-label="t('author.worksMore')"
        />

        <PoetryErrorState
          v-if="poemError"
          :title="poemError.statusMessage || t('common.loadError')"
          @retry="refreshPoems"
        />

        <div v-else-if="poemStatus === 'pending' && !poemData" class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <PoetryPoemCardSkeleton v-for="index in 6" :key="index" />
        </div>

        <PoetryEmptyState
          v-else-if="!poems.length"
          :title="t('author.emptyWorks')"
          :description="t('author.emptyWorksDesc')"
        />

        <div v-else class="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <PoetryPoemCard v-for="poem in poems" :key="poemKey(poem)" :poem="poem" compact />
        </div>
      </section>
    </template>
  </div>
</template>
