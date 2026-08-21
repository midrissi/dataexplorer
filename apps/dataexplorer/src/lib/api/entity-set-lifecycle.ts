import { useTabsStore } from '~/store/tabs'
import { client, currentEntitySetByDataclass } from './client'
import type { EntitySetReleaseInput } from './constants'

export function normalizeEntitySetReleaseInput(
  dataClass: string,
  entitySetId: string
): EntitySetReleaseInput {
  const normalizedDataClass = dataClass.trim()
  const id = entitySetId.trim()
  if (!normalizedDataClass) throw new Error('dataClass is required')
  if (!id) throw new Error('entitySetId is required')
  return { dataClass: normalizedDataClass, entitySetId: id }
}

export async function releaseEntitySetOnServer(
  dataclassName: string,
  entitySetId: string
): Promise<void> {
  const cached = currentEntitySetByDataclass.get(dataclassName)
  if (cached?.entitySetId === entitySetId) {
    currentEntitySetByDataclass.delete(dataclassName)
  }
  try {
    await client.releaseEntitySet(dataclassName, entitySetId)
  } catch {
    // Entity set may already be released or expired
  }
}

export function detachEntitySetFromTabs(dataclassName: string, entitySetId: string): number {
  const tabsStore = useTabsStore.getState()
  let detachedTabs = 0
  const tabs = tabsStore.tabs.map((tab) => {
    if (tab.type !== 'dataclass') return tab
    if (tab.entitySetId !== entitySetId || tab.dataclassName !== dataclassName) return tab
    detachedTabs += 1
    return { ...tab, entitySetId: null }
  })
  if (detachedTabs > 0) {
    useTabsStore.setState({ tabs })
  }
  return detachedTabs
}

export function detachEntitySetsFromTabs(
  entitySets: Array<{ dataClass: string; entitySetId: string }>
): number {
  const releaseKeys = new Set(
    entitySets.map(({ dataClass, entitySetId }) => `${dataClass}:${entitySetId}`)
  )
  const tabsStore = useTabsStore.getState()
  let detachedTabs = 0
  const tabs = tabsStore.tabs.map((tab) => {
    if (tab.type !== 'dataclass' || !tab.entitySetId || !tab.dataclassName) return tab
    const key = `${tab.dataclassName}:${tab.entitySetId}`
    if (!releaseKeys.has(key)) return tab
    detachedTabs += 1
    return { ...tab, entitySetId: null }
  })
  if (detachedTabs > 0) {
    useTabsStore.setState({ tabs })
  }
  return detachedTabs
}
