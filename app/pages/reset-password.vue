<script setup lang="ts">
useHead({ title: '重置密码' })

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
    error.value = '重置链接无效或已过期'
    return
  }
  if (password.value.length < 8) {
    error.value = '密码至少 8 位'
    return
  }
  if (password.value !== confirm.value) {
    error.value = '两次输入的密码不一致'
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
    error.value = authErrorMessage(err, '重置失败，请重新获取链接')
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <div class="py-2 md:py-8">
    <AuthCard
      kicker="New Password"
      title="设置新密码"
      description="设置成功后，原有登录会话将全部失效，请使用新密码重新登录"
    >
      <template v-if="done">
        <div class="text-center">
          <span class="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-primary/25 bg-accent/50 font-serif text-lg text-primary">
            成
          </span>
          <p class="mt-4 font-sans text-sm leading-7 text-foreground/85">
            密码已重置，现在可以用新密码登录了。
          </p>
          <NuxtLink
            to="/login"
            class="mt-6 inline-flex rounded-full bg-primary px-6 py-2.5 font-sans text-sm font-medium text-primary-foreground transition-colors hover:bg-vermilion-deep"
          >
            去登录
          </NuxtLink>
        </div>
      </template>

      <template v-else-if="!token">
        <div class="text-center">
          <p class="font-sans text-sm leading-7 text-foreground/85">
            重置链接无效或已过期，请重新获取。
          </p>
          <NuxtLink
            to="/forgot-password"
            class="mt-6 inline-flex rounded-full bg-primary px-6 py-2.5 font-sans text-sm font-medium text-primary-foreground transition-colors hover:bg-vermilion-deep"
          >
            重新获取链接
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
          <span class="font-sans text-xs tracking-[0.14em] text-muted-foreground">新密码</span>
          <input
            v-model="password"
            type="password"
            autocomplete="new-password"
            placeholder="至少 8 位"
            :class="inputClass"
          >
        </label>

        <label class="block">
          <span class="font-sans text-xs tracking-[0.14em] text-muted-foreground">确认新密码</span>
          <input
            v-model="confirm"
            type="password"
            autocomplete="new-password"
            placeholder="再输入一次新密码"
            :class="inputClass"
          >
        </label>

        <button
          type="submit"
          class="mt-2 w-full rounded-full bg-primary py-2.5 font-sans text-sm font-medium text-primary-foreground transition-colors hover:bg-vermilion-deep disabled:opacity-60"
          :disabled="pending"
        >
          {{ pending ? '正在保存…' : '确认重置' }}
        </button>
      </form>

      <template #footer>
        <NuxtLink to="/login" class="text-primary transition-opacity hover:opacity-80">
          返回登录
        </NuxtLink>
      </template>
    </AuthCard>
  </div>
</template>
