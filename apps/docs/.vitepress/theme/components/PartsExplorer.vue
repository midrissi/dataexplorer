<script setup lang="ts">
import { withBase } from 'vitepress'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import {
  countParts,
  flattenParts,
  PARTS_CATALOG_GROUPS,
  screenById,
  type UiPart,
  type UiScreen,
  uiScreens,
} from '../../data/parts'
import { docsScreenshotPaths, screenshotBaseName } from '../doc-screenshots'
import EditorAnatomy from './EditorAnatomy.vue'
import AppLayoutDiagram from './AppLayoutDiagram.vue'
import ScreenshotFrame from './ScreenshotFrame.vue'

const query = ref('')
const selectedId = ref<string | null>(null)
const activePartId = ref<string | null>(null)
const hoverId = ref<string | null>(null)

const catalogScreens = uiScreens.filter((s) =>
  PARTS_CATALOG_GROUPS.some((g) => g.id === s.group)
)

const workspaceScreen = screenById.workspace

const selected = computed(() =>
  selectedId.value ? (screenById[selectedId.value] ?? null) : null
)

const focused = computed(() => selected.value !== null)

const diagramActive = computed(() => hoverId.value ?? activePartId.value)

const namedPartCount = uiScreens.reduce((n, s) => n + countParts(s.parts), 0)

const layoutHover = computed(() => (focused.value ? diagramActive.value : hoverId.value))

const stackFocus = computed(
  () =>
    Boolean(selected.value) &&
    (!selected.value?.screenshot || selected.value.anatomy === 'status-bar')
)

const filteredScreens = computed(() => {
  const q = query.value.trim().toLowerCase()
  return catalogScreens.filter((s) => {
    if (!q) return true
    if (s.title.toLowerCase().includes(q) || s.purpose.toLowerCase().includes(q)) return true
    return flattenParts(s.parts).some(
      (p) => p.name.toLowerCase().includes(q) || p.purpose.toLowerCase().includes(q)
    )
  })
})

function thumb(src?: string): { dark: string; light: string } | null {
  if (!src) return null
  const paths = docsScreenshotPaths(screenshotBaseName(src))
  return { dark: withBase(paths.dark), light: withBase(paths.light) }
}

const catalogItems = computed(() =>
  filteredScreens.value.map((s) => ({ screen: s, thumbs: thumb(s.screenshot) }))
)

type SearchHit = { screen: UiScreen; partName: string; purpose: string; partId?: string }

const searchHits = computed((): SearchHit[] => {
  const q = query.value.trim().toLowerCase()
  if (q.length < 2) return []
  const hits: SearchHit[] = []
  for (const s of uiScreens) {
    if (s.title.toLowerCase().includes(q)) {
      hits.push({ screen: s, partName: s.title, purpose: s.purpose })
    }
    for (const p of flattenParts(s.parts)) {
      if (p.name.toLowerCase().includes(q) || p.purpose.toLowerCase().includes(q)) {
        hits.push({ screen: s, partName: p.name, purpose: p.purpose, partId: p.id })
      }
    }
    if (hits.length > 12) break
  }
  return hits.slice(0, 12)
})

function writeHash(id: string | null, partId?: string | null) {
  if (typeof window === 'undefined') return
  const next = id ? (partId ? `${id}:${partId}` : id) : ''
  const hash = next ? `#${next}` : ''
  const url = `${window.location.pathname}${window.location.search}${hash}`
  if (`${window.location.pathname}${window.location.search}${window.location.hash}` !== url) {
    history.replaceState(null, '', url)
  }
}

function selectScreen(id: string, partId?: string) {
  selectedId.value = id
  activePartId.value = partId ?? null
  hoverId.value = null
  query.value = ''
  writeHash(id, activePartId.value)
}

function backToPicker() {
  selectedId.value = null
  activePartId.value = null
  hoverId.value = null
  writeHash(null)
}

function applyHash() {
  if (typeof window === 'undefined') return
  const raw = window.location.hash.replace(/^#/, '')
  if (!raw) {
    selectedId.value = null
    activePartId.value = null
    return
  }
  const [rawScreenId, partId] = raw.split(':')
  const screenId = rawScreenId === 'dataclass-editor' ? 'dataclass-browser' : rawScreenId
  if (screenId && screenById[screenId]) {
    selectedId.value = screenId
    activePartId.value = partId || null
  }
}

function parentIdOf(partId: string): string | null {
  const parts = selected.value?.parts
  if (!parts) return null
  for (const part of parts) {
    if (part.id === partId) return part.id
    if (part.children?.some((child) => child.id === partId)) return part.id
  }
  return partId
}

function onSelectPart(id: string) {
  if (selectedId.value === 'workspace' && id !== 'editor' && screenById[id]) {
    selectScreen(id)
    return
  }
  const parent = parentIdOf(id)
  const openParent = activePartId.value ? parentIdOf(activePartId.value) : null
  if (id === parent && openParent === parent) {
    activePartId.value = null
    hoverId.value = null
    if (selectedId.value) writeHash(selectedId.value, null)
    return
  }
  activePartId.value = id
  hoverId.value = null
  if (selectedId.value) writeHash(selectedId.value, id)
}

function onLayoutSelect(id: string) {
  if (id === 'editor') {
    selectScreen('workspace', 'editor')
    return
  }
  if (screenById[id]) {
    selectScreen(id)
    return
  }
  selectScreen('workspace', id)
}

function onLayoutHover(id: string | null) {
  hoverId.value = id
}

function onPartHover(id: string | null) {
  hoverId.value = id
}

function hostLabel(screen: UiScreen): string | null {
  if (screen.host === 'desktop') return 'Desktop'
  if (screen.host === 'mobile') return 'Mobile'
  return null
}

function isExpanded(part: UiPart): boolean {
  const id = activePartId.value
  if (!id) return false
  if (id === part.id) return true
  return Boolean(part.children?.some((child) => child.id === id))
}

function catalogIndex(i: number): string {
  return String(i + 1).padStart(2, '0')
}

function partsLabel(n: number): string {
  return n === 1 ? '1 part' : `${n} parts`
}

onMounted(() => {
  applyHash()
  window.addEventListener('hashchange', applyHash)
})

onUnmounted(() => {
  window.removeEventListener('hashchange', applyHash)
})
</script>

<template>
  <div class="parts-explorer" :class="{ 'parts-explorer--focused': focused }">
    <template v-if="!focused">
      <div class="parts-explorer__top">
        <header class="parts-explorer__masthead">
          <p class="parts-explorer__eyebrow">Interface anatomy</p>
          <h1 class="parts-explorer__title">Name every part</h1>
          <p class="parts-explorer__lede">
            The workspace chrome first, then every editor. Search a label or click a region.
          </p>
          <p class="parts-explorer__stats">
            <span>6 layout regions</span>
            <span aria-hidden="true">·</span>
            <span>{{ catalogScreens.length }} editors</span>
            <span aria-hidden="true">·</span>
            <span>{{ namedPartCount }} named parts</span>
          </p>

          <div class="parts-explorer__find">
            <label class="parts-explorer__search-label" for="parts-search">Find a part</label>
            <input
              id="parts-search"
              v-model="query"
              class="parts-explorer__search"
              type="search"
              placeholder="Query bar, Flows, Settings…"
              autocomplete="off"
              aria-controls="parts-search-hits"
            />
            <ul
              v-if="searchHits.length"
              id="parts-search-hits"
              class="parts-explorer__hits"
              role="listbox"
            >
              <li v-for="(hit, i) in searchHits" :key="`${hit.screen.id}-${hit.partName}-${i}`">
                <button
                  type="button"
                  class="parts-explorer__hit"
                  @click="selectScreen(hit.screen.id, hit.partId)"
                >
                  <span class="parts-explorer__hit-part">{{ hit.partName }}</span>
                  <span class="parts-explorer__hit-screen">{{ hit.screen.title }}</span>
                </button>
              </li>
            </ul>
          </div>
        </header>
      </div>

      <section
        v-if="workspaceScreen"
        id="workspace"
        class="parts-explorer__layout"
        aria-labelledby="workspace-heading"
      >
        <div class="parts-explorer__catalog-head">
          <h2 id="workspace-heading" class="parts-explorer__section-label">Workspace</h2>
        </div>
        <p class="parts-explorer__layout-lede">{{ workspaceScreen.purpose }}</p>
        <div class="parts-explorer__layout-body">
          <AppLayoutDiagram
            :active-id="layoutHover"
            @hover="onLayoutHover"
            @select="onLayoutSelect"
          />
          <ol class="parts-explorer__toc parts-explorer__toc--layout" aria-label="Workspace regions">
            <li
              v-for="(part, i) in workspaceScreen.parts"
              :key="part.id"
              class="parts-explorer__toc-item"
              :class="{ 'is-on': hoverId === part.id }"
            >
              <button
                type="button"
                class="parts-explorer__toc-btn"
                @click="onLayoutSelect(part.id)"
                @mouseenter="onLayoutHover(part.id)"
                @mouseleave="onLayoutHover(null)"
                @focus="onLayoutHover(part.id)"
                @blur="onLayoutHover(null)"
              >
                <span class="parts-explorer__toc-num" aria-hidden="true">{{ catalogIndex(i) }}</span>
                <span class="parts-explorer__toc-body">
                  <span class="parts-explorer__toc-title">{{ part.name }}</span>
                  <span class="parts-explorer__toc-desc">{{ part.purpose }}</span>
                </span>
              </button>
            </li>
          </ol>
        </div>
      </section>

      <section id="parts-catalog" class="parts-explorer__catalog" aria-labelledby="parts-catalog-heading">
        <div class="parts-explorer__catalog-head">
          <h2 id="parts-catalog-heading" class="parts-explorer__section-label">Editors</h2>
        </div>

        <p v-if="catalogItems.length === 0" class="parts-explorer__empty">
          Nothing named that. Try another word, or clear the search.
        </p>

        <ol class="parts-explorer__rows">
          <li
            v-for="(item, i) in catalogItems"
            :key="item.screen.id"
            class="parts-explorer__row"
          >
            <button
              type="button"
              class="parts-explorer__row-btn"
              @click="selectScreen(item.screen.id)"
            >
              <span class="parts-explorer__row-num" aria-hidden="true">{{ catalogIndex(i) }}</span>
              <span class="parts-explorer__row-body">
                <span class="parts-explorer__row-title">{{ item.screen.title }}</span>
                <span class="parts-explorer__row-desc">{{ item.screen.purpose }}</span>
                <span class="parts-explorer__row-meta">
                  {{ partsLabel(countParts(item.screen.parts)) }}
                  <template v-if="hostLabel(item.screen)">
                    · {{ hostLabel(item.screen) }}
                  </template>
                </span>
              </span>
              <span v-if="item.thumbs" class="parts-explorer__thumb" aria-hidden="true">
                <img
                  class="doc-screenshot__img doc-screenshot__img--dark"
                  :src="item.thumbs.dark"
                  alt=""
                  loading="lazy"
                />
                <img
                  class="doc-screenshot__img doc-screenshot__img--light"
                  :src="item.thumbs.light"
                  alt=""
                  loading="lazy"
                />
              </span>
              <span v-else class="parts-explorer__thumb parts-explorer__thumb--blank" aria-hidden="true" />
            </button>
          </li>
        </ol>
      </section>
    </template>

    <section v-else-if="selected" :id="selected.id" class="parts-explorer__focus">
      <button type="button" class="parts-explorer__back" @click="backToPicker">
        ← Anatomy
      </button>
      <header class="parts-explorer__detail-head">
        <div>
          <p class="parts-explorer__eyebrow">{{ selected.group }}</p>
          <h2 class="parts-explorer__detail-title">{{ selected.title }}</h2>
          <p class="parts-explorer__detail-purpose">{{ selected.purpose }}</p>
          <p v-if="hostLabel(selected)" class="parts-explorer__host">{{ hostLabel(selected) }}</p>
        </div>
        <a v-if="selected.guide" class="parts-explorer__guide" :href="withBase(selected.guide)">
          How it works
          <span aria-hidden="true">→</span>
        </a>
      </header>

      <ScreenshotFrame
        v-if="selected.screenshot"
        :src="selected.screenshot"
        :alt="selected.title"
        :caption="selected.title"
      />

      <div
        class="parts-explorer__detail-body"
        :class="{ 'parts-explorer__detail-body--stack': stackFocus }"
      >
        <figure
          v-if="selected.anatomy !== 'workspace'"
          class="parts-anatomy"
          :class="{ 'parts-anatomy--stage': selected.anatomy === 'status-bar' }"
        >
          <EditorAnatomy
            :kind="selected.anatomy"
            :parts="selected.parts"
            :active-id="diagramActive"
            @hover="onPartHover"
            @select="onSelectPart"
          />
        </figure>
        <div v-else class="parts-explorer__workspace-map">
          <EditorAnatomy
            :kind="selected.anatomy"
            :parts="selected.parts"
            :active-id="diagramActive"
            @hover="onPartHover"
            @select="onSelectPart"
          />
        </div>
        <ol
          v-if="stackFocus"
          class="parts-explorer__rows parts-explorer__rows--parts"
          aria-label="Named parts"
        >
          <li
            v-for="(part, i) in selected.parts"
            :key="part.id"
            class="parts-explorer__row"
            :class="{ 'is-on': isExpanded(part) }"
          >
            <button type="button" class="parts-explorer__row-btn" @click="onSelectPart(part.id)">
              <span class="parts-explorer__row-num" aria-hidden="true">{{ catalogIndex(i) }}</span>
              <span class="parts-explorer__row-body">
                <span class="parts-explorer__row-title">{{ part.name }}</span>
                <span class="parts-explorer__row-desc">{{ part.purpose }}</span>
              </span>
            </button>
          </li>
        </ol>
        <ol v-else class="parts-explorer__toc" aria-label="Named parts">
          <li
            v-for="(part, i) in selected.parts"
            :key="part.id"
            class="parts-explorer__toc-item"
            :class="{ 'is-on': isExpanded(part) }"
          >
            <button
              type="button"
              class="parts-explorer__toc-btn"
              :aria-expanded="isExpanded(part)"
              @click="onSelectPart(part.id)"
            >
              <span class="parts-explorer__toc-num" aria-hidden="true">{{ catalogIndex(i) }}</span>
              <span class="parts-explorer__toc-body">
                <span class="parts-explorer__toc-title">{{ part.name }}</span>
                <span v-if="isExpanded(part)" class="parts-explorer__toc-desc">{{
                  part.purpose
                }}</span>
              </span>
              <span class="parts-explorer__toc-chevron" aria-hidden="true">{{
                isExpanded(part) ? '–' : '+'
              }}</span>
            </button>
            <ul
              v-if="isExpanded(part) && part.children?.length"
              class="parts-explorer__nested"
            >
              <li v-for="child in part.children" :key="child.id">
                <button
                  type="button"
                  class="parts-explorer__nested-btn"
                  :class="{ 'is-on': activePartId === child.id }"
                  @click="onSelectPart(child.id)"
                >
                  <span class="parts-explorer__nested-name">{{ child.name }}</span>
                  <span class="parts-explorer__nested-purpose">{{ child.purpose }}</span>
                </button>
              </li>
            </ul>
          </li>
        </ol>
      </div>
    </section>
  </div>
</template>
