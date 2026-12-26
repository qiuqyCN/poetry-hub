<script setup lang="ts">
useHead({ title: '找回密码' })

const pending = ref(false)
const error = ref('')
const submitted = ref(false)
const message = ref('')
const devResetUrl = ref('')
const email = ref('')

const inputClass = 'mt-2 w-full rounded-xl border border-border bg-background px-4 py-2.5 font-sans text-sm text-foreground outline-none transition-colors placeholder:text-muted-foreground/55 focus:border-primary/45 focus:ring-2 focus:ring-primary/10'

async function submit() {
  if (pending.value) return
  error.value = ''
  if (!email.value.trim()) {
    error.value = '请输入注册时使用的邮箱'
    return
  }
  pending.value = true
  try {
    const res = await $fetch<{ data: { ok: boolean; message: string; devResetUrl?: string } }>('/api/auth/forgot-password', {
      method: 'POST',
      body: { email: email.value.trim() },
    })
    message.value = res.data.message
    devResetUrl.value = res.data.devResetUrl || ''
    submitted.value = true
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
      kicker="Reset Password"
      title="找回密码"
      description="输入注册时使用的邮箱，我们会发送重置链接，链接 30 分钟内有效"
    >
      <template v-if="!submitted">
        <p
          v-if="error"
          class="mb-4 rounded-xl border border-primary/25 bg-accent/45 px-4 py-2.5 font-sans text-xs leading-6 text-primary"
        >
          {{ error }}
        </p>

        <form class="space-y-4" @submit.prevent="submit">
          <label class="block">
            <span class="font-sans text-xs tracking-[0.14em] text-muted-foreground">邮箱</span>
            <input
              v-model="email"
              type="email"
              autocomplete="email"
              placeholder="请输入注册邮箱"
              :class="inputClass"
            >
          </label>

          <button
            type="submit"
            class="mt-2 w-full rounded-full bg-primary py-2.5 font-sans text-sm font-medium text-primary-foreground transition-colors hover:bg-vermilion-deep disabled:opacity-60"
            :disabled="pending"
          >
            {{ pending ? '正在发送…' : '发送重置链接' }}
          </button>
        </form>
      </template>

      <template v-else>
        <div class="text-center">
          <span class="mx-auto flex h-12 w-12 items-center justify-center rounded-full border border-primary/25 bg-accent/50 font-serif text-lg text-primary">
            信
          </span>
          <p class="mt-4 font-sans text-sm leading-7 text-foreground/85">
            {{ message }}
          </p>
          <p v-if="devResetUrl" class="mt-4 rounded-xl border border-dashed border-border bg-background/70 px-4 py-3 font-sans text-xs leading-6 text-muted-foreground">
            当前未配置 SMTP，开发模式可直接打开：
            <NuxtLink :to="devResetUrl.replace(/^https?:\/\/[^/]+/, '')" class="break-all text-primary underline underline-offset-4">
              重置密码链接
            </NuxtLink>
          </p>
        </div>
      </template>

      <template #footer>
        <NuxtLink to="/login" class="text-primary transition-opacity hover:opacity-80">
          返回登录
        </NuxtLink>
      </template>
    </AuthCard>
  </div>
</template>
