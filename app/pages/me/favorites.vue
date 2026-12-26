<script setup lang="ts">
import type { FavoriteEntry, FavoriteListResponse } from '#shared/types/user'
import { ArrowRight, Trash2 } from '@lucide/vue'
import { formatDate } from '#shared/utils/date'
import { poemPath } from '#shared/utils/poem'

definePageMeta({ middleware: 'auth' })

useHead({ title: '我的收藏' })

const PAGE_SIZE = 12
const route = useRoute()

const page = computed(() => {
  const value = route.query.page
  return Math.max(Number(typeof value === 'string' ? value : '') || 1, 1)
})

const query = computed(() => ({ page: page.value, page_size: PAGE_SIZE }))

const { data, status, error, refresh } = await useFetch<FavoriteListResponse>('/api/me/favorites', {
  key: 'me-favorites',
  query,
  watch: [query],
})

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
    actionError.value = authErrorMessage(err, '取消收藏失败，请稍后再试')
  } finally {
    pendingKey.value = ''
  }
}

function goPage(next: number) {
  void navigateTo({ path: '/me/favorites', query: next > 1 ? { page: String(next) } : {} })
}
</script>

<template>
  <div>
    <MeNav />

    <header class="mb-7">
      <p class="eyebrow">
        Favorites
      </p>
      <div class="mt-3 flex flex-wrap items-end justify-between gap-4">
        <h1 class="font-serif text-3xl font-semibold tracking-[0.12em] text-foreground md:text-[2.5rem]">
          我的收藏
        </h1>
        <p class="pb-1.5 font-sans text-sm text-muted-foreground">
          <template v-if="data">
            共
            <span class="font-serif text-base font-medium text-foreground">{{ data.pagination.total.toLocaleString('zh-CN') }}</span>
            首
          </template>
        </p>
      </div>
    </header>

    <p v-if="actionError" class="mb-5 rounded-xl border border-primary/25 bg-accent/45 px-4 py-2.5 font-sans text-xs text-primary">
      {{ actionError }}
    </p>

    <PoetryErrorState
      v-if="error"
      :title="error.statusMessage || '没有加载出来'"
      @retry="refresh"
    />

    <div v-else-if="status === 'pending' && !data" class="grid gap-4 sm:grid-cols-2">
      <PoetryPoemCardSkeleton v-for="index in 6" :key="index" />
    </div>

    <PoetryEmptyState
      v-else-if="!data?.data.length"
      title="还没有收藏的诗词"
      description="在诗词详情页点击「收藏」，喜欢的诗就会留在这里"
    >
      <NuxtLink to="/poems" class="mt-5 font-sans text-sm font-medium text-primary transition-opacity hover:opacity-80">
        去翻诗词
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
            <NuxtLink :to="poemPath(entry.poem)" class="min-w-0">
              <h3 class="font-serif text-[17px] font-semibold leading-6 tracking-[0.03em] text-foreground transition-colors group-hover:text-primary">
                {{ entry.poem.title }}
              </h3>
              <p class="mt-2 font-sans text-[11px] tracking-[0.18em] text-muted-foreground">
                {{ entry.poem.author?.name ?? '佚名' }}
                <template v-if="entry.poem.dynasty?.name"> · {{ entry.poem.dynasty.name }}</template>
              </p>
            </NuxtLink>
            <button
              type="button"
              class="shrink-0 rounded-full p-1.5 text-muted-foreground/70 transition-colors hover:bg-accent/60 hover:text-primary disabled:opacity-50"
              :disabled="pendingKey === entry.key"
              aria-label="取消收藏"
              title="取消收藏"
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
            <span>收藏于 {{ formatDate(entry.createdAt) }}</span>
            <NuxtLink :to="poemPath(entry.poem)" class="inline-flex shrink-0 items-center gap-1 text-primary transition-opacity hover:opacity-80">
              查看全诗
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
