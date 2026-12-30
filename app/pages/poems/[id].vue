<script setup lang="ts">
import type { Poem, PoemResponse } from '#shared/types/poetry'
import type { NoteEntry, PoemState } from '#shared/types/user'
import { ArrowRight, Bookmark, BookmarkCheck, RefreshCw } from '@lucide/vue'
import { poemKey, poemPath } from '#shared/utils/poem'

const route = useRoute()
const { t } = useI18n()
const localePath = useLocalePath()
const { lang } = usePoetryLang()
const siteUrl = useSiteUrl()

const poemId = computed(() => {
  const value = route.params.id
  return typeof value === 'string' ? value : ''
})

const { data: poem, status, error, refresh } = await useAsyncData(
  () => `poem:${poemId.value}:${lang.value}`,
  async (): Promise<Poem | null> => {
    if (!/^\d+$/.test(poemId.value)) return null
    try {
      const result = await $fetch<PoemResponse>(`/api/poetry/poems/${poemId.value}`, {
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
  { watch: [poemId, lang] },
)

usePageSeo({
  title: () => {
    const item = poem.value
    if (!item) return t('detail.breadcrumb')
    const author = item.author?.name ?? t('common.unknownAuthor')
    return `${item.title} · ${author}`
  },
  description: () => {
    const item = poem.value
    if (!item) return t('site.description')
    const author = item.author?.name ?? t('common.unknownAuthor')
    const dynasty = item.dynasty?.name ? `（${item.dynasty.name}）` : ''
    const lines = item.content.slice(0, 2).join('')
    return `${author}${dynasty}《${item.title}》：${lines.slice(0, 100)}`
  },
  path: () => route.fullPath,
  type: 'article',
  breadcrumbs: () => {
    const item = poem.value
    if (!item) return []
    return [
      { name: t('nav.home'), path: '/' },
      { name: t('nav.poems'), path: '/poems' },
      { name: item.title, path: poemPath(item) },
    ]
  },
  jsonLd: () => {
    const item = poem.value
    if (!item) return null
    return {
      '@context': 'https://schema.org',
      '@type': 'CreativeWork',
      name: item.title,
      author: {
        '@type': 'Person',
        name: item.author?.name ?? t('common.unknownAuthor'),
      },
      ...(item.dynasty?.name ? { temporalCoverage: item.dynasty.name } : {}),
      ...(item.type?.name ? { genre: item.type.name } : {}),
      text: item.content.join('\n'),
      inLanguage: lang.value,
      url: `${siteUrl.value}${route.fullPath}`,
      isPartOf: {
        '@type': 'WebSite',
        name: t('site.name'),
        url: siteUrl.value,
      },
    }
  },
})

const drawing = ref(false)
const drawFailed = ref(false)

async function drawSameAuthor() {
  const name = poem.value?.author?.name
  if (!name) return
  drawing.value = true
  drawFailed.value = false
  try {
    const result = await $fetch<PoemResponse>('/api/poetry/random', {
      query: { author: name, lang: lang.value },
    })
    await navigateTo(localePath(poemPath(result.data)))
  } catch {
    drawFailed.value = true
  } finally {
    drawing.value = false
  }
}

// 账号相关：收藏、足迹、笔记
const auth = useAuth()
await auth.load()
const { user } = auth

const currentKey = computed(() => (poem.value ? poemKey(poem.value) : ''))

const favorited = ref(false)
const favPending = ref(false)
const favError = ref('')

const noteDraft = ref('')
const noteSaved = ref('')
const noteSaving = ref(false)
const noteMessage = ref('')
const noteError = ref('')
const noteConfirmDelete = ref(false)

function resetUserState() {
  favorited.value = false
  favError.value = ''
  noteDraft.value = ''
  noteSaved.value = ''
  noteMessage.value = ''
  noteError.value = ''
  noteConfirmDelete.value = false
}

async function loadUserState() {
  resetUserState()
  const key = currentKey.value
  if (!user.value || !key || !poem.value) return
  try {
    const res = await $fetch<{ data: PoemState }>('/api/me/poem-state', { query: { key } })
    if (currentKey.value !== key) return
    favorited.value = res.data.favorited
    noteDraft.value = res.data.note?.content ?? ''
    noteSaved.value = res.data.note?.content ?? ''
  } catch {
    // 状态读取失败不影响读诗
  }
}

async function recordHistory() {
  if (!user.value || !poem.value) return
  try {
    await $fetch('/api/me/history', { method: 'POST', body: { poem: poem.value } })
  } catch {
    // 足迹记录失败不影响浏览
  }
}

onMounted(async () => {
  await loadUserState()
  await recordHistory()
})

watch(currentKey, async (key, oldKey) => {
  if (!key || key === oldKey) return
  await loadUserState()
  await recordHistory()
})

async function toggleFavorite() {
  if (!poem.value || favPending.value) return
  favError.value = ''
  if (!user.value) {
    await navigateTo({ path: localePath('/login'), query: { redirect: route.fullPath } })
    return
  }
  favPending.value = true
  const next = !favorited.value
  try {
    await $fetch('/api/me/favorites', {
      method: next ? 'POST' : 'DELETE',
      body: { poem: poem.value },
    })
    favorited.value = next
  } catch (err) {
    favError.value = authErrorMessage(err, t('detail.favError'))
  } finally {
    favPending.value = false
  }
}

function onNoteInput() {
  noteMessage.value = ''
  noteError.value = ''
  noteConfirmDelete.value = false
}

async function saveNote() {
  if (!poem.value || noteSaving.value) return
  noteMessage.value = ''
  noteError.value = ''
  if (!user.value) {
    await navigateTo({ path: localePath('/login'), query: { redirect: route.fullPath } })
    return
  }
  const content = noteDraft.value.trim()
  if (!content) {
    noteError.value = t('detail.noteEmptyError')
    return
  }
  noteSaving.value = true
  try {
    const res = await $fetch<{ data: NoteEntry }>('/api/me/notes', {
      method: 'PUT',
      body: { poem: poem.value, content },
    })
    noteDraft.value = res.data.content
    noteSaved.value = res.data.content
    noteMessage.value = t('detail.noteSaved')
  } catch (err) {
    noteError.value = authErrorMessage(err, t('detail.saveError'))
  } finally {
    noteSaving.value = false
  }
}

async function deleteNote() {
  if (!poem.value || noteSaving.value) return
  if (!noteConfirmDelete.value) {
    noteConfirmDelete.value = true
    noteMessage.value = ''
    noteError.value = ''
    return
  }
  noteSaving.value = true
  try {
    await $fetch('/api/me/notes', { method: 'DELETE', body: { poem: poem.value } })
    noteDraft.value = ''
    noteSaved.value = ''
    noteConfirmDelete.value = false
    noteMessage.value = t('detail.noteDeleted')
  } catch (err) {
    noteError.value = authErrorMessage(err, t('detail.deleteError'))
  } finally {
    noteSaving.value = false
  }
}

const allWorksTo = computed(() => localePath({
  path: '/poems',
  query: poem.value?.author
    ? { author_id: String(poem.value.author.id), author: poem.value.author.name }
    : {},
}))
</script>

<template>
  <div>
    <nav class="mb-8 flex items-center gap-2 font-sans text-xs text-muted-foreground">
      <NuxtLink :to="localePath('/poems')" class="transition-colors hover:text-primary">
        {{ t('detail.breadcrumb') }}
      </NuxtLink>
      <template v-if="poem?.author">
        <span class="text-border">/</span>
        <NuxtLink :to="localePath(`/authors/${poem.author.id}`)" class="transition-colors hover:text-primary">
          {{ poem.author.name }}
        </NuxtLink>
      </template>
      <span class="text-border">/</span>
      <span class="truncate text-foreground/70">{{ poem?.title ?? t('common.loading') }}</span>
    </nav>

    <PoetryErrorState
      v-if="error"
      :title="error.statusMessage || t('common.loadError')"
      @retry="refresh"
    />

    <PoetryEmptyState
      v-else-if="status === 'pending' && !poem"
      :title="t('detail.loadingTitle')"
      :description="t('detail.loadingDesc')"
    />

    <PoetryEmptyState
      v-else-if="!poem"
      :title="t('detail.notFoundTitle')"
      :description="t('detail.notFoundDesc')"
    >
      <NuxtLink :to="localePath('/poems')" class="mt-5 font-sans text-sm font-medium text-primary transition-opacity hover:opacity-80">
        {{ t('detail.browse') }}
      </NuxtLink>
    </PoetryEmptyState>

    <article v-else class="mx-auto max-w-3xl">
      <header class="text-center">
        <p class="eyebrow">
          {{ poem.type?.name ?? t('detail.typeFallback') }}
        </p>
        <h1 class="mt-4 font-serif text-3xl font-semibold tracking-[0.14em] text-foreground md:text-[2.75rem] md:leading-tight">
          {{ poem.title }}
        </h1>

        <div class="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 font-sans text-sm text-muted-foreground">
          <NuxtLink
            v-if="poem.author"
            :to="localePath(`/authors/${poem.author.id}`)"
            class="group inline-flex items-center gap-2 transition-colors hover:text-primary"
          >
            <span class="flex h-7 w-7 items-center justify-center rounded-full border border-border bg-card font-serif text-[11px] text-foreground/70 transition-colors group-hover:border-primary/35 group-hover:text-primary">
              {{ poem.author.name.slice(0, 1) }}
            </span>
            <span class="font-serif text-[15px] text-foreground/85">{{ poem.author.name }}</span>
          </NuxtLink>
          <span v-else class="font-serif text-[15px] text-foreground/85">{{ t('common.unknownAuthor') }}</span>

          <template v-if="poem.dynasty">
            <span class="text-border">·</span>
            <NuxtLink :to="localePath(`/dynasties/${poem.dynasty.id}`)" class="transition-colors hover:text-primary">
              {{ poem.dynasty.name }}
            </NuxtLink>
          </template>
          <template v-if="poem.type">
            <span class="text-border">·</span>
            <NuxtLink :to="localePath(`/types/${poem.type.id}`)" class="transition-colors hover:text-primary">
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
          <PoetrySeal :text="t('site.sealPoem')" size="sm" class="-rotate-6" />
        </div>
      </div>

      <div class="mt-7 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-full border px-5 py-2 font-sans text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50"
          :class="favorited
            ? 'border-primary/45 bg-accent/55 text-primary'
            : 'border-border bg-card/70 text-foreground/80 hover:border-primary/40 hover:text-primary'"
          :disabled="favPending"
          @click="toggleFavorite"
        >
          <component :is="favorited ? BookmarkCheck : Bookmark" class="h-4 w-4" />
          {{ favorited ? t('detail.favorited') : t('detail.favorite') }}
        </button>
        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-5 py-2 font-sans text-sm text-foreground/80 transition-colors hover:border-primary/40 hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
          :disabled="drawing || !poem.author"
          @click="drawSameAuthor"
        >
          <RefreshCw class="h-3.5 w-3.5" :class="drawing ? 'animate-spin' : ''" />
          {{ drawing ? t('detail.drawing') : t('detail.draw') }}
        </button>
        <NuxtLink
          v-if="poem.author"
          :to="allWorksTo"
          class="inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2 font-sans text-sm text-primary-foreground transition-colors hover:bg-vermilion-deep"
        >
          {{ t('detail.allWorks') }}
          <ArrowRight class="h-3.5 w-3.5" />
        </NuxtLink>
      </div>

      <p v-if="drawFailed" class="mt-3 text-center font-sans text-xs text-muted-foreground">
        {{ t('detail.drawFailed') }}
      </p>
      <p v-if="favError" class="mt-3 text-center font-sans text-xs text-primary">
        {{ favError }}
      </p>

      <PoetryPoemInsight v-if="poem" :poem="poem" :lang="lang" />

      <section class="mt-10 rounded-2xl border border-border/80 bg-card/70 p-5 md:p-6">
        <div class="flex items-center gap-2.5">
          <span class="h-4 w-1 rounded-full bg-primary" />
          <p class="eyebrow">
            {{ t('detail.notesEyebrow') }}
          </p>
        </div>

        <template v-if="!user">
          <p class="mt-3 font-sans text-sm leading-7 text-muted-foreground">
            <NuxtLink :to="{ path: localePath('/login'), query: { redirect: route.fullPath } }" class="text-primary transition-opacity hover:opacity-80">
              {{ t('detail.loginHintPrefix') }}
            </NuxtLink>
            {{ t('detail.loginHint') }}
          </p>
        </template>

        <template v-else>
          <textarea
            v-model="noteDraft"
            rows="4"
            maxlength="2000"
            :placeholder="t('detail.notePlaceholder')"
            class="mt-4 w-full resize-y rounded-xl border border-border bg-background px-4 py-3 font-serif text-[15px] leading-8 text-foreground outline-none transition-colors placeholder:text-muted-foreground/55 focus:border-primary/45 focus:ring-2 focus:ring-primary/10"
            @input="onNoteInput"
          />

          <div class="mt-3 flex flex-wrap items-center justify-between gap-3">
            <p v-if="noteMessage" class="font-sans text-xs text-pine">
              {{ noteMessage }}
            </p>
            <p v-else-if="noteError" class="font-sans text-xs text-primary">
              {{ noteError }}
            </p>
            <p v-else class="font-sans text-[11px] text-muted-foreground">
              {{ noteDraft.length }} / 2000
            </p>

            <div class="flex items-center gap-2">
              <button
                v-if="noteSaved"
                type="button"
                class="rounded-full border px-4 py-1.5 font-sans text-xs transition-colors disabled:opacity-50"
                :class="noteConfirmDelete
                  ? 'border-primary/45 bg-accent/55 text-primary'
                  : 'border-border text-foreground/75 hover:border-primary/40 hover:text-primary'"
                :disabled="noteSaving"
                @click="deleteNote"
              >
                {{ noteConfirmDelete ? t('detail.confirmDelete') : t('detail.deleteNote') }}
              </button>
              <button
                type="button"
                class="rounded-full bg-primary px-5 py-2 font-sans text-sm text-primary-foreground transition-colors hover:bg-vermilion-deep disabled:opacity-60"
                :disabled="noteSaving"
                @click="saveNote"
              >
                {{ noteSaving ? t('detail.savingNote') : noteSaved ? t('detail.updateNote') : t('detail.saveNote') }}
              </button>
            </div>
          </div>
        </template>
      </section>
    </article>
  </div>
</template>
