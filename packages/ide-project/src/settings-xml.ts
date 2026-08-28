export interface SettingsDocument {
  rawXml: string
  restEnabled: boolean
  corsEnabled: boolean
  publishAtStartup: boolean
}

export function parseSettingsXml(xml: string): SettingsDocument {
  const parser = new DOMParser()
  const doc = parser.parseFromString(xml, 'application/xml')
  const restLaunch = doc.querySelector('rest[launch_at_startup]')
  const cors = doc.querySelector('cors[enabled]')
  const standalone = doc.querySelector('configuration[allow_ssl]')

  return {
    rawXml: xml,
    restEnabled: restLaunch?.getAttribute('launch_at_startup') === 'true',
    corsEnabled: cors?.getAttribute('enabled') === 'true',
    publishAtStartup: standalone?.getAttribute('publish_at_startup') === 'true',
  }
}

export function serializeSettingsXml(settings: SettingsDocument): string {
  const parser = new DOMParser()
  const doc = parser.parseFromString(settings.rawXml, 'application/xml')
  const restLaunch = doc.querySelector('rest[launch_at_startup]')
  const cors = doc.querySelector('cors[enabled]')
  const standalone = doc.querySelector(
    'configuration[allow_ssl], configuration[publish_at_startup]'
  )

  if (restLaunch) {
    restLaunch.setAttribute('launch_at_startup', settings.restEnabled ? 'true' : 'false')
  }
  if (cors) {
    cors.setAttribute('enabled', settings.corsEnabled ? 'true' : 'false')
  }
  if (standalone) {
    standalone.setAttribute('publish_at_startup', settings.publishAtStartup ? 'true' : 'false')
  }

  return new XMLSerializer().serializeToString(doc)
}
