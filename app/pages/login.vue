<script setup lang="ts">
import type { SessionUser } from '#shared/types/user'

useHead({ title: '登录' })

const route = useRoute()
const auth = useAuth()

const mode = ref<'login' | 'register'>('login')
const pending = ref(false)
const error = ref('')

const loginForm = reactive({ identifier: '', password: '' })
const registerForm = reactive({ username: '', email: '', nickname: '', password: '', confirm: '' })

const redirectTarget = computed(() => {
  const value = route.query.redirect
  if (typeof value === 'string' && value.startsWith('/') && !value.startsWith('//')) return value
  return '/me'
})

const inputClass = 'mt-2 w-full rounded-xl border border-border bg-background px-4 py-2.5 font-sans text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/55 focus:border-primary/45 focus:ring-2 focus:ring-primary/10'

function switchMode(next: 'login' | 'register') {
  mode.value = next
  error.value = ''
}

async function submitLogin() {
  if (pending.value) return
  error.value = ''
  if (!loginForm.identifier.trim() || !loginForm.password) {
    error.value = '请输入用户名/邮箱和密码'
    return
  }
  pending.value = true
  try {
    const res = await $fetch<{ data: SessionUser }>('/api/auth/login', {
      method: 'POST',
      body: { identifier: loginForm.identifier.trim(), password: loginForm.password },
    })
    auth.setUser(res.data)
    await navigateTo(redirectTarget.value)
  } catch (err) {
    error.value = authErrorMessage(err)
  } finally {
    pending.value = false
  }
}

async function submitRegister() {
  if (pending.value) return
  error.value = ''
  if (!registerForm.username.trim()) {
    error.value = '请输入用户名'
    return
  }
  if (!registerForm.email.trim()) {
    error.value = '请输入邮箱'
    return
  }
  if (registerForm.password.length < 8) {
    error.value = '密码至少 8 位'
    return
  }
  if (registerForm.password !== registerForm.confirm) {
    error.value = '两次输入的密码不一致'
    return
  }
  pending.value = true
  try {
    const res = await $fetch<{ data: SessionUser }>('/api/auth/register', {
      method: 'POST',
      body: {
        username: registerForm.username.trim(),
        email: registerForm.email.trim(),
        nickname: registerForm.nickname.trim() || undefined,
        password: registerForm.password,
      },
    })
    auth.setUser(res.data)
    await navigateTo(redirectTarget.value)
  } catch (err) {
    error.value = authErrorMessage(err)
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <div class="py-2 md:py-8">
    <AuthCard
      :kicker="mode === 'login' ? 'Sign In' : 'Sign Up'"
      :title="mode === 'login' ? '登录' : '注册'"
      :description="mode === 'login' ? '登录后可收藏诗词、记录足迹与写下笔记' : '创建账号，留存你与诗词的相遇'"
    >
      <div class="grid grid-cols-2 gap-1 rounded-full border border-border/80 bg-secondary/50 p-1">
        <button
          type="button"
          class="rounded-full py-2 font-sans text-sm transition-colors"
          :class="mode === 'login' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'"
          @click="switchMode('login')"
        >
          登录
        </button>
        <button
          type="button"
          class="rounded-full py-2 font-sans text-sm transition-colors"
          :class="mode === 'register' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'"
          @click="switchMode('register')"
        >
          注册
        </button>
      </div>

      <p
        v-if="error"
        class="mt-4 rounded-xl border border-primary/25 bg-accent/45 px-4 py-2.5 font-sans text-xs leading-6 text-primary"
      >
        {{ error }}
      </p>

      <form v-if="mode === 'login'" class="mt-5 space-y-4" @submit.prevent="submitLogin">
        <label class="block">
          <span class="font-sans text-xs tracking-[0.14em] text-muted-foreground">用户名或邮箱</span>
          <input
            v-model="loginForm.identifier"
            type="text"
            autocomplete="username"
            placeholder="请输入用户名或邮箱"
            :class="inputClass"
          >
        </label>

        <label class="block">
          <span class="flex items-center justify-between">
            <span class="font-sans text-xs tracking-[0.14em] text-muted-foreground">密码</span>
            <NuxtLink to="/forgot-password" class="font-sans text-xs text-primary transition-opacity hover:opacity-80">
              忘记密码？
            </NuxtLink>
          </span>
          <input
            v-model="loginForm.password"
            type="password"
            autocomplete="current-password"
            placeholder="请输入密码"
            :class="inputClass"
          >
        </label>

        <button
          type="submit"
          class="mt-2 w-full rounded-full bg-primary py-2.5 font-sans text-sm font-medium text-primary-foreground transition-colors hover:bg-vermilion-deep disabled:opacity-60"
          :disabled="pending"
        >
          {{ pending ? '正在登录…' : '登录' }}
        </button>
      </form>

      <form v-else class="mt-5 space-y-4" @submit.prevent="submitRegister">
        <label class="block">
          <span class="font-sans text-xs tracking-[0.14em] text-muted-foreground">用户名</span>
          <input
            v-model="registerForm.username"
            type="text"
            autocomplete="username"
            placeholder="2-20 位中文、字母、数字或下划线"
            :class="inputClass"
          >
        </label>

        <label class="block">
          <span class="font-sans text-xs tracking-[0.14em] text-muted-foreground">邮箱</span>
          <input
            v-model="registerForm.email"
            type="email"
            autocomplete="email"
            placeholder="用于找回密码"
            :class="inputClass"
          >
        </label>

        <label class="block">
          <span class="font-sans text-xs tracking-[0.14em] text-muted-foreground">昵称（选填）</span>
          <input
            v-model="registerForm.nickname"
            type="text"
            autocomplete="nickname"
            placeholder="不填则使用用户名"
            :class="inputClass"
          >
        </label>

        <label class="block">
          <span class="font-sans text-xs tracking-[0.14em] text-muted-foreground">密码</span>
          <input
            v-model="registerForm.password"
            type="password"
            autocomplete="new-password"
            placeholder="至少 8 位"
            :class="inputClass"
          >
        </label>

        <label class="block">
          <span class="font-sans text-xs tracking-[0.14em] text-muted-foreground">确认密码</span>
          <input
            v-model="registerForm.confirm"
            type="password"
            autocomplete="new-password"
            placeholder="再输入一次密码"
            :class="inputClass"
          >
        </label>

        <button
          type="submit"
          class="mt-2 w-full rounded-full bg-primary py-2.5 font-sans text-sm font-medium text-primary-foreground transition-colors hover:bg-vermilion-deep disabled:opacity-60"
          :disabled="pending"
        >
          {{ pending ? '正在注册…' : '注册并登录' }}
        </button>
      </form>

      <template #footer>
        <template v-if="mode === 'login'">
          还没有账号？
          <button type="button" class="text-primary transition-opacity hover:opacity-80" @click="switchMode('register')">
            立即注册
          </button>
        </template>
        <template v-else>
          已有账号？
          <button type="button" class="text-primary transition-opacity hover:opacity-80" @click="switchMode('login')">
            直接登录
          </button>
        </template>
      </template>
    </AuthCard>
  </div>
</template>
