import * as React from 'react'

function createRowKey(): string {
  return crypto.randomUUID()
}

/** Stable React keys for editable lists that lack item ids (syncs to length). */
export function useStableListKeys(length: number): readonly string[] {
  const [keys, setKeys] = React.useState<string[]>(() =>
    Array.from({ length }, () => createRowKey())
  )

  React.useEffect(() => {
    setKeys((prev) => {
      if (prev.length === length) return prev
      if (prev.length < length) {
        const next = prev.slice()
        while (next.length < length) next.push(createRowKey())
        return next
      }
      return prev.slice(0, length)
    })
  }, [length])

  return keys
}
