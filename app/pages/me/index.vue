<script setup lang="ts">
import type { OverviewResponse, SessionUser, SessionUserResponse } from '#shared/types/user'
import { ArrowRight, Bookmark, Clock3, LogOut, PenLine } from '@lucide/vue'
import { formatDate } from '#shared/utils/date'

definePageMeta({ middleware: 'auth' })

useHead({ title: '个人中心' })

const auth = useAuth()
await auth.load()
const { user } = auth

const { data: overview } = await useFetch<OverviewResponse>('/api/me/overview', { key: 'me-overview' })

const inputClass = 'mt-2 w-full rounded-xl border border-border bg-background px-4 py-2.5 font-sans text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/55 focus:border-primary/45 focus:ring-2 focus:ring-primary/10'

const avatarChar = computed(() => (user.value?.nickname || user.value?.username || '诗').slice(0, 1))

const entries = computed(() => [
  {
    label: '我的收藏',
    to: '/me/favorites',
    icon: Bookmark,
    count: overview.value?.data.favorites ?? 0,
    unit: '首',
    description: '留作常读的诗篇',
  },
  {
    label: '浏览足迹',
    to: '/me/history',
    icon: Clock3,
    count: overview.value?.data.histories ?? 0,
    unit: '首',
    description: '最近读过的诗词',
  },
  {
    label: '我的笔记',
    to: '/me/notes',
    icon: PenLine,
    count: overview.value?.data.notes ?? 0,
    unit: '篇',
    description: '写下的所感所悟',
  },
])

// 修改昵称
const nickname = ref(user.value?.nickname ?? '')
const profilePending = ref(false)
const profileMessage = ref('')
const profileError = ref('')

async function saveNickname() {
  if (profilePending.value) return
  profileMessage.value = ''
  profileError.value = ''
  const value = nickname.value.trim()
  if (!value) {
    profileError.value = '昵称不能为空'
    return
  }
  profilePending.value = true
  try {
    const res = await $fetch<SessionUserResponse>('/api/me/profile', {
      method: 'PATCH',
      body: { nickname: value },
    })
    if (res.data) {
      auth.setUser(res.data as SessionUser)
      nickname.value = res.data.nickname
    }
    profileMessage.value = '昵称已更新'
  } catch (err) {
    profileError.value = authErrorMessage(err)
  } finally {
    profilePending.value = false
  }
}

// 修改密码
const passwordForm = reactive({ currentPassword: '', newPassword: '', confirm: '' })
const passwordPending = ref(false)
const passwordMessage = ref('')
const passwordError = ref('')

async function savePassword() {
  if (passwordPending.value) return
  passwordMessage.value = ''
  passwordError.value = ''
  if (!passwordForm.currentPassword) {
    passwordError.value = '请输入当前密码'
    return
  }
  if (passwordForm.newPassword.length < 8) {
    passwordError.value = '新密码至少 8 位'
    return
  }
  if (passwordForm.newPassword !== passwordForm.confirm) {
    passwordError.value = '两次输入的新密码不一致'
    return
  }
  passwordPending.value = true
  try {
    await $fetch('/api/me/password', {
      method: 'POST',
      body: {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      },
    })
    passwordForm.currentPassword = ''
    passwordForm.newPassword = ''
    passwordForm.confirm = ''
    passwordMessage.value = '密码已修改，其他设备已退出登录'
  } catch (err) {
    passwordError.value = authErrorMessage(err)
  } finally {
    passwordPending.value = false
  }
}

const loggingOut = ref(false)

async function handleLogout() {
  if (loggingOut.value) return
  loggingOut.value = true
  try {
    await auth.logout()
    await navigateTo('/')
  } finally {
    loggingOut.value = false
  }
}
</script>

<template>
  <div v-if="user">
    <MeNav />

    <header class="ink-panel relative overflow-hidden rounded-3xl px-7 py-8 text-paper md:px-11 md:py-10">
      <span class="pointer-events-none absolute -right-2 -top-10 select-none font-serif text-[11rem] font-semibold leading-none text-white/[0.055] md:text-[13rem]">
        {{ avatarChar }}
      </span>

      <div class="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
        <div class="flex items-center gap-5">
          <PoetrySeal :text="avatarChar" size="lg" class="-rotate-3" />
          <div class="min-w-0">
            <h1 class="truncate font-serif text-2xl font-semibold tracking-[0.12em] text-paper md:text-3xl">
              {{ user.nickname }}
            </h1>
            <p class="mt-2 truncate font-sans text-xs tracking-[0.1em] text-paper/60">
              @{{ user.username }} · {{ user.email }}
            </p>
            <p class="mt-1 font-sans text-[11px] tracking-[0.12em] text-paper/45">
              加入于 {{ formatDate(user.createdAt) }}
            </p>
          </div>
        </div>

        <button
          type="button"
          class="inline-flex shrink-0 items-center gap-2 self-start rounded-full border border-paper/25 bg-white/5 px-4 py-2 font-sans text-xs text-paper/80 transition-colors hover:bg-white/10 disabled:opacity-50 sm:self-center"
          :disabled="loggingOut"
          @click="handleLogout"
        >
          <LogOut class="h-3.5 w-3.5" />
          {{ loggingOut ? '正在退出…' : '退出登录' }}
        </button>
      </div>
    </header>

    <section class="mt-5 grid gap-3 sm:grid-cols-3 md:gap-4">
      <NuxtLink
        v-for="item in entries"
        :key="item.to"
        :to="item.to"
        class="group relative overflow-hidden rounded-2xl border border-border/80 bg-card px-5 py-5 transition-all duration-300 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-lift"
      >
        <div class="flex items-center justify-between">
          <span class="flex h-9 w-9 items-center justify-center rounded-full border border-border bg-background text-foreground/70 transition-colors group-hover:border-primary/30 group-hover:bg-accent group-hover:text-primary">
            <component :is="item.icon" class="h-4 w-4" />
          </span>
          <ArrowRight class="h-4 w-4 text-muted-foreground/40 transition-all duration-300 group-hover:translate-x-0.5 group-hover:text-primary" />
        </div>
        <p class="mt-4 font-serif text-base font-medium tracking-[0.08em] text-foreground">
          {{ item.label }}
        </p>
        <p class="mt-1.5 font-sans text-xs text-muted-foreground">
          <span class="font-serif text-xl font-semibold text-foreground">{{ item.count.toLocaleString('zh-CN') }}</span>
          {{ item.unit }} · {{ item.description }}
        </p>
      </NuxtLink>
    </section>

    <div class="mt-8 grid gap-5 lg:grid-cols-2">
      <section class="rounded-2xl border border-border/80 bg-card p-5 md:p-6">
        <div class="flex items-center gap-2.5">
          <span class="h-4 w-1 rounded-full bg-primary" />
          <p class="eyebrow">
            Profile · 个人资料
          </p>
        </div>
        <form class="mt-4" @submit.prevent="saveNickname">
          <label class="block">
            <span class="font-sans text-xs tracking-[0.14em] text-muted-foreground">昵称</span>
            <input
              v-model="nickname"
              type="text"
              maxlength="20"
              placeholder="1-20 个字符"
              :class="inputClass"
            >
          </label>
          <div class="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              class="rounded-full bg-primary px-5 py-2 font-sans text-sm text-primary-foreground transition-colors hover:bg-vermilion-deep disabled:opacity-60"
              :disabled="profilePending"
            >
              {{ profilePending ? '保存中…' : '保存昵称' }}
            </button>
            <p v-if="profileMessage" class="font-sans text-xs text-pine">
              {{ profileMessage }}
            </p>
            <p v-if="profileError" class="font-sans text-xs text-primary">
              {{ profileError }}
            </p>
          </div>
        </form>
      </section>

      <section class="rounded-2xl border border-border/80 bg-card p-5 md:p-6">
        <div class="flex items-center gap-2.5">
          <span class="h-4 w-1 rounded-full bg-primary" />
          <p class="eyebrow">
            Security · 修改密码
          </p>
        </div>
        <form class="mt-4 space-y-4" @submit.prevent="savePassword">
          <label class="block">
            <span class="font-sans text-xs tracking-[0.14em] text-muted-foreground">当前密码</span>
            <input
              v-model="passwordForm.currentPassword"
              type="password"
              autocomplete="current-password"
              placeholder="请输入当前密码"
              :class="inputClass"
            >
          </label>
          <div class="grid gap-4 sm:grid-cols-2">
            <label class="block">
              <span class="font-sans text-xs tracking-[0.14em] text-muted-foreground">新密码</span>
              <input
                v-model="passwordForm.newPassword"
                type="password"
                autocomplete="new-password"
                placeholder="至少 8 位"
                :class="inputClass"
              >
            </label>
            <label class="block">
              <span class="font-sans text-xs tracking-[0.14em] text-muted-foreground">确认新密码</span>
              <input
                v-model="passwordForm.confirm"
                type="password"
                autocomplete="new-password"
                placeholder="再输入一次"
                :class="inputClass"
              >
            </label>
          </div>
          <div class="flex flex-wrap items-center gap-3">
            <button
              type="submit"
              class="rounded-full bg-primary px-5 py-2 font-sans text-sm text-primary-foreground transition-colors hover:bg-vermilion-deep disabled:opacity-60"
              :disabled="passwordPending"
            >
              {{ passwordPending ? '保存中…' : '修改密码' }}
            </button>
            <p v-if="passwordMessage" class="font-sans text-xs text-pine">
              {{ passwordMessage }}
            </p>
            <p v-if="passwordError" class="font-sans text-xs text-primary">
              {{ passwordError }}
            </p>
          </div>
        </form>
      </section>
    </div>
  </div>
</template>
