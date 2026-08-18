import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  buildCopySessionUrl,
  COPY_SESSION_4D_FILENAME,
  COPY_SESSION_4D_SOURCE,
  COPY_SESSION_NO_COOKIES,
  type CopySessionBridge,
  type CopySessionBrowserId,
  type CopySessionStatus,
  copySessionBrowserOptions,
  isUsableServerUrl,
  loadCopySessionPath,
  openExternalUrl,
  originFromBaseUrl,
  saveCopySessionPath,
} from '~/lib/copy-session'
import { downloadBytes } from '~/lib/download-bytes'

type UseCopySessionWizardOptions = {
  baseUrl: string
  bridge: CopySessionBridge
  onCookies: (cookies: Record<string, string>) => void
}

/**
 * Connection-wizard sign-in flow: start a callback, open copySession, wait for cookies.
 */
export function useCopySessionWizard({ baseUrl, bridge, onCookies }: UseCopySessionWizardOptions) {
  const origin = useMemo(() => originFromBaseUrl(baseUrl), [baseUrl])
  const showControl = isUsableServerUrl(baseUrl)
  const [catalogPath, setCatalogPathState] = useState(() =>
    origin ? loadCopySessionPath(origin) : loadCopySessionPath('')
  )
  const [status, setStatus] = useState<CopySessionStatus>('idle')
  const [error, setError] = useState<string | null>(null)
  const sessionRef = useRef<{
    state: string
    url: string
    abort: AbortController
  } | null>(null)
  const onCookiesRef = useRef(onCookies)
  onCookiesRef.current = onCookies
  const bridgeRef = useRef(bridge)
  bridgeRef.current = bridge

  useEffect(() => {
    if (origin) setCatalogPathState(loadCopySessionPath(origin))
  }, [origin])

  const setCatalogPath = useCallback(
    (path: string) => {
      setCatalogPathState(path)
      if (origin) saveCopySessionPath(origin, path)
    },
    [origin]
  )

  const resetSession = useCallback(() => {
    const current = sessionRef.current
    sessionRef.current = null
    current?.abort.abort()
    void bridgeRef.current.cancel()
  }, [])

  useEffect(() => () => resetSession(), [resetSession])

  const prepare = useCallback(async () => {
    if (sessionRef.current) return sessionRef.current
    if (!origin) throw new Error('Enter a server URL first')
    const started = await bridgeRef.current.start(origin)
    const url = buildCopySessionUrl({
      baseUrl,
      path: catalogPath,
      callbackUrl: started.callbackUrl,
      state: started.state,
    })
    const abort = new AbortController()
    const session = { state: started.state, url, abort }
    sessionRef.current = session
    setStatus('waiting')
    setError(null)
    void bridgeRef.current
      .wait(started.state, abort.signal)
      .then((payload) => {
        if (sessionRef.current?.state !== started.state) return
        const cookies = payload.cookies ?? {}
        if (Object.keys(cookies).length === 0) {
          setStatus('error')
          setError(COPY_SESSION_NO_COOKIES)
          sessionRef.current = null
          void bridgeRef.current.cancel()
          return
        }
        onCookiesRef.current(cookies)
        setStatus('received')
        sessionRef.current = null
        void bridgeRef.current.cancel()
      })
      .catch((err: unknown) => {
        if (abort.signal.aborted) return
        sessionRef.current = null
        setStatus('error')
        setError(err instanceof Error ? err.message : String(err))
      })
    return session
  }, [baseUrl, catalogPath, origin])

  const signIn = useCallback(
    async (openWith?: string) => {
      try {
        const session = await prepare()
        await openExternalUrl(session.url, openWith)
      } catch (err) {
        setStatus('error')
        setError(err instanceof Error ? err.message : String(err))
      }
    },
    [prepare]
  )

  const copyLink = useCallback(async () => {
    try {
      const session = await prepare()
      await navigator.clipboard.writeText(session.url)
      return session.url
    } catch (err) {
      setStatus('error')
      setError(err instanceof Error ? err.message : String(err))
      throw err
    }
  }, [prepare])

  const openWithBrowser = useCallback(
    async (id?: CopySessionBrowserId) => {
      const option = id ? copySessionBrowserOptions().find((item) => item.id === id) : undefined
      await signIn(option?.openWith)
    },
    [signIn]
  )

  const cancel = useCallback(() => {
    resetSession()
    setStatus('idle')
    setError(null)
  }, [resetSession])

  const downloadSingleton = useCallback(async () => {
    await downloadBytes({
      filename: COPY_SESSION_4D_FILENAME,
      bytes: new TextEncoder().encode(COPY_SESSION_4D_SOURCE),
      mime: 'text/plain;charset=utf-8',
    })
  }, [])

  const browsers = useMemo(() => copySessionBrowserOptions(), [])

  return {
    showControl,
    catalogPath,
    setCatalogPath,
    status,
    error,
    browsers,
    signIn,
    copyLink,
    openWithBrowser,
    cancel,
    downloadSingleton,
  }
}
