<script setup lang="ts">
const config = useRuntimeConfig()
const umamiScriptUrl = config.public.umamiScriptUrl
const umamiWebsiteId = config.public.umamiWebsiteId

if (umamiScriptUrl && umamiWebsiteId) {
  useHead({
    script: [
      {
        src: umamiScriptUrl,
        defer: true,
        'data-website-id': umamiWebsiteId,
      },
    ],
  })
}
</script>

<template>
  <NuxtRouteAnnouncer />
  <NuxtLayout>
    <NuxtPage />
  </NuxtLayout>
</template>
