<script setup lang="ts">
import type { AnatomyKind, UiPart } from '../../data/parts'
import AnatomyRegion from './AnatomyRegion.vue'
import AppLayoutDiagram from './AppLayoutDiagram.vue'

const props = defineProps<{
  kind?: AnatomyKind
  parts: UiPart[]
  activeId?: string | null
}>()

const emit = defineEmits<{
  hover: [id: string | null]
  select: [id: string]
}>()

function isOn(id: string): boolean {
  return props.activeId === id
}

function part(id: string): UiPart | undefined {
  return props.parts.find((p) => p.id === id)
}

function hint(id: string, fallback?: string): string | undefined {
  return part(id)?.purpose ?? fallback
}

const STATUS_CLUSTERS: { label: string; purpose: string; quiet?: boolean; ids: string[] }[] = [
  {
    label: 'Dock',
    purpose: 'Left — catalog and Console dock',
    ids: ['sidebar-toggle', 'console-control', 'terminal-control', 'flows-control'],
  },
  {
    label: 'Sources',
    purpose: 'Env, lists, files, AI work',
    ids: ['env-switcher', 'lists-switcher', 'files-control', 'ai-tasks'],
  },
  {
    label: 'Go',
    purpose: 'Jump to an overlay or editor',
    ids: [
      'chord-buffer',
      'version',
      'assistant-control',
      'palette-control',
      'shortcuts-control',
      'structure-control',
      'tools-menu',
    ],
  },
  {
    label: 'Look',
    purpose: 'Profile, settings, theme',
    ids: [
      'profile-switcher',
      'settings-control',
      'language-control',
      'theme-picker',
      'light-dark-toggle',
    ],
  },
  {
    label: 'Signals',
    purpose: 'Only when something needs attention',
    quiet: true,
    ids: ['online-status', 'viewport-warning', 'ssl-warning', 'update'],
  },
]

function clusterParts(ids: string[]): UiPart[] {
  return ids.map((id) => part(id)).filter((p): p is UiPart => Boolean(p))
}
</script>

<template>
  <div
    class="editor-anatomy"
    :class="`editor-anatomy--${kind ?? 'simple'}`"
    role="img"
    :aria-label="`Click a labeled region`"
  >
    <template v-if="kind === 'workspace'">
      <AppLayoutDiagram
        :active-id="activeId"
        @hover="emit('hover', $event)"
        @select="emit('select', $event)"
      />
    </template>

    <template v-else-if="kind === 'header'">
      <div class="editor-anatomy__row">
        <AnatomyRegion
          v-for="p in parts"
          :key="p.id"
          :name="p.name"
          :hint="p.purpose"
          :on="isOn(p.id)"
          @hover="emit('hover', p.id)"
          @leave="emit('hover', null)"
          @select="emit('select', p.id)"
        />
      </div>
    </template>

    <template v-else-if="kind === 'sidebar'">
      <AnatomyRegion
        v-for="p in parts"
        :key="p.id"
        :name="p.name"
        :hint="p.purpose"
        :on="isOn(p.id)"
        :tall="p.id === 'dataclass-list'"
        @hover="emit('hover', p.id)"
        @leave="emit('hover', null)"
        @select="emit('select', p.id)"
      />
    </template>

    <template v-else-if="kind === 'tab-bar'">
      <div class="editor-anatomy__row">
        <AnatomyRegion
          v-for="p in parts"
          :key="p.id"
          :name="p.name"
          :hint="p.purpose"
          :on="isOn(p.id)"
          @hover="emit('hover', p.id)"
          @leave="emit('hover', null)"
          @select="emit('select', p.id)"
        />
      </div>
    </template>

    <template v-else-if="kind === 'status-bar'">
      <div class="status-anatomy">
        <div class="status-anatomy__stage" aria-hidden="true">
          <div class="status-anatomy__title-stub" />
          <div class="status-anatomy__body-stub">
            <span />
            <span />
          </div>
        </div>
        <div class="status-anatomy__bar" aria-label="Status bar controls">
          <div
            v-for="(cluster, i) in STATUS_CLUSTERS"
            :key="cluster.label"
            class="status-anatomy__cluster"
            :class="{ 'status-anatomy__cluster--wide': cluster.quiet }"
          >
            <header class="status-anatomy__cluster-head">
              <span class="status-anatomy__cluster-num" aria-hidden="true">{{
                String(i + 1).padStart(2, '0')
              }}</span>
              <p class="status-anatomy__cluster-label">{{ cluster.label }}</p>
              <p class="status-anatomy__cluster-purpose">{{ cluster.purpose }}</p>
            </header>
            <div class="status-anatomy__ticks" role="group" :aria-label="cluster.label">
              <button
                v-for="p in clusterParts(cluster.ids)"
                :key="p.id"
                type="button"
                class="status-anatomy__tick"
                :class="{ 'is-on': isOn(p.id), 'is-quiet': cluster.quiet }"
                :aria-pressed="isOn(p.id)"
                @mouseenter="emit('hover', p.id)"
                @mouseleave="emit('hover', null)"
                @focus="emit('hover', p.id)"
                @blur="emit('hover', null)"
                @click="emit('select', p.id)"
              >
                {{ p.name }}
              </button>
            </div>
          </div>
        </div>
      </div>
    </template>

    <template v-else-if="kind === 'dataclass'">
      <AnatomyRegion
        name="Dataclass toolbar"
        :hint="hint('dataclass-toolbar')"
        :on="isOn('dataclass-toolbar')"
        span
        @hover="emit('hover', 'dataclass-toolbar')"
        @leave="emit('hover', null)"
        @select="emit('select', 'dataclass-toolbar')"
      />
      <AnatomyRegion
        name="Query bar"
        :hint="hint('query-bar', 'Filter · sort · limit')"
        :on="isOn('query-bar')"
        span
        @hover="emit('hover', 'query-bar')"
        @leave="emit('hover', null)"
        @select="emit('select', 'query-bar')"
      />
      <div class="editor-anatomy__split">
        <AnatomyRegion
          name="Entity list"
          :hint="hint('entity-list', 'Cards or Table')"
          :on="isOn('entity-list')"
          tall
          @hover="emit('hover', 'entity-list')"
          @leave="emit('hover', null)"
          @select="emit('select', 'entity-list')"
        />
        <AnatomyRegion
          name="Entity viewer"
          :hint="hint('entity-viewer', 'Form · Tree · JSON')"
          :on="isOn('entity-viewer')"
          tall
          @hover="emit('hover', 'entity-viewer')"
          @leave="emit('hover', null)"
          @select="emit('select', 'entity-viewer')"
        />
      </div>
    </template>

    <template v-else-if="kind === 'method'">
      <div class="editor-anatomy__split editor-anatomy__split--method">
        <div class="editor-anatomy__stack">
          <AnatomyRegion
            name="Method picker"
            :hint="hint('method-picker')"
            :on="isOn('method-picker')"
            @hover="emit('hover', 'method-picker')"
            @leave="emit('hover', null)"
            @select="emit('select', 'method-picker')"
          />
          <AnatomyRegion
            name="Arguments"
            :hint="hint('arguments')"
            :on="isOn('arguments')"
            tall
            @hover="emit('hover', 'arguments')"
            @leave="emit('hover', null)"
            @select="emit('select', 'arguments')"
          />
        </div>
        <AnatomyRegion
          name="Result panel"
          :hint="hint('result-panel', 'Body · Headers · Plan')"
          :on="isOn('result-panel')"
          tall
          @hover="emit('hover', 'result-panel')"
          @leave="emit('hover', null)"
          @select="emit('select', 'result-panel')"
        />
      </div>
    </template>

    <template v-else-if="kind === 'http'">
      <AnatomyRegion
        name="Address bar"
        :hint="hint('address-bar', 'Method · Server · URL · Send')"
        :on="isOn('address-bar')"
        span
        @hover="emit('hover', 'address-bar')"
        @leave="emit('hover', null)"
        @select="emit('select', 'address-bar')"
      />
      <div class="editor-anatomy__split">
        <AnatomyRegion
          name="Request tabs"
          :hint="hint('request-tabs', 'Params · Headers · Body')"
          :on="isOn('request-tabs')"
          tall
          @hover="emit('hover', 'request-tabs')"
          @leave="emit('hover', null)"
          @select="emit('select', 'request-tabs')"
        />
        <AnatomyRegion
          name="Response panel"
          :hint="hint('response-panel')"
          :on="isOn('response-panel')"
          tall
          @hover="emit('hover', 'response-panel')"
          @leave="emit('hover', null)"
          @select="emit('select', 'response-panel')"
        />
      </div>
    </template>

    <template v-else-if="kind === 'flows'">
      <div class="editor-anatomy__flows">
        <AnatomyRegion
          name="Library"
          :hint="hint('library')"
          :on="isOn('library')"
          @hover="emit('hover', 'library')"
          @leave="emit('hover', null)"
          @select="emit('select', 'library')"
        />
        <AnatomyRegion
          name="Canvas"
          :hint="hint('canvas', 'Start · blocks · End')"
          :on="isOn('canvas')"
          tall
          @hover="emit('hover', 'canvas')"
          @leave="emit('hover', null)"
          @select="emit('select', 'canvas')"
        />
      </div>
      <AnatomyRegion
        name="Flows dock"
        hint="Palette · Inspector · Log · Flows AI"
        :on="isOn('flows-dock') || isOn('palette') || isOn('inspector') || isOn('log') || isOn('flows-ai')"
        span
        @hover="emit('hover', 'flows-dock')"
        @leave="emit('hover', null)"
        @select="emit('select', 'flows-dock')"
      />
    </template>

    <template v-else-if="kind === 'dock'">
      <AnatomyRegion
        name="Dock header"
        hint="Console | Terminal"
        :on="isOn('dock-header')"
        span
        @hover="emit('hover', 'dock-header')"
        @leave="emit('hover', null)"
        @select="emit('select', 'dock-header')"
      />
      <div class="editor-anatomy__split">
        <AnatomyRegion
          name="Console"
          :hint="hint('console')"
          :on="isOn('console')"
          tall
          @hover="emit('hover', 'console')"
          @leave="emit('hover', null)"
          @select="emit('select', 'console')"
        />
        <AnatomyRegion
          name="Terminal"
          :hint="hint('terminal', 'REPL · Code')"
          :on="isOn('terminal')"
          tall
          @hover="emit('hover', 'terminal')"
          @leave="emit('hover', null)"
          @select="emit('select', 'terminal')"
        />
      </div>
    </template>

    <template v-else-if="kind === 'home'">
      <AnatomyRegion
        name="Quick actions"
        :hint="hint('quick-actions')"
        :on="isOn('quick-actions')"
        span
        @hover="emit('hover', 'quick-actions')"
        @leave="emit('hover', null)"
        @select="emit('select', 'quick-actions')"
      />
      <div class="editor-anatomy__split">
        <AnatomyRegion
          name="Database statistics"
          :hint="hint('database-statistics')"
          :on="isOn('database-statistics')"
          @hover="emit('hover', 'database-statistics')"
          @leave="emit('hover', null)"
          @select="emit('select', 'database-statistics')"
        />
        <AnatomyRegion
          name="Server info"
          :hint="hint('server-info')"
          :on="isOn('server-info')"
          @hover="emit('hover', 'server-info')"
          @leave="emit('hover', null)"
          @select="emit('select', 'server-info')"
        />
      </div>
      <div class="editor-anatomy__split">
        <AnatomyRegion
          name="Charts"
          :hint="hint('charts')"
          :on="isOn('charts')"
          tall
          @hover="emit('hover', 'charts')"
          @leave="emit('hover', null)"
          @select="emit('select', 'charts')"
        />
        <AnatomyRegion
          name="All dataclasses"
          :hint="hint('all-dataclasses')"
          :on="isOn('all-dataclasses')"
          tall
          @hover="emit('hover', 'all-dataclasses')"
          @leave="emit('hover', null)"
          @select="emit('select', 'all-dataclasses')"
        />
      </div>
      <AnatomyRegion
        name="Tips & shortcuts"
        :hint="hint('tips-shortcuts')"
        :on="isOn('tips-shortcuts')"
        span
        @hover="emit('hover', 'tips-shortcuts')"
        @leave="emit('hover', null)"
        @select="emit('select', 'tips-shortcuts')"
      />
    </template>

    <template v-else>
      <div class="editor-anatomy__mosaic">
        <AnatomyRegion
          v-for="p in parts"
          :key="p.id"
          :name="p.name"
          :hint="p.purpose"
          :on="isOn(p.id)"
          @hover="emit('hover', p.id)"
          @leave="emit('hover', null)"
          @select="emit('select', p.id)"
        />
      </div>
    </template>
  </div>
</template>
