<script setup lang="ts">
import type { Poem } from '#shared/types/poetry'
import { ArrowUpRight } from '@lucide/vue'
import { poemPath } from '#shared/utils/poem'

const props = withDefaults(
  defineProps<{
    poem: Poem
    /** 紧凑模式只展示前两句，用于列表与侧栏 */
    compact?: boolean
  }>(),
  { compact: false },
)

const { t } = useI18n()
const localePath = useLocalePath()

const lines = computed(() => props.poem.content.slice(0, props.compact ? 2 : 4))
const hasMore = computed(() => props.poem.content.length > lines.value.length)
const meta = computed(() => {
  const parts = [props.poem.author?.name ?? t('common.unknownAuthor')]
  if (props.poem.dynasty?.name) parts.push(props.poem.dynasty.name)
  return parts.join(' · ')
})
</script>

<template>
  <NuxtLink
    :to="localePath(poemPath(poem))"
    class="group relative flex h-full flex-col overflow-hidden rounded-xl border border-border/80 bg-card px-5 py-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-lift md:px-6"
  >
    <span class="absolute inset-y-0 left-0 w-[3px] origin-top scale-y-0 bg-primary transition-transform duration-300 group-hover:scale-y-100" />

    <div class="flex items-start justify-between gap-3">
      <h3 class="font-serif text-[17px] font-semibold leading-6 tracking-[0.03em] text-foreground transition-colors group-hover:text-primary">
        {{ poem.title }}
      </h3>
      <ArrowUpRight class="mt-1 h-4 w-4 shrink-0 text-primary/60 opacity-0 transition-all duration-300 group-hover:translate-x-0.5 group-hover:opacity-100" />
    </div>

    <p class="mt-2 font-sans text-[11px] tracking-[0.18em] text-muted-foreground">
      {{ meta }}
    </p>

    <div class="mt-4 flex-1 space-y-1.5 font-serif text-[15px] leading-7 text-foreground/80">
      <p v-for="(line, index) in lines" :key="index" class="truncate">
        {{ line }}
      </p>
    </div>

    <div class="mt-4 flex items-center justify-between gap-3 border-t border-border/60 pt-3 font-sans text-[11px] text-muted-foreground">
      <span class="truncate">{{ poem.type?.name ?? t('detail.typeFallback') }}</span>
      <span v-if="hasMore" class="shrink-0 text-muted-foreground/80">
        {{ t('author.poemsCount', { count: poem.content.length }) }}
      </span>
    </div>
  </NuxtLink>
</template>
