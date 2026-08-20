import { api } from '~/lib/api'

export type FlowRunnerStatus = {
  running?: boolean
  paused?: boolean
  task?: string
  subTask?: string
  progress?: number
  currentNodeId?: string
  flowName?: string
  completed?: number
  total?: number
  error?: string
}

let catalogHasFlowRunner: boolean | null = null

export async function detectFlowRunner(): Promise<boolean> {
  if (catalogHasFlowRunner != null) return catalogHasFlowRunner
  try {
    const catalog = await api.getCatalog()
    const singletons = (catalog as { singletons?: { name?: string }[] })?.singletons
    catalogHasFlowRunner = Boolean(
      Array.isArray(singletons) &&
        singletons.some((s) => String(s.name).toLowerCase() === 'flowrunner')
    )
  } catch {
    catalogHasFlowRunner = false
  }
  return catalogHasFlowRunner
}

export function resetFlowRunnerDetection(): void {
  catalogHasFlowRunner = null
}

export async function startServerFlowRun(flow: unknown): Promise<{ ok: boolean; error?: string }> {
  try {
    const result = await api.callMethod({
      scope: 'singleton',
      singletonName: 'FlowRunner',
      methodName: 'run',
      params: [flow],
      createEntitySet: false,
    })
    const body = (result.body ?? result) as { ok?: boolean; error?: string }
    if (body && body.ok === false) return { ok: false, error: body.error }
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}

export async function pollServerFlowStatus(): Promise<FlowRunnerStatus | null> {
  try {
    const result = await api.callMethod({
      scope: 'singleton',
      singletonName: 'FlowRunner',
      methodName: 'status',
      params: [],
      createEntitySet: false,
    })
    return (result.body ?? result) as FlowRunnerStatus
  } catch {
    return null
  }
}

export async function pauseServerFlow(): Promise<void> {
  await api.callMethod({
    scope: 'singleton',
    singletonName: 'FlowRunner',
    methodName: 'pause',
    params: [],
    createEntitySet: false,
  })
}

export async function resumeServerFlow(): Promise<void> {
  await api.callMethod({
    scope: 'singleton',
    singletonName: 'FlowRunner',
    methodName: 'resume',
    params: [],
    createEntitySet: false,
  })
}

export async function stopServerFlow(): Promise<void> {
  await api.callMethod({
    scope: 'singleton',
    singletonName: 'FlowRunner',
    methodName: 'stop',
    params: [],
    createEntitySet: false,
  })
}
