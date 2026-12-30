<script setup lang="ts">
const { t } = useI18n()
const localePath = useLocalePath()
const route = useRoute()

const tabs = computed(() => [
  { key: '/me', label: t('me.tabProfile'), to: localePath('/me') },
  { key: '/me/favorites', label: t('me.tabFavorites'), to: localePath('/me/favorites') },
  { key: '/me/history', label: t('me.tabHistory'), to: localePath('/me/history') },
  { key: '/me/notes', label: t('me.tabNotes'), to: localePath('/me/notes') },
])

const logicalPath = computed(() => {
  const path = route.path
  if (path === '/zh-Hant') return '/'
  if (path.startsWith('/zh-Hant/')) return path.slice('/zh-Hant'.length) || '/'
  return path
})

function isActive(key: string) {
  if (key === '/me') return logicalPath.value === '/me'
  return logicalPath.value === key || logicalPath.value.startsWith(`${key}/`)
}
</script>

<template>
  <nav class="mb-8 flex flex-wrap items-center gap-1.5 rounded-full border border-border/80 bg-card/70 p-1.5 w-fit">
    <NuxtLink
      v-for="tab in tabs"
      :key="tab.key"
      :to="tab.to"
      class="rounded-full px-4 py-1.5 font-sans text-[13px] transition-colors"
      :class="isActive(tab.key)
        ? 'bg-primary text-primary-foreground'
        : 'text-muted-foreground hover:text-foreground'"
    >
      {{ tab.label }}
    </NuxtLink>
  </nav>
</template>
