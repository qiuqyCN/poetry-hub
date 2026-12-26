<script setup lang="ts">
const tabs = [
  { label: '个人中心', to: '/me' },
  { label: '我的收藏', to: '/me/favorites' },
  { label: '浏览足迹', to: '/me/history' },
  { label: '我的笔记', to: '/me/notes' },
]

const route = useRoute()

function isActive(to: string) {
  if (to === '/me') return route.path === '/me'
  return route.path === to || route.path.startsWith(`${to}/`)
}
</script>

<template>
  <nav class="mb-8 flex flex-wrap items-center gap-1.5 rounded-full border border-border/80 bg-card/70 p-1.5 w-fit">
    <NuxtLink
      v-for="tab in tabs"
      :key="tab.to"
      :to="tab.to"
      class="rounded-full px-4 py-1.5 font-sans text-[13px] transition-colors"
      :class="isActive(tab.to)
        ? 'bg-primary text-primary-foreground'
        : 'text-muted-foreground hover:text-foreground'"
    >
      {{ tab.label }}
    </NuxtLink>
  </nav>
</template>
