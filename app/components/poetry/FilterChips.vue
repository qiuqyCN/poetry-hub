<script setup lang="ts">
interface ChipOption {
  label: string
  value: string
}

const props = withDefaults(defineProps<{
  label: string
  options: ChipOption[]
  modelValue: string
  disabled?: boolean
  allLabel?: string
}>(), {
  disabled: false,
  allLabel: '',
})

const { t } = useI18n()

const emit = defineEmits<{
  'update:modelValue': [value: string]
}>()

function select(value: string) {
  if (props.disabled || value === props.modelValue) return
  emit('update:modelValue', value)
}

function chipClass(active: boolean) {
  return active
    ? 'bg-primary text-primary-foreground'
    : 'text-foreground/70 hover:bg-secondary hover:text-foreground'
}
</script>

<template>
  <div class="flex flex-wrap items-center gap-x-3 gap-y-2">
    <span class="w-12 shrink-0 whitespace-nowrap font-sans text-[11px] tracking-[0.22em] text-muted-foreground">{{ label }}</span>
    <div class="flex flex-1 flex-wrap gap-1.5">
      <button
        type="button"
        class="rounded-full px-3.5 py-1.5 font-sans text-[13px] transition-colors disabled:cursor-not-allowed disabled:opacity-60"
        :class="chipClass(!modelValue)"
        :aria-pressed="!modelValue"
        :disabled="disabled"
        @click="select('')"
      >
        {{ allLabel || t('common.all') }}
      </button>
      <button
        v-for="item in options"
        :key="item.value"
        type="button"
        class="rounded-full px-3.5 py-1.5 font-sans text-[13px] transition-colors disabled:cursor-not-allowed disabled:opacity-60"
        :class="chipClass(modelValue === item.value)"
        :aria-pressed="modelValue === item.value"
        :disabled="disabled"
        @click="select(item.value)"
      >
        {{ item.label }}
      </button>
    </div>
  </div>
</template>
