<script setup lang="ts">
import type { NoteEntry, NoteListResponse } from '#shared/types/user'
import { PenLine, Trash2 } from '@lucide/vue'
import { formatDateTime } from '#shared/utils/date'
import { poemPath } from '#shared/utils/poem'

definePageMeta({ middleware: 'auth' })

const { t } = useI18n()
const localePath = useLocalePath()
const { lang, dateLocale, formatNumber } = usePoetryLang()

usePageSeo({
  title: () => t('notes.seoTitle'),
  description: () => t('notes.seoDescription'),
  noindex: true,
})

const PAGE_SIZE = 10
const route = useRoute()

const page = computed(() => {
  const value = route.query.page
  return Math.max(Number(typeof value === 'string' ? value : '') || 1, 1)
})

const query = computed(() => ({ page: page.value, page_size: PAGE_SIZE, lang: lang.value }))

const { data, status, error, refresh } = await useFetch<NoteListResponse>('/api/me/notes', {
  key: computed(() => `me-notes:${lang.value}`),
  query,
  watch: [lang, query],
})

function poemTo(poem: NoteEntry['poem']) {
  return poem.id ? localePath(poemPath(poem)) : localePath('/poems')
}

const editingKey = ref('')
const draft = ref('')
const saving = ref(false)
const pendingKey = ref('')
const deleteConfirmKey = ref('')
const actionError = ref('')
const actionErrorKey = ref('')

function clearActionError() {
  actionError.value = ''
  actionErrorKey.value = ''
}

function startEdit(entry: NoteEntry) {
  editingKey.value = entry.key
  draft.value = entry.content
  deleteConfirmKey.value = ''
  clearActionError()
}

function cancelEdit() {
  editingKey.value = ''
  draft.value = ''
  clearActionError()
}

async function saveNote(entry: NoteEntry) {
  if (saving.value) return
  clearActionError()
  const content = draft.value.trim()
  if (!content) {
    actionError.value = t('notes.emptyError')
    actionErrorKey.value = entry.key
    return
  }
  saving.value = true
  try {
    await $fetch('/api/me/notes', {
      method: 'PUT',
      body: { poem: entry.poem, content },
    })
    editingKey.value = ''
    draft.value = ''
    await refresh()
  } catch (err) {
    actionError.value = authErrorMessage(err, t('notes.saveError'))
    actionErrorKey.value = entry.key
  } finally {
    saving.value = false
  }
}

async function deleteNote(entry: NoteEntry) {
  clearActionError()
  if (deleteConfirmKey.value !== entry.key) {
    deleteConfirmKey.value = entry.key
    return
  }
  if (pendingKey.value) return
  pendingKey.value = entry.key
  try {
    await $fetch('/api/me/notes', { method: 'DELETE', body: { key: entry.key } })
    deleteConfirmKey.value = ''
    if (editingKey.value === entry.key) cancelEdit()
    await refresh()
  } catch (err) {
    actionError.value = authErrorMessage(err, t('notes.deleteError'))
    actionErrorKey.value = entry.key
  } finally {
    pendingKey.value = ''
  }
}

function goPage(next: number) {
  cancelEdit()
  void navigateTo({ path: localePath('/me/notes'), query: next > 1 ? { page: String(next) } : {} })
}
</script>

<template>
  <div>
    <MeNav />

    <header class="mb-7">
      <p class="eyebrow">
        {{ t('notes.eyebrow') }}
      </p>
      <div class="mt-3 flex flex-wrap items-end justify-between gap-4">
        <h1 class="font-serif text-3xl font-semibold tracking-[0.12em] text-foreground md:text-[2.5rem]">
          {{ t('notes.title') }}
        </h1>
        <p class="pb-1.5 font-sans text-sm text-muted-foreground">
          <template v-if="data">
            {{ t('notes.totalPrefix') }}
            <span class="font-serif text-base font-medium text-foreground">{{ formatNumber(data.pagination.total) }}</span>
            {{ t('notes.noteUnit') }}
          </template>
        </p>
      </div>
    </header>

    <PoetryErrorState
      v-if="error"
      :title="error.statusMessage || t('common.loadError')"
      @retry="refresh"
    />

    <div v-else-if="status === 'pending' && !data" class="space-y-4">
      <div v-for="index in 3" :key="index" class="h-36 animate-pulse rounded-2xl border border-border/70 bg-card" />
    </div>

    <PoetryEmptyState
      v-else-if="!data?.data.length"
      :title="t('notes.emptyTitle')"
      :description="t('notes.emptyDesc')"
    >
      <NuxtLink :to="localePath('/poems')" class="mt-5 font-sans text-sm font-medium text-primary transition-opacity hover:opacity-80">
        {{ t('common.goPoems') }}
      </NuxtLink>
    </PoetryEmptyState>

    <template v-else-if="data">
      <div class="space-y-4">
        <article
          v-for="entry in data.data"
          :key="entry.key"
          class="rounded-2xl border border-border/80 bg-card p-5 md:p-6"
        >
          <div class="flex flex-wrap items-start justify-between gap-3">
            <NuxtLink :to="poemTo(entry.poem)" class="group min-w-0">
              <h3 class="font-serif text-lg font-semibold tracking-[0.04em] text-foreground transition-colors group-hover:text-primary">
                {{ entry.poem.title }}
              </h3>
              <p class="mt-1.5 font-sans text-[11px] tracking-[0.14em] text-muted-foreground">
                {{ entry.poem.author?.name ?? t('common.unknownAuthor') }}
                <template v-if="entry.poem.dynasty?.name"> · {{ entry.poem.dynasty.name }}</template>
                · {{ t('common.updatedAt', { date: formatDateTime(entry.updatedAt, dateLocale) }) }}
              </p>
            </NuxtLink>

            <div class="flex shrink-0 items-center gap-2 font-sans text-xs">
              <template v-if="editingKey === entry.key">
                <button
                  type="button"
                  class="rounded-full bg-primary px-4 py-1.5 text-primary-foreground transition-colors hover:bg-vermilion-deep disabled:opacity-60"
                  :disabled="saving"
                  @click="saveNote(entry)"
                >
                  {{ saving ? t('common.saving') : t('common.save') }}
                </button>
                <button
                  type="button"
                  class="rounded-full border border-border px-4 py-1.5 text-foreground/75 transition-colors hover:text-foreground"
                  @click="cancelEdit"
                >
                  {{ t('common.cancel') }}
                </button>
              </template>
              <template v-else>
                <button
                  type="button"
                  class="inline-flex items-center gap-1 rounded-full border border-border px-3.5 py-1.5 text-foreground/75 transition-colors hover:border-primary/40 hover:text-primary"
                  @click="startEdit(entry)"
                >
                  <PenLine class="h-3 w-3" />
                  {{ t('common.edit') }}
                </button>
                <button
                  type="button"
                  class="inline-flex items-center gap-1 rounded-full border px-3.5 py-1.5 transition-colors disabled:opacity-50"
                  :class="deleteConfirmKey === entry.key
                    ? 'border-primary/45 bg-accent/55 text-primary'
                    : 'border-border text-foreground/75 hover:border-primary/40 hover:text-primary'"
                  :disabled="pendingKey === entry.key"
                  @click="deleteNote(entry)"
                >
                  <Trash2 class="h-3 w-3" />
                  {{ pendingKey === entry.key ? t('common.deleting') : deleteConfirmKey === entry.key ? t('common.confirmDelete') : t('common.delete') }}
                </button>
              </template>
            </div>
          </div>

          <div v-if="editingKey === entry.key" class="mt-4">
            <textarea
              v-model="draft"
              rows="5"
              maxlength="2000"
              class="w-full rounded-xl border border-border bg-background px-4 py-3 font-serif text-[15px] leading-8 text-foreground outline-none transition-colors focus:border-primary/45 focus:ring-2 focus:ring-primary/10"
            />
            <p class="mt-2 text-right font-sans text-[11px] text-muted-foreground">
              {{ draft.length }} / 2000
            </p>
          </div>
          <p v-else class="mt-4 whitespace-pre-line border-l-2 border-primary/25 pl-4 font-serif text-[15px] leading-8 text-foreground/80">
            {{ entry.content }}
          </p>

          <p v-if="actionError && actionErrorKey === entry.key" class="mt-3 font-sans text-xs text-primary">
            {{ actionError }}
          </p>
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
