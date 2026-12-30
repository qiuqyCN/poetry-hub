<script setup lang="ts">
import type { SessionUser } from '#shared/types/user'

const { t } = useI18n()
const localePath = useLocalePath()

usePageSeo({
  title: () => t('auth.loginTitle'),
  description: () => t('auth.loginSeoDescription'),
  noindex: true,
})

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
  return localePath('/me')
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
    error.value = t('auth.errorIdentifier')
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
    error.value = authErrorMessage(err, t('auth.fallbackError'))
  } finally {
    pending.value = false
  }
}

async function submitRegister() {
  if (pending.value) return
  error.value = ''
  if (!registerForm.username.trim()) {
    error.value = t('auth.errorUsername')
    return
  }
  if (!registerForm.email.trim()) {
    error.value = t('auth.errorEmail')
    return
  }
  if (registerForm.password.length < 8) {
    error.value = t('auth.errorPasswordMin')
    return
  }
  if (registerForm.password !== registerForm.confirm) {
    error.value = t('auth.errorPasswordMismatch')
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
    error.value = authErrorMessage(err, t('auth.fallbackError'))
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <div class="py-2 md:py-8">
    <AuthCard
      :kicker="mode === 'login' ? 'Sign In' : 'Sign Up'"
      :title="mode === 'login' ? t('auth.loginTitle') : t('auth.registerTitle')"
      :description="mode === 'login' ? t('auth.loginDesc') : t('auth.registerDesc')"
    >
      <div class="grid grid-cols-2 gap-1 rounded-full border border-border/80 bg-secondary/50 p-1">
        <button
          type="button"
          class="rounded-full py-2 font-sans text-sm transition-colors"
          :class="mode === 'login' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'"
          @click="switchMode('login')"
        >
          {{ t('auth.tabLogin') }}
        </button>
        <button
          type="button"
          class="rounded-full py-2 font-sans text-sm transition-colors"
          :class="mode === 'register' ? 'bg-card text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'"
          @click="switchMode('register')"
        >
          {{ t('auth.tabRegister') }}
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
          <span class="font-sans text-xs tracking-[0.14em] text-muted-foreground">{{ t('auth.identifier') }}</span>
          <input
            v-model="loginForm.identifier"
            type="text"
            autocomplete="username"
            :placeholder="t('auth.identifierPlaceholder')"
            :class="inputClass"
          >
        </label>

        <label class="block">
          <span class="flex items-center justify-between">
            <span class="font-sans text-xs tracking-[0.14em] text-muted-foreground">{{ t('auth.password') }}</span>
            <NuxtLink :to="localePath('/forgot-password')" class="font-sans text-xs text-primary transition-opacity hover:opacity-80">
              {{ t('auth.forgot') }}
            </NuxtLink>
          </span>
          <input
            v-model="loginForm.password"
            type="password"
            autocomplete="current-password"
            :placeholder="t('auth.passwordPlaceholder')"
            :class="inputClass"
          >
        </label>

        <button
          type="submit"
          class="mt-2 w-full rounded-full bg-primary py-2.5 font-sans text-sm font-medium text-primary-foreground transition-colors hover:bg-vermilion-deep disabled:opacity-60"
          :disabled="pending"
        >
          {{ pending ? t('auth.loggingIn') : t('auth.loginButton') }}
        </button>
      </form>

      <form v-else class="mt-5 space-y-4" @submit.prevent="submitRegister">
        <label class="block">
          <span class="font-sans text-xs tracking-[0.14em] text-muted-foreground">{{ t('auth.username') }}</span>
          <input
            v-model="registerForm.username"
            type="text"
            autocomplete="username"
            :placeholder="t('auth.usernamePlaceholder')"
            :class="inputClass"
          >
        </label>

        <label class="block">
          <span class="font-sans text-xs tracking-[0.14em] text-muted-foreground">{{ t('auth.email') }}</span>
          <input
            v-model="registerForm.email"
            type="email"
            autocomplete="email"
            :placeholder="t('auth.emailPlaceholder')"
            :class="inputClass"
          >
        </label>

        <label class="block">
          <span class="font-sans text-xs tracking-[0.14em] text-muted-foreground">{{ t('auth.nickname') }}</span>
          <input
            v-model="registerForm.nickname"
            type="text"
            autocomplete="nickname"
            :placeholder="t('auth.nicknamePlaceholder')"
            :class="inputClass"
          >
        </label>

        <label class="block">
          <span class="font-sans text-xs tracking-[0.14em] text-muted-foreground">{{ t('auth.password') }}</span>
          <input
            v-model="registerForm.password"
            type="password"
            autocomplete="new-password"
            :placeholder="t('auth.passwordNewPlaceholder')"
            :class="inputClass"
          >
        </label>

        <label class="block">
          <span class="font-sans text-xs tracking-[0.14em] text-muted-foreground">{{ t('auth.confirmPassword') }}</span>
          <input
            v-model="registerForm.confirm"
            type="password"
            autocomplete="new-password"
            :placeholder="t('auth.confirmPasswordPlaceholder')"
            :class="inputClass"
          >
        </label>

        <button
          type="submit"
          class="mt-2 w-full rounded-full bg-primary py-2.5 font-sans text-sm font-medium text-primary-foreground transition-colors hover:bg-vermilion-deep disabled:opacity-60"
          :disabled="pending"
        >
          {{ pending ? t('auth.registering') : t('auth.registerButton') }}
        </button>
      </form>

      <template #footer>
        <template v-if="mode === 'login'">
          {{ t('auth.noAccount') }}
          <button type="button" class="text-primary transition-opacity hover:opacity-80" @click="switchMode('register')">
            {{ t('auth.registerNow') }}
          </button>
        </template>
        <template v-else>
          {{ t('auth.hasAccount') }}
          <button type="button" class="text-primary transition-opacity hover:opacity-80" @click="switchMode('login')">
            {{ t('auth.loginNow') }}
          </button>
        </template>
      </template>
    </AuthCard>
  </div>
</template>
