<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    text?: string
    size?: 'xs' | 'sm' | 'md' | 'lg'
  }>(),
  { text: '诗', size: 'sm' },
)

const sizeClass = computed(() => {
  switch (props.size) {
    case 'xs':
      return 'h-5 w-5 text-[11px]'
    case 'sm':
      return 'h-8 w-8 text-sm'
    case 'md':
      return 'h-10 w-10 text-lg'
    case 'lg':
      return 'h-16 w-16 text-3xl'
  }
})
</script>

<template>
  <span class="seal" :class="sizeClass">{{ text }}</span>
</template>
