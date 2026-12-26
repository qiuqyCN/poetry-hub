<script setup lang="ts">
import type { NoteEntry, NoteListResponse } from '#shared/types/user'
import { PenLine, Trash2 } from '@lucide/vue'
import { formatDateTime } from '#shared/utils/date'
import { poemPath } from '#shared/utils/poem'

definePageMeta({ middleware: 'auth' })

useHead({ title: '我的笔记' })

const PAGE_SIZE = 10
const route = useRoute()

const page = computed(() => {
  const value = route.query.page
  return Math.max(Number(typeof value === 'string' ? value : '') || 1, 1)
})

const query = computed(() => ({ page: page.value, page_size: PAGE_SIZE }))

const { data, status, error, refresh } = await useFetch<NoteListResponse>('/api/me/notes', {
  key: 'me-notes',
  query,
  watch: [query],
})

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
    actionError.value = '笔记内容不能为空'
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
    actionError.value = authErrorMessage(err, '保存失败，请稍后再试')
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
    actionError.value = authErrorMessage(err, '删除失败，请稍后再试')
    actionErrorKey.value = entry.key
  } finally {
    pendingKey.value = ''
  }
}

function goPage(next: number) {
  cancelEdit()
  void navigateTo({ path: '/me/notes', query: next > 1 ? { page: String(next) } : {} })
}
</script>

<template>
  <div>
    <MeNav />

    <header class="mb-7">
      <p class="eyebrow">
        Notes
      </p>
      <div class="mt-3 flex flex-wrap items-end justify-between gap-4">
        <h1 class="font-serif text-3xl font-semibold tracking-[0.12em] text-foreground md:text-[2.5rem]">
          我的笔记
        </h1>
        <p class="pb-1.5 font-sans text-sm text-muted-foreground">
          <template v-if="data">
            共
            <span class="font-serif text-base font-medium text-foreground">{{ data.pagination.total.toLocaleString('zh-CN') }}</span>
            篇
          </template>
        </p>
      </div>
    </header>

    <PoetryErrorState
      v-if="error"
      :title="error.statusMessage || '没有加载出来'"
      @retry="refresh"
    />

    <div v-else-if="status === 'pending' && !data" class="space-y-4">
      <div v-for="index in 3" :key="index" class="h-36 animate-pulse rounded-2xl border border-border/70 bg-card" />
    </div>

    <PoetryEmptyState
      v-else-if="!data?.data.length"
      title="还没有写下笔记"
      description="在诗词详情页写下你的所感，笔记会汇总在这里"
    >
      <NuxtLink to="/poems" class="mt-5 font-sans text-sm font-medium text-primary transition-opacity hover:opacity-80">
        去翻诗词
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
            <NuxtLink :to="poemPath(entry.poem)" class="group min-w-0">
              <h3 class="font-serif text-lg font-semibold tracking-[0.04em] text-foreground transition-colors group-hover:text-primary">
                {{ entry.poem.title }}
              </h3>
              <p class="mt-1.5 font-sans text-[11px] tracking-[0.14em] text-muted-foreground">
                {{ entry.poem.author?.name ?? '佚名' }}
                <template v-if="entry.poem.dynasty?.name"> · {{ entry.poem.dynasty.name }}</template>
                · 更新于 {{ formatDateTime(entry.updatedAt) }}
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
                  {{ saving ? '保存中…' : '保存' }}
                </button>
                <button
                  type="button"
                  class="rounded-full border border-border px-4 py-1.5 text-foreground/75 transition-colors hover:text-foreground"
                  @click="cancelEdit"
                >
                  取消
                </button>
              </template>
              <template v-else>
                <button
                  type="button"
                  class="inline-flex items-center gap-1 rounded-full border border-border px-3.5 py-1.5 text-foreground/75 transition-colors hover:border-primary/40 hover:text-primary"
                  @click="startEdit(entry)"
                >
                  <PenLine class="h-3 w-3" />
                  编辑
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
                  {{ pendingKey === entry.key ? '删除中…' : deleteConfirmKey === entry.key ? '确认删除' : '删除' }}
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
