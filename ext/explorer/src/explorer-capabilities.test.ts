import { describe, expect, test } from 'bun:test'
import { canCreateUnder, getExplorerCapabilities } from './explorer-capabilities'

const projectDir = '/proj/Project'
const sourcesPath = '/proj/Project/Sources'

describe('explorer capabilities', () => {
  test('Methods folder only allows new method', () => {
    const caps = getExplorerCapabilities({
      path: `${sourcesPath}/Methods`,
      kind: 'directory',
      projectDir,
      sourcesPath,
    })
    expect(caps.canCreate).toEqual(['method'])
    expect(caps.canDelete).toBe(false)
    expect(caps.canRename).toBe(false)
  })

  test('method file only allows new method sibling', () => {
    const caps = getExplorerCapabilities({
      path: `${sourcesPath}/Methods/dataInit.4dm`,
      kind: 'file',
      projectDir,
      sourcesPath,
    })
    expect(caps.canCreate).toEqual(['method'])
    expect(caps.canDelete).toBe(true)
    expect(caps.canRename).toBe(true)
  })

  test('Classes folder only allows new class', () => {
    const caps = getExplorerCapabilities({
      path: `${sourcesPath}/Classes`,
      kind: 'directory',
      projectDir,
      sourcesPath,
    })
    expect(caps.canCreate).toEqual(['class'])
    expect(caps.canDelete).toBe(false)
  })

  test('project file cannot be deleted or renamed', () => {
    const caps = getExplorerCapabilities({
      path: `${projectDir}/Cars.4DProject`,
      kind: 'file',
      projectDir,
      sourcesPath,
    })
    expect(caps.canDelete).toBe(false)
    expect(caps.canRename).toBe(false)
    expect(caps.canCut).toBe(false)
    expect(caps.canCreate).toEqual(['file', 'directory', 'method', 'class'])
  })

  test('Sources allows method and class shortcuts', () => {
    const caps = getExplorerCapabilities({
      path: sourcesPath,
      kind: 'directory',
      projectDir,
      sourcesPath,
    })
    expect(caps.canCreate).toEqual(['method', 'class'])
    expect(caps.canDelete).toBe(false)
  })

  test('canCreateUnder blocks folders inside Methods', () => {
    expect(canCreateUnder(`${sourcesPath}/Methods`, 'directory', projectDir, sourcesPath)).toBe(
      false
    )
    expect(canCreateUnder(`${sourcesPath}/Methods`, 'file', projectDir, sourcesPath)).toBe(false)
    expect(canCreateUnder(`${sourcesPath}/Methods`, 'method', projectDir, sourcesPath)).toBe(true)
  })

  test('database package root allows create and cannot be deleted', () => {
    const caps = getExplorerCapabilities({
      path: '/proj',
      kind: 'directory',
      projectDir,
      sourcesPath,
    })
    expect(caps.zone).toBe('projectRoot')
    expect(caps.canCreate).toEqual(['file', 'directory', 'method', 'class'])
    expect(caps.canDelete).toBe(false)
    expect(caps.canRename).toBe(false)
    expect(caps.canExclude).toBe(false)
  })

  test('package-root extras can be excluded without deleting', () => {
    const caps = getExplorerCapabilities({
      path: '/proj/_reversa_sdd',
      kind: 'directory',
      projectDir,
      sourcesPath,
    })
    expect(caps.canExclude).toBe(true)
    expect(caps.canDelete).toBe(true)
  })

  test('protected Sources folder can still be excluded from the tree', () => {
    const caps = getExplorerCapabilities({
      path: sourcesPath,
      kind: 'directory',
      projectDir,
      sourcesPath,
    })
    expect(caps.canDelete).toBe(false)
    expect(caps.canExclude).toBe(true)
  })

  test('Resources and WebFolder are regular folders at the package root', () => {
    const resources = getExplorerCapabilities({
      path: '/proj/Resources',
      kind: 'directory',
      projectDir,
      sourcesPath,
    })
    expect(resources.canCreate).toEqual(['file', 'directory'])
    expect(resources.canDelete).toBe(true)
    expect(resources.canRename).toBe(true)

    const webFolder = getExplorerCapabilities({
      path: '/proj/WebFolder',
      kind: 'directory',
      projectDir,
      sourcesPath,
    })
    expect(webFolder.canCreate).toEqual(['file', 'directory'])
    expect(webFolder.canDelete).toBe(true)
  })
})
