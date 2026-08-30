import { describe, expect, test } from 'bun:test'
import type { ProjectTreeNode } from '@4d/ide-extension-api'
import {
  isSimpleRelativeExcludePattern,
  pruneExcludedFromTree,
  relativeIdFromSimpleExcludePattern,
  removeExplorerNodesByRelativeIds,
} from './prune-excluded-tree'

function dir(id: string, children: ProjectTreeNode[] = []): ProjectTreeNode {
  return {
    id,
    name: id.split('/').pop() ?? id,
    path: `/root/${id}`,
    kind: 'directory',
    children,
    exists: true,
  }
}

function file(id: string): ProjectTreeNode {
  return {
    id,
    name: id.split('/').pop() ?? id,
    path: `/root/${id}`,
    kind: 'file',
    exists: true,
  }
}

describe('pruneExcludedFromTree', () => {
  test('removes excluded top-level folders without touching siblings', () => {
    const tree = [
      dir('_reversa_sdd', [file('_reversa_sdd/a.txt')]),
      dir('scripts', [file('scripts/run.py')]),
      file('readme.md'),
    ]
    const next = pruneExcludedFromTree(tree, ['_reversa_sdd/**'])
    expect(next.map((n) => n.id)).toEqual(['scripts', 'readme.md'])
    expect(next[0]?.children?.[0]?.id).toBe('scripts/run.py')
  })

  test('prunes nested matches and keeps parent folders', () => {
    const tree = [dir('scripts', [file('scripts/keep.py'), file('scripts/secret.env')])]
    const next = pruneExcludedFromTree(tree, ['scripts/secret.env'])
    expect(next).toHaveLength(1)
    expect(next[0]?.children?.map((c) => c.id)).toEqual(['scripts/keep.py'])
  })

  test('uses id removal for simple patterns (no glob walk)', () => {
    expect(isSimpleRelativeExcludePattern('.agents/**')).toBe(true)
    expect(relativeIdFromSimpleExcludePattern('.agents/**')).toBe('.agents')
    const tree = [dir('.agents', [file('.agents/skill.md')]), dir('scripts')]
    const next = removeExplorerNodesByRelativeIds(tree, new Set(['.agents']))
    expect(next.map((n) => n.id)).toEqual(['scripts'])
  })
})
