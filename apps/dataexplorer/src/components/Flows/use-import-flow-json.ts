import { useFlowsStore } from '~/store/flows'

/** Import a flow JSON document. Callers should show failures in the same surface. */
export function useImportFlowJson() {
  const importFlowJson = useFlowsStore((s) => s.importFlowJson)

  return (text: string) => importFlowJson(text)
}
