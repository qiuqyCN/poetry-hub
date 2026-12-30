<script setup lang="ts">
import { ChevronDown, Search } from '@lucide/vue'

const { t, locale, locales } = useI18n()
const localePath = useLocalePath()
const route = useRoute()
const auth = useAuth()
await auth.load()
const { user } = auth

const navItems = computed(() => [
  { label: t('nav.poems'), to: localePath('/poems') },
  { label: t('nav.authors'), to: localePath('/authors') },
  { label: t('nav.dynasties'), to: localePath('/dynasties') },
  { label: t('nav.types'), to: localePath('/types') },
  { label: t('nav.feihualing'), to: localePath('/feihualing') },
])

const mobileNav = computed(() => [
  ...navItems.value,
  { label: t('nav.search'), to: localePath('/search') },
  user.value ? { label: t('nav.me'), to: localePath('/me') } : { label: t('nav.login'), to: localePath('/login') },
])

const logicalPath = computed(() => {
  const path = route.path
  if (path === '/zh-Hant') return '/'
  if (path.startsWith('/zh-Hant/')) return path.slice('/zh-Hant'.length) || '/'
  return path
})

function isActive(to: string) {
  const path = to.startsWith('/zh-Hant') && to !== '/zh-Hant' ? to.slice('/zh-Hant'.length) : to
  if (path === '/') return logicalPath.value === '/'
  return logicalPath.value === path || logicalPath.value.startsWith(`${path}/`)
}

const langCookie = useCookie<string>('poetry-lang', {
  path: '/',
  maxAge: 60 * 60 * 24 * 365,
  sameSite: 'lax',
})

function switchLang(event: Event) {
  const code = (event.target as HTMLSelectElement).value
  if (!code || code === locale.value) return
  langCookie.value = code
  const targetPath = code === 'zh-Hant'
    ? (logicalPath.value === '/' ? '/zh-Hant' : `/zh-Hant${logicalPath.value}`)
    : logicalPath.value
  void navigateTo({ path: targetPath, query: route.query })
}
</script>

<template>
  <div class="relative z-10 flex min-h-screen flex-col">
    <header class="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
      <div class="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-5 md:h-[72px] md:gap-6 md:px-8">
        <NuxtLink :to="localePath('/')" class="group flex shrink-0 items-center gap-3">
          <PoetrySeal :text="t('site.seal')" size="md" class="transition-transform duration-300 group-hover:-rotate-3" />
          <span class="flex flex-col leading-none">
            <span class="font-serif text-lg font-semibold tracking-[0.24em] text-foreground">{{ t('site.name') }}</span>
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
            :to="localePath('/search')"
            class="inline-flex items-center gap-2 rounded-full border border-border/80 bg-card/70 px-3 py-1.5 font-sans text-[13px] transition-colors hover:border-primary/40 hover:text-foreground sm:px-4"
            :class="isActive(localePath('/search')) ? 'border-primary/40 text-foreground' : 'text-muted-foreground'"
          >
            <Search class="h-3.5 w-3.5" />
            <span class="hidden sm:inline">{{ t('nav.search') }}</span>
          </NuxtLink>

          <div class="relative">
            <select
              :value="locale"
              :aria-label="t('lang.label')"
              class="cursor-pointer appearance-none rounded-full border border-border/80 bg-card/70 py-1.5 pl-3 pr-7 font-sans text-xs whitespace-nowrap text-foreground/80 outline-none transition-colors hover:border-primary/40 focus:border-primary/40"
              @change="switchLang"
            >
              <option v-for="item in locales" :key="String(item.code)" :value="String(item.code)">
                {{ item.name }}
              </option>
            </select>
            <ChevronDown class="pointer-events-none absolute right-2.5 top-1/2 h-3 w-3 -translate-y-1/2 text-muted-foreground" />
          </div>

          <NuxtLink
            v-if="user"
            :to="localePath('/me')"
            class="inline-flex items-center gap-2 rounded-full border border-border/80 bg-card/70 py-1 pl-1 pr-2 font-sans text-[13px] text-foreground/80 transition-colors hover:border-primary/40 hover:text-foreground sm:pr-3"
            :class="isActive(localePath('/me')) ? 'border-primary/40 text-foreground' : ''"
          >
            <span class="flex h-7 w-7 items-center justify-center rounded-full bg-primary font-serif text-xs text-primary-foreground">
              {{ (user.nickname || user.username).slice(0, 1) }}
            </span>
            <span class="hidden max-w-[6rem] truncate sm:inline">{{ user.nickname || user.username }}</span>
          </NuxtLink>
          <NuxtLink
            v-else
            :to="localePath('/login')"
            class="inline-flex items-center rounded-full bg-primary px-3 py-1.5 font-sans text-[13px] text-primary-foreground transition-colors hover:bg-vermilion-deep sm:px-4"
          >
            {{ t('nav.login') }}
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
            <PoetrySeal :text="t('site.seal')" size="sm" />
            <p class="font-serif text-base font-semibold tracking-[0.2em]">
              {{ t('site.name') }}
            </p>
          </div>
          <p class="mt-4 font-sans text-xs leading-6 text-muted-foreground">
            {{ t('site.footerDesc') }}
          </p>
        </div>
        <div class="grid grid-cols-2 gap-x-8 gap-y-2.5 content-start font-sans text-xs sm:grid-cols-3 md:justify-items-end">
          <NuxtLink
            v-for="item in [...navItems, { label: t('nav.search'), to: localePath('/search') }]"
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
          <p>{{ t('site.footerData') }}</p>
          <p>{{ t('site.footerMotto') }}</p>
        </div>
      </div>
    </footer>
  </div>
</template>
