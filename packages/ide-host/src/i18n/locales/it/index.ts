import { en } from '../en'
import { app } from './app'
import { explorer } from './explorer'
import { extensions } from './extensions'
import { settings } from './settings'
import { updater } from './updater'
import { welcome } from './welcome'
import { workbench } from './workbench'

export const it: Record<string, string> = {
  ...en,
  ...app,
  ...workbench,
  ...updater,
  ...welcome,
  ...settings,
  ...extensions,
  ...explorer,
}
