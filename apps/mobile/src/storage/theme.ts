import { preferences } from '@maple-routine/core/storage/ports'
import { isThemeName } from '../lib/theme/theme-registry'
import type { ThemeName } from '../types/theme'
import { STORAGE_KEYS } from '@maple-routine/core/storage/keys'

export async function getTheme(): Promise<ThemeName | null> {
  const value = await preferences.get(STORAGE_KEYS.theme)
  if (value === null || !isThemeName(value)) {
    return null
  }
  return value
}

export async function setTheme(theme: ThemeName): Promise<void> {
  await preferences.set(STORAGE_KEYS.theme, theme)
}
