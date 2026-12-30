<script setup lang="ts">
import type { AuthorListResponse, AuthorWithStats } from '#shared/types/poetry'
import { Search, X } from '@lucide/vue'

const props = withDefaults(defineProps<{
  authorName?: string
  dynasty?: string
  label?: string
  placeholder?: string
}>(), {
  authorName: '',
  dynasty: '',
  label: '',
  placeholder: '',
})

const emit = defineEmits<{
  change: [value: { id: number; name: string } | null]
}>()

const { t } = useI18n()
const localePath = useLocalePath()
const { lang, formatNumber } = usePoetryLang()

const rootEl = ref<HTMLElement | null>(null)
const keyword = ref(props.authorName ?? '')
const suggestions = ref<AuthorWithStats[]>([])
const total = ref(0)
const open = ref(false)
const loading = ref(false)
const activeIndex = ref(-1)
const composing = ref(false)

let debounceTimer: ReturnType<typeof setTimeout> | undefined
let requestSeq = 0

watch(() => props.authorName, (value) => {
  const next = value ?? ''
  if (next !== keyword.value) keyword.value = next
})

function resetToSelected() {
  keyword.value = props.authorName ?? ''
  open.value = false
  activeIndex.value = -1
  loading.value = false
  requestSeq++
}

async function fetchSuggestions(q: string) {
  const requestId = ++requestSeq
  loading.value = true
  open.value = true
  try {
    const result = await $fetch<AuthorListResponse>('/api/poetry/authors', {
      query: {
        q,
        dynasty: props.dynasty || undefined,
        lang: lang.value,
        page_size: 8,
      },
    })
    if (requestId !== requestSeq) return
    suggestions.value = result.data
    total.value = result.pagination.total
    activeIndex.value = -1
  } catch {
    if (requestId !== requestSeq) return
    suggestions.value = []
    total.value = 0
    activeIndex.value = -1
  } finally {
    if (requestId === requestSeq) loading.value = false
  }
}

function scheduleSuggest() {
  if (debounceTimer) clearTimeout(debounceTimer)
  const q = keyword.value.trim()
  if (!q) {
    suggestions.value = []
    total.value = 0
    open.value = false
    loading.value = false
    activeIndex.value = -1
    return
  }
  debounceTimer = setTimeout(() => {
    void fetchSuggestions(q)
  }, 200)
}

function onInput(event: Event) {
  keyword.value = (event.target as HTMLInputElement).value
  if (!composing.value) scheduleSuggest()
}

function onCompositionStart() {
  composing.value = true
}

function onCompositionEnd() {
  composing.value = false
  scheduleSuggest()
}

function choose(item: AuthorWithStats) {
  keyword.value = item.name
  suggestions.value = []
  total.value = 0
  open.value = false
  activeIndex.value = -1
  requestSeq++
  emit('change', { id: item.id, name: item.name })
}

function clear() {
  if (debounceTimer) clearTimeout(debounceTimer)
  keyword.value = ''
  suggestions.value = []
  total.value = 0
  open.value = false
  loading.value = false
  activeIndex.value = -1
  requestSeq++
  emit('change', null)
}

function onKeydown(event: KeyboardEvent) {
  const count = suggestions.value.length
  if (event.key === 'ArrowDown') {
    event.preventDefault()
    if (!open.value) {
      scheduleSuggest()
      return
    }
    if (!count) return
    activeIndex.value = (activeIndex.value + 1) % count
  } else if (event.key === 'ArrowUp') {
    event.preventDefault()
    if (!count) return
    activeIndex.value = (activeIndex.value - 1 + count) % count
  } else if (event.key === 'Enter') {
    if (!open.value || !count || loading.value) return
    event.preventDefault()
    const item = suggestions.value[activeIndex.value >= 0 ? activeIndex.value : 0]
    if (item) choose(item)
  } else if (event.key === 'Escape') {
    event.preventDefault()
    resetToSelected()
  }
}

function onBlur() {
  setTimeout(() => {
    if (rootEl.value?.contains(document.activeElement)) return
    resetToSelected()
  }, 0)
}

function onDocumentPointerDown(event: PointerEvent) {
  if (!rootEl.value?.contains(event.target as Node)) {
    resetToSelected()
  }
}

onMounted(() => {
  document.addEventListener('pointerdown', onDocumentPointerDown)
})

onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onDocumentPointerDown)
  if (debounceTimer) clearTimeout(debounceTimer)
  requestSeq++
})
</script>

<template>
  <div ref="rootEl" class="flex flex-wrap items-center gap-x-3 gap-y-2">
    <span class="w-12 shrink-0 whitespace-nowrap font-sans text-[11px] tracking-[0.22em] text-muted-foreground">{{ label || t('filter.author') }}</span>
    <div class="relative min-w-[200px] flex-1 sm:max-w-xs">
      <Search class="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/70" />
      <input
        type="text"
        :value="keyword"
        :placeholder="placeholder || t('filter.authorPlaceholder')"
        maxlength="30"
        class="w-full rounded-full border border-border/80 bg-background/70 py-1.5 pl-8 pr-8 font-sans text-[13px] text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-primary/40"
        role="combobox"
        aria-autocomplete="list"
        :aria-expanded="open"
        @input="onInput"
        @keydown="onKeydown"
        @compositionstart="onCompositionStart"
        @compositionend="onCompositionEnd"
        @blur="onBlur"
      >
      <button
        v-if="keyword"
        type="button"
        class="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
        :aria-label="t('filter.clearAuthorAria')"
        @mousedown.prevent
        @click="clear"
      >
        <X class="h-3.5 w-3.5" />
      </button>

      <div
        v-if="open"
        class="absolute left-0 right-0 top-[calc(100%+6px)] z-30 overflow-hidden rounded-xl border border-border bg-card p-1 shadow-lift"
      >
        <p v-if="loading" class="px-3 py-2 font-sans text-xs text-muted-foreground">
          {{ t('filter.searching') }}
        </p>
        <p v-else-if="!suggestions.length" class="px-3 py-2 font-sans text-xs text-muted-foreground">
          {{ t('filter.noAuthor') }}
        </p>
        <template v-else>
          <ul role="listbox" class="max-h-72 overflow-y-auto">
            <li v-for="(item, index) in suggestions" :key="item.id">
              <button
                type="button"
                role="option"
                :aria-selected="index === activeIndex"
                class="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors"
                :class="index === activeIndex ? 'bg-accent/70' : 'hover:bg-secondary/70'"
                @mousedown.prevent
                @mouseenter="activeIndex = index"
                @click="choose(item)"
              >
                <span class="flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-border bg-background font-serif text-[11px] text-foreground/70">
                  {{ item.name.slice(0, 1) }}
                </span>
                <span class="min-w-0 flex-1">
                  <span class="block truncate font-serif text-sm text-foreground">{{ item.name }}</span>
                  <span class="mt-0.5 block font-sans text-[11px] text-muted-foreground">
                    <template v-if="item.dynasty">{{ item.dynasty }} · </template>{{ formatNumber(item.poem_count) }} {{ t('common.poemUnit') }}
                  </span>
                </span>
              </button>
            </li>
          </ul>
          <NuxtLink
            v-if="total > suggestions.length"
            :to="localePath({ path: '/authors', query: { q: keyword.trim(), ...(dynasty ? { dynasty } : {}) } })"
            class="mt-1 block border-t border-border/60 px-3 py-2 font-sans text-xs text-primary transition-opacity hover:opacity-80"
          >
            {{ t('filter.viewAllAuthors', { count: formatNumber(total) }) }}
          </NuxtLink>
        </template>
      </div>
    </div>
  </div>
</template>
