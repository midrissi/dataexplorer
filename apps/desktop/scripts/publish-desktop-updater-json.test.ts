import { describe, expect, test } from 'bun:test'
import { platformFromDesktopUpdaterAsset } from './publish-desktop-updater-json'

describe('platformFromDesktopUpdaterAsset', () => {
  test('maps macOS updater packages', () => {
    expect(platformFromDesktopUpdaterAsset('Data Explorer_1.5.5-abc_aarch64.app.tar.gz')).toBe(
      'darwin-aarch64'
    )
    expect(platformFromDesktopUpdaterAsset('Data Explorer_1.5.5-abc_x64.app.tar.gz')).toBe(
      'darwin-x86_64'
    )
  })

  test('maps linux AppImage and windows nsis / setup.exe', () => {
    expect(platformFromDesktopUpdaterAsset('Data Explorer_1.5.5-abc_amd64.AppImage')).toBe(
      'linux-x86_64'
    )
    expect(platformFromDesktopUpdaterAsset('Data Explorer_1.5.5-abc_x64-setup.nsis.zip')).toBe(
      'windows-x86_64'
    )
    expect(platformFromDesktopUpdaterAsset('Data.Explorer_1.5.7-abc_x64-setup.exe')).toBe(
      'windows-x86_64'
    )
  })

  test('ignores non-DE, installers without updater format, and sigs', () => {
    expect(platformFromDesktopUpdaterAsset('4D Code_1.5.5-abc_aarch64.app.tar.gz')).toBeNull()
    expect(platformFromDesktopUpdaterAsset('Data Explorer_1.5.5-abc_amd64.deb')).toBeNull()
    expect(platformFromDesktopUpdaterAsset('Data-Explorer_1.5.5-abc_web.zip')).toBeNull()
    expect(
      platformFromDesktopUpdaterAsset('Data Explorer_1.5.5-abc_aarch64.app.tar.gz.sig')
    ).toBeNull()
  })
})
