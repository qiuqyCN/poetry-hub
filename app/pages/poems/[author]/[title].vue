<script setup lang="ts">
import type { Poem, PoemListResponse, PoemResponse } from '#shared/types/poetry'
import type { NoteEntry, PoemState } from '#shared/types/user'
import { ArrowRight, Bookmark, BookmarkCheck, RefreshCw } from '@lucide/vue'
import { isSamePoem, parsePoemSlug, poemKey, poemPath } from '#shared/utils/poem'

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
    await navigateTo({ path: '/login', query: { redirect: route.fullPath } })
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
    favError.value = authErrorMessage(err, '操作失败，请稍后再试')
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
    await navigateTo({ path: '/login', query: { redirect: route.fullPath } })
    return
  }
  const content = noteDraft.value.trim()
  if (!content) {
    noteError.value = '笔记内容不能为空'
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
    noteMessage.value = '笔记已保存'
  } catch (err) {
    noteError.value = authErrorMessage(err, '保存失败，请稍后再试')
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
    noteMessage.value = '笔记已删除'
  } catch (err) {
    noteError.value = authErrorMessage(err, '删除失败，请稍后再试')
  } finally {
    noteSaving.value = false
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
          class="inline-flex items-center gap-2 rounded-full border px-5 py-2 font-sans text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-50"
          :class="favorited
            ? 'border-primary/45 bg-accent/55 text-primary'
            : 'border-border bg-card/70 text-foreground/80 hover:border-primary/40 hover:text-primary'"
          :disabled="favPending"
          @click="toggleFavorite"
        >
          <component :is="favorited ? BookmarkCheck : Bookmark" class="h-4 w-4" />
          {{ favorited ? '已收藏' : '收藏' }}
        </button>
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
      <p v-if="favError" class="mt-3 text-center font-sans text-xs text-primary">
        {{ favError }}
      </p>

      <PoetryPoemInsight v-if="poem" :poem="poem" />

      <section class="mt-10 rounded-2xl border border-border/80 bg-card/70 p-5 md:p-6">
        <div class="flex items-center gap-2.5">
          <span class="h-4 w-1 rounded-full bg-primary" />
          <p class="eyebrow">
            Notes · 我的笔记
          </p>
        </div>

        <template v-if="!user">
          <p class="mt-3 font-sans text-sm leading-7 text-muted-foreground">
            <NuxtLink :to="{ path: '/login', query: { redirect: route.fullPath } }" class="text-primary transition-opacity hover:opacity-80">
              登录
            </NuxtLink>
            后可以收藏这首诗，并写下属于你的笔记。
          </p>
        </template>

        <template v-else>
          <textarea
            v-model="noteDraft"
            rows="4"
            maxlength="2000"
            placeholder="写下你读这首诗的所感……"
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
                {{ noteConfirmDelete ? '确认删除' : '删除笔记' }}
              </button>
              <button
                type="button"
                class="rounded-full bg-primary px-5 py-2 font-sans text-sm text-primary-foreground transition-colors hover:bg-vermilion-deep disabled:opacity-60"
                :disabled="noteSaving"
                @click="saveNote"
              >
                {{ noteSaving ? '保存中…' : noteSaved ? '更新笔记' : '保存笔记' }}
              </button>
            </div>
          </div>
        </template>
      </section>
    </article>
  </div>
</template>
