import { app } from './app'
import { explorer } from './explorer'
import { extensions } from './extensions'
import { settings } from './settings'
import { welcome } from './welcome'
import { workbench } from './workbench'

export const en: Record<string, string> = {
  ...app,
  ...workbench,
  ...welcome,
  ...settings,
  ...extensions,
  ...explorer,
}
