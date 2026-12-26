<script setup lang="ts">
withDefaults(
  defineProps<{
    title?: string
    description?: string
  }>(),
  {
    title: '这里什么都没有',
    description: '',
  },
)
</script>

<template>
  <div class="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/50 px-6 py-16 text-center">
    <span class="flex h-12 w-12 items-center justify-center rounded-full border border-border bg-background font-serif text-lg text-muted-foreground">
      空
    </span>
    <p class="mt-5 font-serif text-lg tracking-[0.06em] text-foreground/85">
      {{ title }}
    </p>
    <p v-if="description" class="mt-2 max-w-sm font-sans text-sm leading-6 text-muted-foreground">
      {{ description }}
    </p>
    <slot />
  </div>
</template>
