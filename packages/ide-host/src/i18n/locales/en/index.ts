import { app } from './app'
import { explorer } from './explorer'
import { extensions } from './extensions'
import { settings } from './settings'
import { updater } from './updater'
import { welcome } from './welcome'
import { workbench } from './workbench'

export const en: Record<string, string> = {
  ...app,
  ...workbench,
  ...updater,
  ...welcome,
  ...settings,
  ...extensions,
  ...explorer,
}
