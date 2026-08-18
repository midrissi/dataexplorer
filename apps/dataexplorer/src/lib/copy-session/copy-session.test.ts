import { describe, expect, it } from 'bun:test'
import { mergeCookieEntries } from './cookies'
import { COPY_SESSION_4D_SOURCE } from './copy-session-4d-source'
import { maskSessionId } from './mask'
import {
  decodeCookiesBase64Url,
  encodeCookiesBase64Url,
  parseCopySessionDeepLink,
  parseCopySessionPayload,
} from './payload'
import { DEFAULT_COPY_SESSION_PATH } from './types'
import {
  buildCopySessionUrl,
  formatCopySessionParams,
  isUsableServerUrl,
  originFromBaseUrl,
} from './url'

describe('copy session URLs', () => {
  it('passes callback and state as query params (not REST $params JSON)', () => {
    const callbackUrl = 'http://127.0.0.1:54253/s/432e00d7468e22379a7a0c0d6f4008bd'
    const state = 'b5c6eb35b63ddd1dc0294e2cb4a0df45'
    const url = buildCopySessionUrl({
      baseUrl: 'http://localhost:7080/',
      callbackUrl,
      state,
    })
    expect(url).toBe(
      `http://localhost:7080/rest/$singleton/CopySession/copySession?callback=${encodeURIComponent(callbackUrl)}&state=${encodeURIComponent(state)}`
    )
    expect(url).not.toContain('$params')
    expect(formatCopySessionParams(callbackUrl, state)).toBe(`'["${callbackUrl}","${state}"]'`)
  })

  it('appends callback and state with & when the edited path already has a query', () => {
    const url = buildCopySessionUrl({
      baseUrl: 'https://db.example:8443',
      path: '/rest/$catalog/copySession?debug=1',
      callbackUrl: 'dataexplorer://copy-session',
      state: 'st',
    })
    expect(url).toBe(
      `https://db.example:8443/rest/$catalog/copySession?debug=1&callback=${encodeURIComponent('dataexplorer://copy-session')}&state=st`
    )
  })

  it('uses the default singleton path when omitted', () => {
    const url = buildCopySessionUrl({
      baseUrl: 'http://127.0.0.1:7080',
      callbackUrl: 'http://127.0.0.1:9/s/n',
      state: 's',
    })
    expect(url).toContain(DEFAULT_COPY_SESSION_PATH)
  })

  it('exports a shared singleton class for download', () => {
    expect(COPY_SESSION_4D_SOURCE).toContain(
      'setHeader("Content-Type"; "text/html; charset=utf-8")'
    )
    expect(COPY_SESSION_4D_SOURCE).toContain('This._httpHeader("Cookie")')
    expect(COPY_SESSION_4D_SOURCE).toContain('This._httpHeader("X-URL")')
    expect(COPY_SESSION_4D_SOURCE).toContain('--accent:#2563eb')
    expect(COPY_SESSION_4D_SOURCE).toContain("role='dialog'")
    expect(COPY_SESSION_4D_SOURCE).toContain("class='card status'")
    expect(COPY_SESSION_4D_SOURCE).toContain('Close this tab')
    expect(COPY_SESSION_4D_SOURCE).toContain('Function _copySessionCookieRows')
  })

  it('detects usable server URLs', () => {
    expect(isUsableServerUrl('http://localhost:8044')).toBe(true)
    expect(originFromBaseUrl('http://localhost:8044/rest/')).toBe('http://localhost:8044')
    expect(isUsableServerUrl('')).toBe(false)
    expect(isUsableServerUrl('not a url')).toBe(false)
  })
})

describe('copy session payload', () => {
  it('parses a JSON callback body', () => {
    expect(
      parseCopySessionPayload({
        state: 'abc',
        cookies: { '4DSID_App': 'token', extra: 1 },
        sessionId: 'sid',
      })
    ).toEqual({
      state: 'abc',
      cookies: { '4DSID_App': 'token' },
      sessionId: 'sid',
    })
    expect(
      parseCopySessionPayload({
        state: 'abc',
        cookies: [{ name: '4DSID_App', value: 'token' }],
        sessionId: 'sid',
      })
    ).toEqual({
      state: 'abc',
      cookies: { '4DSID_App': 'token' },
      sessionId: 'sid',
    })
    expect(parseCopySessionPayload({ cookies: {} })).toBeNull()
    expect(parseCopySessionPayload({ state: 'abc', cookies: {} })).toEqual({
      state: 'abc',
      cookies: {},
      sessionId: undefined,
    })
  })

  it('round-trips cookies through base64url and deep links', () => {
    const cookies = { '4DSID_App': 'tok+/=', accessKey: 'k' }
    const encoded = encodeCookiesBase64Url(cookies)
    expect(decodeCookiesBase64Url(encoded)).toEqual(cookies)
    const payload = parseCopySessionDeepLink(
      `dataexplorer://copy-session?state=xyz&cookies=${encoded}&sessionId=sid`
    )
    expect(payload).toEqual({ state: 'xyz', cookies, sessionId: 'sid' })
  })

  it('masks session ids', () => {
    expect(maskSessionId('abcdef1234')).toBe('abc***234')
    expect(maskSessionId('short')).toBe('short')
  })

  it('merges cookie rows by name', () => {
    const merged = mergeCookieEntries([{ id: '1', key: '4DSID', value: 'old' }], {
      '4DSID': 'new',
      accessKey: 'k',
    })
    expect(merged).toEqual([
      { id: '1', key: '4DSID', value: 'new' },
      expect.objectContaining({ key: 'accessKey', value: 'k' }),
    ])
  })
})
