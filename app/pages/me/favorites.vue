<script setup lang="ts">
import type { FavoriteEntry, FavoriteListResponse } from '#shared/types/user'
import { ArrowRight, Trash2 } from '@lucide/vue'
import { formatDate } from '#shared/utils/date'
import { poemPath } from '#shared/utils/poem'

definePageMeta({ middleware: 'auth' })

const { t } = useI18n()
const localePath = useLocalePath()
const { lang, dateLocale, formatNumber } = usePoetryLang()

usePageSeo({
  title: () => t('favorites.seoTitle'),
  description: () => t('favorites.seoDescription'),
  noindex: true,
})

const PAGE_SIZE = 12
const route = useRoute()

const page = computed(() => {
  const value = route.query.page
  return Math.max(Number(typeof value === 'string' ? value : '') || 1, 1)
})

const query = computed(() => ({ page: page.value, page_size: PAGE_SIZE, lang: lang.value }))

const { data, status, error, refresh } = await useFetch<FavoriteListResponse>('/api/me/favorites', {
  key: computed(() => `me-favorites:${lang.value}`),
  query,
  watch: [lang, query],
})

function poemTo(poem: FavoriteEntry['poem']) {
  return poem.id ? localePath(poemPath(poem)) : localePath('/poems')
}

const pendingKey = ref('')
const actionError = ref('')

async function remove(entry: FavoriteEntry) {
  if (pendingKey.value) return
  actionError.value = ''
  pendingKey.value = entry.key
  try {
    await $fetch('/api/me/favorites', { method: 'DELETE', body: { key: entry.key } })
    await refresh()
  } catch (err) {
    actionError.value = authErrorMessage(err, t('favorites.removeError'))
  } finally {
    pendingKey.value = ''
  }
}

function goPage(next: number) {
  void navigateTo({ path: localePath('/me/favorites'), query: next > 1 ? { page: String(next) } : {} })
}
</script>

<template>
  <div>
    <MeNav />

    <header class="mb-7">
      <p class="eyebrow">
        {{ t('favorites.eyebrow') }}
      </p>
      <div class="mt-3 flex flex-wrap items-end justify-between gap-4">
        <h1 class="font-serif text-3xl font-semibold tracking-[0.12em] text-foreground md:text-[2.5rem]">
          {{ t('favorites.title') }}
        </h1>
        <p class="pb-1.5 font-sans text-sm text-muted-foreground">
          <template v-if="data">
            {{ t('favorites.totalPrefix') }}
            <span class="font-serif text-base font-medium text-foreground">{{ formatNumber(data.pagination.total) }}</span>
            {{ t('common.poemUnit') }}
          </template>
        </p>
      </div>
    </header>

    <p v-if="actionError" class="mb-5 rounded-xl border border-primary/25 bg-accent/45 px-4 py-2.5 font-sans text-xs text-primary">
      {{ actionError }}
    </p>

    <PoetryErrorState
      v-if="error"
      :title="error.statusMessage || t('common.loadError')"
      @retry="refresh"
    />

    <div v-else-if="status === 'pending' && !data" class="grid gap-4 sm:grid-cols-2">
      <PoetryPoemCardSkeleton v-for="index in 6" :key="index" />
    </div>

    <PoetryEmptyState
      v-else-if="!data?.data.length"
      :title="t('favorites.emptyTitle')"
      :description="t('favorites.emptyDesc')"
    >
      <NuxtLink :to="localePath('/poems')" class="mt-5 font-sans text-sm font-medium text-primary transition-opacity hover:opacity-80">
        {{ t('common.goPoems') }}
      </NuxtLink>
    </PoetryEmptyState>

    <template v-else-if="data">
      <div class="grid gap-4 sm:grid-cols-2">
        <article
          v-for="entry in data.data"
          :key="entry.key"
          class="group relative flex flex-col rounded-xl border border-border/80 bg-card px-5 py-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-lift md:px-6"
        >
          <div class="flex items-start justify-between gap-3">
            <NuxtLink :to="poemTo(entry.poem)" class="min-w-0">
              <h3 class="font-serif text-[17px] font-semibold leading-6 tracking-[0.03em] text-foreground transition-colors group-hover:text-primary">
                {{ entry.poem.title }}
              </h3>
              <p class="mt-2 font-sans text-[11px] tracking-[0.18em] text-muted-foreground">
                {{ entry.poem.author?.name ?? t('common.unknownAuthor') }}
                <template v-if="entry.poem.dynasty?.name"> · {{ entry.poem.dynasty.name }}</template>
              </p>
            </NuxtLink>
            <button
              type="button"
              class="shrink-0 rounded-full p-1.5 text-muted-foreground/70 transition-colors hover:bg-accent/60 hover:text-primary disabled:opacity-50"
              :disabled="pendingKey === entry.key"
              :aria-label="t('favorites.removeAria')"
              :title="t('favorites.removeAria')"
              @click="remove(entry)"
            >
              <Trash2 class="h-4 w-4" />
            </button>
          </div>

          <div class="mt-3 flex-1 space-y-1.5 font-serif text-[15px] leading-7 text-foreground/80">
            <p v-for="(line, index) in entry.poem.content.slice(0, 2)" :key="index" class="truncate">
              {{ line }}
            </p>
          </div>

          <div class="mt-4 flex items-center justify-between gap-3 border-t border-border/60 pt-3 font-sans text-[11px] text-muted-foreground">
            <span>{{ t('favorites.savedAt', { date: formatDate(entry.createdAt, dateLocale) }) }}</span>
            <NuxtLink :to="poemTo(entry.poem)" class="inline-flex shrink-0 items-center gap-1 text-primary transition-opacity hover:opacity-80">
              {{ t('favorites.viewPoem') }}
              <ArrowRight class="h-3 w-3" />
            </NuxtLink>
          </div>
        </article>
      </div>

      <PoetryPager
        :page="page"
        :total-pages="data.pagination.total_pages ?? 1"
        @change="goPage"
      />
    </template>
  </div>
</template>
