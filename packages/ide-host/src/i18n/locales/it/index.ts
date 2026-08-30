import { en } from '../en'
import { app } from './app'
import { explorer } from './explorer'
import { extensions } from './extensions'
import { settings } from './settings'
import { welcome } from './welcome'
import { workbench } from './workbench'

export const it: Record<string, string> = {
  ...en,
  ...app,
  ...workbench,
  ...welcome,
  ...settings,
  ...extensions,
  ...explorer,
}
