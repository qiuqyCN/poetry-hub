<script setup lang="ts">
import { Search } from '@lucide/vue'

const navItems = [
  { label: '诗词', to: '/poems' },
  { label: '作者', to: '/authors' },
  { label: '朝代', to: '/dynasties' },
  { label: '体裁', to: '/types' },
  { label: '飞花令', to: '/feihualing' },
]

const route = useRoute()
const auth = useAuth()
await auth.load()
const { user } = auth

const mobileNav = computed(() => [
  ...navItems,
  { label: '搜索', to: '/search' },
  user.value ? { label: '我的', to: '/me' } : { label: '登录', to: '/login' },
])

function isActive(to: string) {
  return route.path === to || route.path.startsWith(`${to}/`)
}
</script>

<template>
  <div class="relative z-10 flex min-h-screen flex-col">
    <header class="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
      <div class="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-6 px-5 md:h-[72px] md:px-8">
        <NuxtLink to="/" class="group flex items-center gap-3">
          <PoetrySeal text="诗" size="md" class="transition-transform duration-300 group-hover:-rotate-3" />
          <span class="flex flex-col leading-none">
            <span class="font-serif text-lg font-semibold tracking-[0.24em] text-foreground">诗词文库</span>
            <span class="mt-1.5 font-sans text-[9px] font-medium uppercase tracking-[0.34em] text-muted-foreground">Poetry Hub</span>
          </span>
        </NuxtLink>

        <nav class="hidden items-center gap-8 font-sans text-sm md:flex">
          <NuxtLink
            v-for="item in navItems"
            :key="item.to"
            :to="item.to"
            class="relative py-1 transition-colors hover:text-foreground"
            :class="isActive(item.to) ? 'text-foreground' : 'text-muted-foreground'"
          >
            {{ item.label }}
            <span
              v-if="isActive(item.to)"
              class="absolute -bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-primary"
            />
          </NuxtLink>
        </nav>

        <div class="flex items-center gap-2">
          <NuxtLink
            to="/search"
            class="inline-flex items-center gap-2 rounded-full border border-border/80 bg-card/70 px-4 py-1.5 font-sans text-[13px] transition-colors hover:border-primary/40 hover:text-foreground"
            :class="isActive('/search') ? 'border-primary/40 text-foreground' : 'text-muted-foreground'"
          >
            <Search class="h-3.5 w-3.5" />
            <span class="hidden sm:inline">搜索</span>
          </NuxtLink>

          <NuxtLink
            v-if="user"
            to="/me"
            class="inline-flex items-center gap-2 rounded-full border border-border/80 bg-card/70 py-1 pl-1 pr-3 font-sans text-[13px] text-foreground/80 transition-colors hover:border-primary/40 hover:text-foreground"
            :class="isActive('/me') ? 'border-primary/40 text-foreground' : ''"
          >
            <span class="flex h-7 w-7 items-center justify-center rounded-full bg-primary font-serif text-xs text-primary-foreground">
              {{ (user.nickname || user.username).slice(0, 1) }}
            </span>
            <span class="hidden max-w-[6rem] truncate sm:inline">{{ user.nickname || user.username }}</span>
          </NuxtLink>
          <NuxtLink
            v-else
            to="/login"
            class="inline-flex items-center rounded-full bg-primary px-4 py-1.5 font-sans text-[13px] text-primary-foreground transition-colors hover:bg-vermilion-deep"
          >
            登录
          </NuxtLink>
        </div>
      </div>

      <nav class="flex items-center gap-1 overflow-x-auto border-t border-border/50 px-4 py-2 font-sans text-[13px] [scrollbar-width:none] md:hidden [&::-webkit-scrollbar]:hidden">
        <NuxtLink
          v-for="item in mobileNav"
          :key="item.to"
          :to="item.to"
          class="shrink-0 whitespace-nowrap rounded-full px-3.5 py-1.5 transition-colors"
          :class="isActive(item.to) ? 'bg-secondary text-foreground' : 'text-muted-foreground'"
        >
          {{ item.label }}
        </NuxtLink>
      </nav>
    </header>

    <main class="relative mx-auto w-full max-w-6xl flex-1 px-5 py-8 md:px-8 md:py-12">
      <slot />
    </main>

    <footer class="relative mt-8 border-t border-border/70 bg-card/40">
      <div class="mx-auto grid w-full max-w-6xl gap-8 px-5 py-10 md:grid-cols-[1.4fr_1fr] md:px-8 md:py-12">
        <div class="max-w-sm">
          <div class="flex items-center gap-3">
            <PoetrySeal text="诗" size="sm" />
            <p class="font-serif text-base font-semibold tracking-[0.2em]">
              诗词文库
            </p>
          </div>
          <p class="mt-4 font-sans text-xs leading-6 text-muted-foreground">
            纸墨之间，与古人相遇。收录三十四万首中国古典诗词，供君闲时翻阅。
          </p>
        </div>
        <div class="grid grid-cols-2 gap-x-8 gap-y-2.5 content-start font-sans text-xs sm:grid-cols-3 md:justify-items-end">
          <NuxtLink
            v-for="item in [...navItems, { label: '搜索', to: '/search' }]"
            :key="item.to"
            :to="item.to"
            class="w-fit text-muted-foreground transition-colors hover:text-primary"
          >
            {{ item.label }}
          </NuxtLink>
        </div>
      </div>
      <div class="border-t border-border/50">
        <div class="mx-auto flex w-full max-w-6xl flex-col gap-1.5 px-5 py-5 font-sans text-[11px] tracking-wide text-muted-foreground/80 md:flex-row md:items-center md:justify-between md:px-8">
          <p>诗词数据来自开源项目 chinese-poetry，仅供学习交流</p>
          <p>以纸为田，以墨为雨</p>
        </div>
      </div>
    </footer>
  </div>
</template>
