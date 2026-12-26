<script setup lang="ts">
import type { Poem, PoemResponse } from '#shared/types/poetry'
import { ArrowRight, RefreshCw, Shuffle } from '@lucide/vue'
import { poemPath } from '#shared/utils/poem'

useHead({ title: '飞花令' })

const hotChars = ['春', '月', '风', '花', '雪', '山', '水', '云', '酒', '夜']

const { data: initial } = await useFetch<PoemResponse>('/api/poetry/random', {
  key: 'feihualing-initial',
  query: { char: '月' },
})

const input = ref('')
const char = ref('月')
const poem = ref<Poem | null>(initial.value?.data ?? null)
const loading = ref(false)
const errorMessage = ref('')

async function draw(value: string) {
  const target = value.trim().slice(0, 1)
  if (!target || loading.value) return
  if (!/^[\u4e00-\u9fff]$/.test(target)) {
    errorMessage.value = '请输入一个汉字'
    return
  }
  char.value = target
  loading.value = true
  errorMessage.value = ''
  try {
    const result = await $fetch<PoemResponse>('/api/poetry/random', { query: { char: target } })
    poem.value = result.data
  } catch {
    errorMessage.value = `没有抽到含「${target}」的诗，换一个字试试`
  } finally {
    loading.value = false
  }
}

function submit() {
  const value = input.value.trim()
  if (!value) return
  input.value = ''
  void draw(value)
}

const lines = computed(() => (poem.value?.content ?? []).map(line => line.split(char.value)))
</script>

<template>
  <div class="mx-auto max-w-3xl">
    <header class="text-center">
      <p class="eyebrow">
        Feihualing
      </p>
      <h1 class="mt-3 font-serif text-3xl font-semibold tracking-[0.16em] text-foreground md:text-[2.5rem]">
        飞花令
      </h1>
      <p class="mt-3 font-sans text-sm text-muted-foreground">
        输入一个字，从三十四万首诗词中，抽一首含此字的作品
      </p>
    </header>

    <!-- 令台 -->
    <section class="relative mt-9 overflow-hidden rounded-3xl border border-border/80 bg-card/70 px-5 py-8 text-center shadow-paper md:px-10 md:py-10">
      <div class="pointer-events-none absolute -left-16 -top-20 h-56 w-56 rounded-full border border-primary/10" />
      <div class="pointer-events-none absolute -right-10 -bottom-24 h-64 w-64 rounded-full border border-pine/10" />

      <div class="relative flex flex-col items-center">
        <p class="font-sans text-[11px] tracking-[0.3em] text-muted-foreground">
          令 字
        </p>

        <div class="relative mt-5 flex h-24 w-24 items-center justify-center">
          <span class="absolute -inset-2 rounded-full border border-dashed border-primary/20" />
          <span class="absolute inset-0 rounded-full border border-primary/25" />
          <span class="flex h-[68px] w-[68px] items-center justify-center rounded-full bg-primary font-serif text-[32px] font-semibold leading-none text-primary-foreground shadow-[0_12px_28px_-14px_rgba(130,40,25,0.8)]">
            {{ char }}
          </span>
        </div>

        <form
          class="mt-7 flex w-full max-w-md items-center gap-2 rounded-full border border-border bg-background p-1.5 pl-5 transition-all focus-within:border-primary/40 focus-within:ring-2 focus-within:ring-primary/10"
          @submit.prevent="submit"
        >
          <input
            v-model="input"
            type="text"
            maxlength="1"
            placeholder="输入一个汉字"
            class="min-w-0 flex-1 bg-transparent py-2 font-serif text-base text-foreground outline-none placeholder:font-sans placeholder:text-sm placeholder:text-muted-foreground/65"
          >
          <button
            type="submit"
            class="inline-flex shrink-0 items-center gap-1.5 rounded-full bg-primary px-5 py-2 font-sans text-sm font-medium text-primary-foreground transition-colors hover:bg-vermilion-deep disabled:opacity-60"
            :disabled="loading"
          >
            <Shuffle class="h-3.5 w-3.5" />
            抽诗
          </button>
        </form>

        <p v-if="errorMessage" class="mt-3 font-sans text-xs text-primary">
          {{ errorMessage }}
        </p>

        <div class="mt-5 flex flex-wrap items-center justify-center gap-2">
          <span class="mr-1 font-sans text-[11px] tracking-[0.16em] text-muted-foreground/70">常用字</span>
          <button
            v-for="item in hotChars"
            :key="item"
            type="button"
            class="flex h-9 w-9 items-center justify-center rounded-full border font-serif text-[15px] transition-all duration-300"
            :class="item === char
              ? 'border-primary bg-primary text-primary-foreground shadow-sm'
              : 'border-border bg-background text-foreground/75 hover:-translate-y-0.5 hover:border-primary/40 hover:text-primary'"
            @click="draw(item)"
          >
            {{ item }}
          </button>
        </div>
      </div>
    </section>

    <!-- 诗笺 -->
    <div class="mt-6">
      <div v-if="loading" class="rounded-2xl border border-border/80 bg-card px-6 py-12 shadow-paper">
        <PoetryPoemCardSkeleton class="border-0 px-0 shadow-none" />
      </div>

      <article
        v-else-if="poem"
        class="relative overflow-hidden rounded-2xl border border-border bg-card px-6 py-10 shadow-paper md:px-14 md:py-12"
      >
        <span class="pointer-events-none absolute inset-3 rounded-xl border border-border/50" />
        <span class="pointer-events-none absolute left-6 top-6 h-4 w-4 border-l border-t border-primary/40" />
        <span class="pointer-events-none absolute bottom-6 right-6 h-4 w-4 border-b border-r border-primary/40" />

        <div class="relative text-center">
          <p class="eyebrow text-primary/75">
            含「{{ char }}」 · {{ poem.type?.name ?? '诗词' }}
          </p>
          <h2 class="mt-3 font-serif text-2xl font-semibold tracking-[0.1em] text-foreground">
            {{ poem.title }}
          </h2>
          <p class="mt-2 font-sans text-xs tracking-[0.16em] text-muted-foreground">
            {{ poem.author?.name ?? '佚名' }}
            <template v-if="poem.dynasty?.name"> · {{ poem.dynasty.name }}</template>
          </p>

          <div class="mx-auto my-6 flex max-w-xs items-center gap-2">
            <span class="h-px flex-1 bg-border" />
            <span class="h-1 w-1 rotate-45 bg-primary/50" />
            <span class="h-px flex-1 bg-border" />
          </div>

          <div class="space-y-2.5 font-serif text-[17px] leading-9 tracking-[0.04em] text-foreground/90 md:text-lg md:leading-10">
            <p v-for="(parts, index) in lines" :key="index" class="break-words">
              <template v-for="(part, partIndex) in parts" :key="partIndex">{{ part }}<span v-if="partIndex < parts.length - 1" class="mx-px font-semibold text-primary underline decoration-primary/40 decoration-2 underline-offset-[5px]">{{ char }}</span></template>
            </p>
          </div>

          <div class="mt-9 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              class="inline-flex items-center gap-2 rounded-full border border-border bg-background/60 px-5 py-2 font-sans text-sm text-foreground/80 transition-colors hover:border-primary/40 hover:text-primary disabled:cursor-not-allowed disabled:opacity-50"
              :disabled="loading"
              @click="draw(char)"
            >
              <RefreshCw class="h-3.5 w-3.5" :class="loading ? 'animate-spin' : ''" />
              再换一首
            </button>
            <NuxtLink
              :to="poemPath(poem)"
              class="inline-flex items-center gap-1.5 rounded-full bg-primary px-5 py-2 font-sans text-sm text-primary-foreground transition-colors hover:bg-vermilion-deep"
            >
              查看全诗
              <ArrowRight class="h-3.5 w-3.5" />
            </NuxtLink>
          </div>
        </div>
      </article>

      <PoetryEmptyState
        v-else
        title="还没有抽到诗"
        description="换一个字再试试"
      />
    </div>
  </div>
</template>
