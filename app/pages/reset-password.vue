<script setup lang="ts">
const { t } = useI18n()
const localePath = useLocalePath()

usePageSeo({
  title: () => t('auth.resetSeoTitle'),
  description: () => t('auth.resetSeoDescription'),
  noindex: true,
})

const route = useRoute()

const token = computed(() => (typeof route.query.token === 'string' ? route.query.token : ''))
const pending = ref(false)
const error = ref('')
const done = ref(false)
const password = ref('')
const confirm = ref('')

const inputClass = 'mt-2 w-full rounded-xl border border-border bg-background px-4 py-2.5 font-sans text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/55 focus:border-primary/45 focus:ring-2 focus:ring-primary/10'

async function submit() {
  if (pending.value) return
  error.value = ''
  if (!token.value) {
    error.value = t('auth.errorToken')
    return
  }
  if (password.value.length < 8) {
    error.value = t('auth.errorPasswordMin')
    return
  }
  if (password.value !== confirm.value) {
    error.value = t('auth.errorPasswordMismatch')
    return
  }
  pending.value = true
  try {
    await $fetch('/api/auth/reset-password', {
      method: 'POST',
      body: { token: token.value, password: password.value },
    })
    done.value = true
  } catch (err) {
    error.value = authErrorMessage(err, t('auth.errorReset'))
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <div class="py-2 md:py-8">
    <AuthCard
      kicker="New Password"
      :title="t('auth.resetTitle')"
      :description="t('auth.resetDesc')"
    >
      <template v-if="done">
        <div class="text-center">
          <span class="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-primary/25 bg-accent/50 font-serif text-lg text-primary">
            成
          </span>
          <p class="mt-4 font-sans text-sm leading-7 text-foreground/85">
            {{ t('auth.resetDone') }}
          </p>
          <NuxtLink
            :to="localePath('/login')"
            class="mt-6 inline-flex rounded-full bg-primary px-6 py-2.5 font-sans text-sm font-medium text-primary-foreground transition-colors hover:bg-vermilion-deep"
          >
            {{ t('auth.goLogin') }}
          </NuxtLink>
        </div>
      </template>

      <template v-else-if="!token">
        <div class="text-center">
          <p class="font-sans text-sm leading-7 text-foreground/85">
            {{ t('auth.resetInvalid') }}
          </p>
          <NuxtLink
            :to="localePath('/forgot-password')"
            class="mt-6 inline-flex rounded-full bg-primary px-6 py-2.5 font-sans text-sm font-medium text-primary-foreground transition-colors hover:bg-vermilion-deep"
          >
            {{ t('auth.reacquire') }}
          </NuxtLink>
        </div>
      </template>

      <form v-else class="space-y-4" @submit.prevent="submit">
        <p
          v-if="error"
          class="rounded-xl border border-primary/25 bg-accent/45 px-4 py-2.5 font-sans text-xs leading-6 text-primary"
        >
          {{ error }}
        </p>

        <label class="block">
          <span class="font-sans text-xs tracking-[0.14em] text-muted-foreground">{{ t('auth.newPassword') }}</span>
          <input
            v-model="password"
            type="password"
            autocomplete="new-password"
            :placeholder="t('auth.passwordNewPlaceholder')"
            :class="inputClass"
          >
        </label>

        <label class="block">
          <span class="font-sans text-xs tracking-[0.14em] text-muted-foreground">{{ t('auth.confirmNewPassword') }}</span>
          <input
            v-model="confirm"
            type="password"
            autocomplete="new-password"
            :placeholder="t('auth.confirmNewPlaceholder')"
            :class="inputClass"
          >
        </label>

        <button
          type="submit"
          class="mt-2 w-full rounded-full bg-primary py-2.5 font-sans text-sm font-medium text-primary-foreground transition-colors hover:bg-vermilion-deep disabled:opacity-60"
          :disabled="pending"
        >
          {{ pending ? t('auth.resetSaving') : t('auth.resetButton') }}
        </button>
      </form>

      <template #footer>
        <NuxtLink :to="localePath('/login')" class="text-primary transition-opacity hover:opacity-80">
          {{ t('auth.backLogin') }}
        </NuxtLink>
      </template>
    </AuthCard>
  </div>
</template>
