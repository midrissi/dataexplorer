import { en } from '../en'
import { app } from './app'
import { extensions } from './extensions'
import { settings } from './settings'
import { welcome } from './welcome'
import { workbench } from './workbench'

export const de: Record<string, string> = {
  ...en,
  ...app,
  ...workbench,
  ...welcome,
  ...settings,
  ...extensions,
}
