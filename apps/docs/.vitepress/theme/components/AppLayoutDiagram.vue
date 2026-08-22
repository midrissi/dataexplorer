<script setup lang="ts">
defineProps<{
  activeId?: string | null
}>()

const emit = defineEmits<{
  hover: [id: string | null]
  select: [id: string]
}>()

const order = ['header', 'sidebar', 'tab-bar', 'editor', 'console-dock', 'status-bar'] as const

function num(id: (typeof order)[number]): string {
  return String(order.indexOf(id) + 1).padStart(2, '0')
}
</script>

<template>
  <figure class="app-layout" aria-label="Data Explorer workspace layout">
    <div class="app-layout__shell">
      <button
        type="button"
        class="app-layout__region app-layout__header"
        :class="{ 'is-on': activeId === 'header' }"
        @mouseenter="emit('hover', 'header')"
        @mouseleave="emit('hover', null)"
        @focus="emit('hover', 'header')"
        @blur="emit('hover', null)"
        @click="emit('select', 'header')"
      >
        <span class="app-layout__num" aria-hidden="true">{{ num('header') }}</span>
        <span class="app-layout__label">Header</span>
        <span class="app-layout__hint">Search bar · Mode toggle · Connection</span>
        <div class="app-layout__mock app-layout__mock--search" aria-hidden="true" />
      </button>

      <div class="app-layout__body">
        <button
          type="button"
          class="app-layout__region app-layout__sidebar"
          :class="{ 'is-on': activeId === 'sidebar' }"
          @mouseenter="emit('hover', 'sidebar')"
          @mouseleave="emit('hover', null)"
          @focus="emit('hover', 'sidebar')"
          @blur="emit('hover', null)"
          @click="emit('select', 'sidebar')"
        >
          <span class="app-layout__num" aria-hidden="true">{{ num('sidebar') }}</span>
          <span class="app-layout__label">Sidebar</span>
          <span class="app-layout__hint">Dataclass list</span>
          <div class="app-layout__mock-list" aria-hidden="true">
            <span v-for="i in 5" :key="i" class="app-layout__mock-row" />
          </div>
        </button>

        <div class="app-layout__main">
          <button
            type="button"
            class="app-layout__region app-layout__tabs"
            :class="{ 'is-on': activeId === 'tab-bar' }"
            @mouseenter="emit('hover', 'tab-bar')"
            @mouseleave="emit('hover', null)"
            @focus="emit('hover', 'tab-bar')"
            @blur="emit('hover', null)"
            @click="emit('select', 'tab-bar')"
          >
            <span class="app-layout__num" aria-hidden="true">{{ num('tab-bar') }}</span>
            <span class="app-layout__label">Tab bar</span>
            <div class="app-layout__mock-tabs" aria-hidden="true">
              <span class="app-layout__mock-tab app-layout__mock-tab--active" />
              <span class="app-layout__mock-tab" />
              <span class="app-layout__mock-tab" />
            </div>
          </button>

          <button
            type="button"
            class="app-layout__region app-layout__content"
            :class="{ 'is-on': activeId === 'editor' }"
            @mouseenter="emit('hover', 'editor')"
            @mouseleave="emit('hover', null)"
            @focus="emit('hover', 'editor')"
            @blur="emit('hover', null)"
            @click="emit('select', 'editor')"
          >
            <span class="app-layout__num" aria-hidden="true">{{ num('editor') }}</span>
            <span class="app-layout__label">Editor</span>
            <span class="app-layout__hint">Home · Dataclass browser · Flows · tools</span>
            <div class="app-layout__mock-grid" aria-hidden="true">
              <span class="app-layout__mock-card" />
              <span class="app-layout__mock-card" />
              <span class="app-layout__mock-card" />
            </div>
          </button>

          <button
            type="button"
            class="app-layout__region app-layout__dock"
            :class="{ 'is-on': activeId === 'console-dock' }"
            @mouseenter="emit('hover', 'console-dock')"
            @mouseleave="emit('hover', null)"
            @focus="emit('hover', 'console-dock')"
            @blur="emit('hover', null)"
            @click="emit('select', 'console-dock')"
          >
            <span class="app-layout__num" aria-hidden="true">{{ num('console-dock') }}</span>
            <span class="app-layout__label">Console dock</span>
            <span class="app-layout__hint">Console · Terminal</span>
            <div class="app-layout__mock-dock" aria-hidden="true">
              <span class="app-layout__mock-dock-pane" />
              <span class="app-layout__mock-dock-pane" />
            </div>
          </button>
        </div>
      </div>

      <button
        type="button"
        class="app-layout__region app-layout__footer"
        :class="{ 'is-on': activeId === 'status-bar' }"
        @mouseenter="emit('hover', 'status-bar')"
        @mouseleave="emit('hover', null)"
        @focus="emit('hover', 'status-bar')"
        @blur="emit('hover', null)"
        @click="emit('select', 'status-bar')"
      >
        <span class="app-layout__num" aria-hidden="true">{{ num('status-bar') }}</span>
        <span class="app-layout__label">Status bar</span>
        <span class="app-layout__hint">Console · Terminal · Flows · Env · Tools</span>
        <div class="app-layout__mock-footer" aria-hidden="true">
          <span v-for="i in 8" :key="i" class="app-layout__mock-dot" />
        </div>
      </button>
    </div>
    <figcaption class="app-layout__caption">
      Workspace chrome — Header, Sidebar, Tab bar, Editor, Console dock, Status bar
    </figcaption>
  </figure>
</template>
