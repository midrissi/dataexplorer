import { useEffect, useState } from 'react'

/** Expand while a tool runs; collapse automatically when it finishes. */
export function useToolRowOpen(done: boolean): {
  open: boolean
  setOpen: React.Dispatch<React.SetStateAction<boolean>>
} {
  const [open, setOpen] = useState(!done)

  useEffect(() => {
    if (done) setOpen(false)
  }, [done])

  return { open, setOpen }
}
