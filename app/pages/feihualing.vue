<script setup lang="ts">
import type { Poem, PoemResponse } from '#shared/types/poetry'
import { RefreshCw, Search } from '@lucide/vue'
import { poemPath } from '#shared/utils/poem'

const route = useRoute()
const router = useRouter()
const { t } = useI18n()
const localePath = useLocalePath()
const { lang, isHant } = usePoetryLang()

const hotChars = computed(() => (isHant.value
  ? ['月', '花', '春', '風', '雪', '山', '水', '雲', '酒', '夢']
  : ['月', '花', '春', '风', '雪', '山', '水', '云', '酒', '梦']))

function validChar(value: unknown): string {
  if (typeof value !== 'string') return ''
  const chars = Array.from(value.trim())
  return chars.length === 1 ? chars[0]! : ''
}

const initialChar = validChar(route.query.char) || '月'
const charInput = ref(initialChar)
const activeChar = ref(initialChar)
const poem = ref<Poem | null>(null)
const loading = ref(false)
const initialLoaded = ref(false)
const errorText = ref('')

async function drawChar(char: string, updateUrl = true) {
  const value = Array.from(char.trim())
  if (value.length !== 1) {
    errorText.value = t('feihualing.errorChar')
    return
  }
  const target = value[0]!
  loading.value = true
  errorText.value = ''
  activeChar.value = target
  charInput.value = target
  if (updateUrl) {
    void router.replace({ path: localePath('/feihualing'), query: { char: target } })
  }
  try {
    const result = await $fetch<PoemResponse>('/api/poetry/random', {
      query: { char: target, lang: lang.value },
    })
    poem.value = result.data
  } catch (err) {
    poem.value = null
    const statusCode = (err as { statusCode?: number; status?: number })?.statusCode
      ?? (err as { status?: number })?.status
    if (statusCode === 404) {
      errorText.value = t('feihualing.errorEmpty', { char: target })
    } else {
      errorText.value = t('common.loadError')
    }
  } finally {
    loading.value = false
    initialLoaded.value = true
  }
}

function submitChar() {
  void drawChar(charInput.value)
}

function redraw() {
  void drawChar(activeChar.value, false)
}

function chooseHot(char: string) {
  void drawChar(char)
}

usePageSeo({
  title: () => t('feihualing.seoTitle'),
  description: () => t('feihualing.seoDescription'),
  path: () => route.fullPath,
  breadcrumbs: () => [
    { name: t('nav.home'), path: '/' },
    { name: t('nav.feihualing'), path: '/feihualing' },
  ],
})

// 切换语言后按 id 重取同一首诗在当前语言库中的版本
watch(lang, async () => {
  if (!initialLoaded.value) return
  const current = poem.value
  if (!current) {
    await drawChar(activeChar.value, false)
    return
  }
  loading.value = true
  errorText.value = ''
  try {
    const result = await $fetch<PoemResponse>(`/api/poetry/poems/${current.id}`, {
      query: { lang: lang.value },
    })
    poem.value = result.data
  } catch {
    await drawChar(activeChar.value, false)
  } finally {
    loading.value = false
  }
})

await drawChar(initialChar, false)

const lineParts = computed(() => {
  const char = activeChar.value
  if (!poem.value) return []
  return poem.value.content.map((line) => {
    if (!char) return [{ text: line, hit: false }]
    const pieces = line.split(char)
    const parts: { text: string; hit: boolean }[] = []
    pieces.forEach((piece, index) => {
      if (piece) parts.push({ text: piece, hit: false })
      if (index < pieces.length - 1) parts.push({ text: char, hit: true })
    })
    return parts
  })
})
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <header class="text-center">
      <p class="eyebrow">
        {{ t('feihualing.eyebrow') }}
      </p>
      <h1 class="mt-4 font-serif text-3xl font-semibold tracking-[0.16em] text-foreground md:text-[2.75rem]">
        {{ t('feihualing.title') }}
      </h1>
      <p class="mx-auto mt-4 max-w-lg font-sans text-sm leading-7 text-muted-foreground">
        {{ t('feihualing.subtitle') }}
      </p>
    </header>

    <form
      class="mx-auto mt-8 flex max-w-xl flex-wrap items-center justify-center gap-3 rounded-2xl border border-border/80 bg-card/70 p-4 md:p-5"
      @submit.prevent="submitChar"
    >
      <span class="font-serif text-sm tracking-[0.2em] text-muted-foreground">{{ t('feihualing.charLabel') }}</span>
      <div class="relative w-28">
        <Search class="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/60" />
        <input
          v-model="charInput"
          type="text"
          maxlength="2"
          :placeholder="t('feihualing.placeholder')"
          class="h-10 w-full rounded-full border border-border bg-background/80 pl-8 pr-2 text-center font-serif text-lg tracking-[0.2em] text-foreground outline-none transition-colors placeholder:font-sans placeholder:text-xs placeholder:tracking-normal placeholder:text-muted-foreground/55 focus:border-primary/45"
        >
      </div>
      <button
        type="submit"
        class="h-10 rounded-full bg-primary px-6 font-sans text-sm text-primary-foreground transition-colors hover:bg-vermilion-deep disabled:opacity-60"
        :disabled="loading"
      >
        {{ t('feihualing.button') }}
      </button>

      <div class="flex w-full flex-wrap items-center justify-center gap-1.5 border-t border-border/60 pt-3 font-sans text-xs">
        <span class="mr-1 text-muted-foreground">{{ t('feihualing.hotLabel') }}</span>
        <button
          v-for="char in hotChars"
          :key="char"
          type="button"
          class="flex h-7 w-7 items-center justify-center rounded-full border transition-colors"
          :class="activeChar === char
            ? 'border-primary/45 bg-accent/60 text-primary'
            : 'border-border/80 bg-background/60 text-foreground/75 hover:border-primary/40 hover:text-primary'"
          @click="chooseHot(char)"
        >
          {{ char }}
        </button>
      </div>
    </form>

    <p v-if="errorText" class="mt-5 rounded-xl border border-border bg-card/70 px-4 py-3 text-center font-sans text-sm text-muted-foreground">
      {{ errorText }}
    </p>

    <div v-if="loading && !poem" class="mt-8 flex items-center justify-center gap-3 rounded-2xl border border-border bg-card/60 px-6 py-16 font-sans text-sm text-muted-foreground">
      <RefreshCw class="h-4 w-4 animate-spin text-primary" />
      {{ t('common.loading') }}
    </div>

    <PoetryEmptyState
      v-else-if="!poem && !errorText"
      class="mt-8"
      :title="t('feihualing.emptyTitle')"
      :description="t('feihualing.emptyDesc')"
    />

    <article v-else-if="poem" class="relative mt-8 overflow-hidden rounded-2xl border border-border bg-card px-6 py-8 shadow-paper md:px-12 md:py-10">
      <span class="pointer-events-none absolute inset-3 rounded-xl border border-border/50" />

      <div class="relative flex flex-wrap items-center justify-between gap-2">
        <p class="eyebrow">
          {{ t('feihualing.contains', { char: activeChar, type: poem.type?.name ?? t('feihualing.poemFallback') }) }}
        </p>
        <p class="font-sans text-xs text-muted-foreground">
          {{ poem.author?.name ?? t('common.unknownAuthor') }}
          <template v-if="poem.dynasty?.name"> · {{ poem.dynasty.name }}</template>
        </p>
      </div>

      <h2 class="relative mt-4 text-center font-serif text-2xl font-semibold tracking-[0.12em] text-foreground md:text-[2rem]">
        {{ poem.title }}
      </h2>

      <div class="relative mt-7 space-y-2.5 text-center font-serif text-[17px] leading-9 tracking-[0.05em] text-foreground/90 md:text-lg md:leading-10">
        <p v-for="(parts, index) in lineParts" :key="index" class="break-words">
          <span
            v-for="(part, partIndex) in parts"
            :key="partIndex"
            :class="part.hit ? 'font-semibold text-primary' : ''"
          >{{ part.text }}</span>
        </p>
      </div>

      <div class="relative mt-8 flex flex-wrap items-center justify-center gap-3">
        <button
          type="button"
          class="inline-flex items-center gap-2 rounded-full border border-border bg-card/70 px-5 py-2 font-sans text-sm text-foreground/80 transition-colors hover:border-primary/40 hover:text-primary disabled:opacity-50"
          :disabled="loading"
          @click="redraw"
        >
          <RefreshCw class="h-3.5 w-3.5" :class="loading ? 'animate-spin' : ''" />
          {{ t('feihualing.drawAgain') }}
        </button>
        <NuxtLink
          :to="localePath(poemPath(poem))"
          class="inline-flex items-center rounded-full bg-primary px-5 py-2 font-sans text-sm text-primary-foreground transition-colors hover:bg-vermilion-deep"
        >
          {{ t('feihualing.viewPoem') }}
        </NuxtLink>
      </div>
    </article>
  </div>
</template>
