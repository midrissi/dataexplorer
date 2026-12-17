import { cn } from '@4d/ui'
import { NOTE_COLOR_CLASSES, NOTE_COLORS, type NoteColor } from './notes-document'

export function NoteColorPalette({
  value,
  onChange,
  className,
}: {
  value: NoteColor
  onChange: (color: NoteColor) => void
  className?: string
}) {
  return (
    <fieldset className={cn('m-0 flex items-center gap-1.5 border-0 p-0', className)}>
      <legend className="sr-only">Sticker color</legend>
      {NOTE_COLORS.map((color) => {
        const meta = NOTE_COLOR_CLASSES[color]
        const selected = value === color
        return (
          <button
            key={color}
            type="button"
            title={meta.label}
            aria-label={meta.label}
            aria-pressed={selected}
            onClick={() => onChange(color)}
            className={cn(
              'size-4 rounded-full border border-black/10 shadow-sm transition-transform dark:border-white/15',
              meta.swatch,
              'focus-visible:ring-ring hover:scale-110 focus-visible:ring-2 focus-visible:ring-offset-1 focus-visible:outline-none',
              selected &&
                'ring-foreground/40 scale-110 ring-2 ring-offset-1 ring-offset-transparent'
            )}
          />
        )
      })}
    </fieldset>
  )
}
