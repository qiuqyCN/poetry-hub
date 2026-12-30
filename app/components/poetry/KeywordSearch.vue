<script setup lang="ts">
import { Search, X } from '@lucide/vue'

type Scope = 'all' | 'title' | 'content'

const props = withDefaults(defineProps<{
  q?: string
  scope?: Scope
  loading?: boolean
  placeholder?: string
}>(), {
  q: '',
  scope: 'all',
  loading: false,
  placeholder: '',
})

const emit = defineEmits<{
  search: [value: { q: string; scope: Scope }]
  clear: []
}>()

const { t } = useI18n()

const keyword = ref(props.q ?? '')
const currentScope = ref<Scope>(props.scope ?? 'all')
const composing = ref(false)

watch(() => props.q, (value) => {
  const next = value ?? ''
  if (!composing.value && next !== keyword.value) keyword.value = next
})
watch(() => props.scope, (value) => {
  currentScope.value = value ?? 'all'
})

const scopes = computed<{ value: Scope; label: string }[]>(() => [
  { value: 'all', label: t('keyword.all') },
  { value: 'title', label: t('keyword.title') },
  { value: 'content', label: t('keyword.content') },
])

function submit() {
  const value = keyword.value.trim()
  if (!value) {
    emit('clear')
    return
  }
  emit('search', { q: value, scope: currentScope.value })
}

function chooseScope(value: Scope) {
  if (currentScope.value === value) return
  currentScope.value = value
  const text = keyword.value.trim()
  if (text) emit('search', { q: text, scope: value })
}

function clear() {
  keyword.value = ''
  emit('clear')
}
</script>

<template>
  <form class="flex flex-wrap items-center gap-x-2 gap-y-2" @submit.prevent="submit">
    <span class="mr-1 w-12 shrink-0 whitespace-nowrap font-sans text-[11px] tracking-[0.22em] text-muted-foreground">{{ t('filter.keyword') }}</span>
    <div class="relative min-w-[200px] flex-1 sm:max-w-sm">
      <Search class="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground/70" />
      <input
        v-model="keyword"
        type="search"
        maxlength="60"
        :placeholder="placeholder || t('keyword.placeholder')"
        class="h-9 w-full rounded-full border border-border/80 bg-background/70 pl-9 pr-8 font-sans text-[13px] text-foreground outline-none transition-colors placeholder:text-muted-foreground/60 focus:border-primary/40 focus:ring-2 focus:ring-primary/15"
        @compositionstart="composing = true"
        @compositionend="composing = false; submit()"
      >
      <button
        v-if="keyword"
        type="button"
        class="absolute right-2.5 top-1/2 -translate-y-1/2 cursor-pointer rounded-full p-0.5 text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
        :aria-label="t('keyword.clear')"
        @click="clear"
      >
        <X class="h-3.5 w-3.5" />
      </button>
    </div>

    <div class="flex w-full shrink-0 items-center justify-end gap-2.5 sm:w-auto sm:justify-start">
      <div class="inline-flex h-9 items-center rounded-full border border-border/70 bg-secondary/40 p-1">
        <button
          v-for="item in scopes"
          :key="item.value"
          type="button"
          class="h-7 cursor-pointer rounded-full px-3 font-sans text-[13px] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
          :aria-pressed="currentScope === item.value"
          :class="currentScope === item.value
            ? 'bg-primary/10 font-medium text-primary'
            : 'text-muted-foreground hover:bg-background/70 hover:text-foreground'"
          @click="chooseScope(item.value)"
        >
          {{ item.label }}
        </button>
      </div>

      <button
        type="submit"
        class="flex h-9 cursor-pointer items-center rounded-full bg-primary px-5 font-sans text-[13px] font-medium text-primary-foreground transition-colors hover:bg-vermilion-deep focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/35 focus-visible:ring-offset-2 focus-visible:ring-offset-card disabled:cursor-not-allowed disabled:opacity-60"
        :disabled="loading"
      >
        {{ t('keyword.search') }}
      </button>
    </div>
  </form>
</template>
