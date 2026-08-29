import type { Disposable } from './disposable'

/** Semantic colors for explorer / tree decorations (mapped to theme classes by the host). */
export type FileDecorationColor =
  | 'modified'
  | 'added'
  | 'deleted'
  | 'untracked'
  | 'conflict'
  | 'renamed'
  | 'ignored'

export interface FileDecoration {
  /** Short badge (e.g. `M`, `A`, `U`). Folders with only propagated changes often omit this. */
  badge?: string
  tooltip?: string
  color?: FileDecorationColor
  /**
   * When true, the path itself is clean but a descendant is dirty (folder rollup).
   * Explorer shows a colored dot instead of a letter.
   */
  propagated?: boolean
}

export interface FileDecorationProvider {
  /**
   * Return a decoration for a project-relative path (`node.id` in the explorer tree).
   * Return `undefined` when undecorated.
   */
  provideFileDecoration(
    relativePath: string,
    kind: 'file' | 'directory'
  ): FileDecoration | undefined
  /**
   * Fire when decorations change. Pass specific relative paths, or `undefined` to refresh all.
   */
  onDidChangeFileDecorations?: (listener: (paths: string[] | undefined) => void) => Disposable
}
