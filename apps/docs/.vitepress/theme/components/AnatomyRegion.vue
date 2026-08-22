<script setup lang="ts">
defineProps<{
  name: string
  hint?: string
  on?: boolean
  tall?: boolean
  span?: boolean
}>()

defineEmits<{
  hover: []
  leave: []
  select: []
}>()
</script>

<template>
  <button
    type="button"
    class="parts-anatomy__cell"
    :class="{
      'is-on': on,
      'parts-anatomy__cell--tall': tall,
      'parts-anatomy__cell--span': span,
    }"
    @mouseenter="$emit('hover')"
    @mouseleave="$emit('leave')"
    @focus="$emit('hover')"
    @blur="$emit('leave')"
    @click="$emit('select')"
  >
    <span class="parts-anatomy__cell-name">{{ name }}</span>
    <span v-if="hint" class="parts-anatomy__cell-hint">{{ hint }}</span>
    <slot />
  </button>
</template>
