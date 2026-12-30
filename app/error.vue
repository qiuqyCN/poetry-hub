<script setup lang="ts">
import type { NuxtError } from '#app'
import { ArrowRight } from '@lucide/vue'

const props = defineProps<{ error: NuxtError }>()

const { t } = useI18n()
const localePath = useLocalePath()

const isNotFound = computed(() => props.error.statusCode === 404)
const title = computed(() => (isNotFound.value ? t('error.notFoundHeading') : t('error.errorHeading')))
const description = computed(() => (isNotFound.value ? t('error.notFoundDesc') : t('error.errorDesc')))

useHead(() => ({
  title: isNotFound.value ? t('error.notFoundTitle') : t('error.errorTitle'),
  meta: [{ name: 'robots', content: 'noindex,nofollow' }],
}))

function goHome() {
  clearError({ redirect: localePath('/') })
}
</script>

<template>
  <div class="relative z-10 flex min-h-screen flex-col items-center justify-center px-6 py-16 text-center">
    <PoetrySeal :text="t('site.sealPoem')" size="lg" class="-rotate-3" />
    <p class="eyebrow mt-8">
      Error · {{ error.statusCode }}
    </p>
    <h1 class="mt-4 font-serif text-2xl font-semibold tracking-[0.14em] text-foreground md:text-3xl">
      {{ title }}
    </h1>
    <p class="mt-4 max-w-sm font-sans text-sm leading-7 text-muted-foreground">
      {{ description }}
    </p>
    <button
      type="button"
      class="mt-8 inline-flex items-center gap-2 rounded-full bg-primary px-6 py-2.5 font-sans text-sm text-primary-foreground transition-colors hover:bg-vermilion-deep"
      @click="goHome"
    >
      {{ t('error.backHome') }}
      <ArrowRight class="h-4 w-4" />
    </button>
  </div>
</template>
