import { useEffect, useRef, useState } from 'react'
import {
  estimatedCharsPerLine,
  wrapFilenameTwoLines,
} from '~/lib/trusted-folders/filename-ellipsis'

export function TrustedFolderIconName({ name }: { name: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const [display, setDisplay] = useState(name)

  useEffect(() => {
    const el = ref.current
    if (!el) return

    const update = () => {
      const fontSize = Number.parseFloat(getComputedStyle(el).fontSize) || 12
      setDisplay(wrapFilenameTwoLines(name, estimatedCharsPerLine(el.clientWidth, fontSize)))
    }

    update()
    const observer = new ResizeObserver(update)
    observer.observe(el)
    return () => observer.disconnect()
  }, [name])

  return (
    <span
      ref={ref}
      className="line-clamp-2 w-full text-center text-[12px] leading-snug font-medium break-all whitespace-pre-line"
    >
      {display}
    </span>
  )
}
