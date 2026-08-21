import type { InfoResponse } from '@4d/rest'
import { getBaseUrl, getLoggingFetch } from '~/lib/platform'
import { client } from './client'
import { formatThrownError } from './errors'

/**
 * Login with access key via /api/login (multipart form with accessKey).
 * On success the server typically sets a session cookie used by subsequent REST requests.
 */
export async function loginWithAccessKey(accessKey: string): Promise<void> {
  const formData = new FormData()
  formData.append('accessKey', accessKey)
  const loginUrl = `${getBaseUrl()}/api/login`
  const platformFetch = getLoggingFetch()
  let response: Response
  try {
    response = await platformFetch(loginUrl, {
      method: 'POST',
      body: formData,
      credentials: 'same-origin',
    })
  } catch (error) {
    throw new Error(formatThrownError(error, `Could not reach ${getBaseUrl()}`), {
      cause: error instanceof Error ? error : undefined,
    })
  }

  let data: {
    success?: boolean
    isLogged?: boolean
    errors?: string[]
    message?: string
  }
  try {
    data = (await response.json()) as typeof data
  } catch (error) {
    throw new Error(
      formatThrownError(
        error,
        `Login failed: ${response.status} ${response.statusText || 'invalid response'}`.trim()
      ),
      { cause: error instanceof Error ? error : undefined }
    )
  }

  if (!response.ok) {
    const message = data.errors?.[0] ?? data.message ?? `Login failed: ${response.status}`
    throw new Error(message)
  }
  if (data.isLogged === false || (Array.isArray(data.errors) && data.errors.length > 0)) {
    throw new Error(data.errors?.[0] ?? 'Invalid access key')
  }
}

/**
 * Get server info from /rest/$info (cache, entity sets, sessions, privileges)
 */
export async function getServerInfo(): Promise<InfoResponse> {
  return client.info.getInfo()
}
