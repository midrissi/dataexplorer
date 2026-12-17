import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@4d/ui'
import type { JSONSchema, JSONSchemaRef } from '../types'
import { useSchemaBuilderI18n } from './schema-builder'

export interface RefEditorProps {
  value: JSONSchemaRef
  definitions: Record<string, JSONSchema>
  onChange: (schema: JSONSchema) => void
  onOpenDefinitions?: () => void
}

export function RefEditor({ value, definitions, onChange, onOpenDefinitions }: RefEditorProps) {
  const t = useSchemaBuilderI18n()
  const refId = value.$ref.replace(/^#\/\$defs\//, '').replace(/^#\/definitions\//, '')
  const ids = Object.keys(definitions)

  const handleChange = (id: string) => {
    onChange({ $ref: `#/$defs/${id}` })
  }

  return (
    <div className="bg-muted/10 flex flex-col gap-1 rounded p-1.5">
      <div className="flex items-center gap-1.5">
        <Select value={refId} onValueChange={handleChange}>
          <SelectTrigger className="h-6 flex-1 text-xs">
            <SelectValue placeholder={t('placeholderChooseDefinition')} />
          </SelectTrigger>
          <SelectContent>
            {ids.map((id) => (
              <SelectItem key={id} value={id}>
                {id}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        {onOpenDefinitions && (
          <button
            type="button"
            onClick={onOpenDefinitions}
            className="text-primary text-xs font-medium whitespace-nowrap transition-colors hover:underline"
          >
            {t('refEditDefinitions')}
          </button>
        )}
      </div>
    </div>
  )
}
