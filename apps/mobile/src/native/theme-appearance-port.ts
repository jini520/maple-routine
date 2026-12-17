/**
 * 고른 테마의 플랫폼 표면 반영 포트. 직업 테마는 앱만 쓰는 것이라 core 의 `native/ports.ts` 가 아니라 앱에 있다.
 *
 * 상태바 · 내비바 명암은 이 포트가 아니라 호출부(`features/theme/store.ts`)가 맡는다. 그건 이미 자기 포트가 있다.
 */
import { createPortSlot } from '@maple-routine/core/native/ports'

import type { ThemeDefinition, ThemeName } from '../types/theme'

export interface ThemeAppearancePort {
  apply(theme: ThemeName, definition: ThemeDefinition): void
}

const themeAppearanceSlot = createPortSlot<ThemeAppearancePort>('ThemeAppearancePort')

export const setThemeAppearancePort = themeAppearanceSlot.set
export const getThemeAppearancePort = themeAppearanceSlot.get

/** 테스트 전용. 주입한 포트를 비운다. */
export const __resetThemeAppearancePortForTest = themeAppearanceSlot.clear
