import { describe, expect, test } from 'bun:test'
import { platformFromUpdaterAsset } from '../../scripts/publish-ide-updater-json'

describe('platformFromUpdaterAsset', () => {
  test('maps macOS updater packages', () => {
    expect(platformFromUpdaterAsset('4D Code_1.5.4-abc_aarch64.app.tar.gz')).toBe('darwin-aarch64')
    expect(platformFromUpdaterAsset('4D Code_1.5.4-abc_x64.app.tar.gz')).toBe('darwin-x86_64')
  })

  test('maps linux and windows updater packages', () => {
    expect(platformFromUpdaterAsset('4D Code_1.5.4-abc_amd64.AppImage')).toBe('linux-x86_64')
    expect(platformFromUpdaterAsset('4D Code_1.5.4-abc_x64-setup.nsis.zip')).toBe('windows-x86_64')
    expect(platformFromUpdaterAsset('4D.Code_1.5.7-abc_x64-setup.exe')).toBe('windows-x86_64')
  })

  test('ignores non-IDE and non-updater assets', () => {
    expect(platformFromUpdaterAsset('Data Explorer_1.5.4-abc_aarch64.app.tar.gz')).toBeNull()
    expect(platformFromUpdaterAsset('4D-Code_1.5.4-abc_web.zip')).toBeNull()
    expect(platformFromUpdaterAsset('4D Code_1.5.4-abc_aarch64.app.tar.gz.sig')).toBeNull()
  })
})
