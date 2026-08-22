/** Display title for a flow block in the connection inspector. */
export function flowEdgeEndpointTitle(name: string | undefined, typeLabel: string): string {
  const trimmed = name?.trim()
  if (trimmed && trimmed !== typeLabel) return trimmed
  return typeLabel
}

/** Handle id used for i18n (`flows.ports.{id}`) and the port chip. */
export function flowEdgePortId(handle: string | null | undefined, fallback: string): string {
  if (!handle || handle === 'default') return fallback
  return handle
}
