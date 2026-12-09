/**
 * 앱 아이콘 전부를 이름과 함께 나눈 목록. 아이콘 카드가 lucide 아이콘과 직접 그린 아이콘으로 나눠 늘어놓는다
 */
import type { ComponentType } from 'react'

import * as appIcons from '../src/components/atoms/Icon'
import type { IconProps } from '../src/components/atoms/Icon/icon-base'
import * as lucideIcons from '../src/components/atoms/Icon/lucide'

export interface AppIcon {
  readonly name: string
  readonly Icon: ComponentType<IconProps>
}

const all = appIcons as unknown as Readonly<Record<string, ComponentType<IconProps>>>

function listOf(names: readonly string[]): readonly AppIcon[] {
  return [...names].sort().map((name) => ({ name, Icon: all[name] }))
}

/** `lucide.ts` 가 등록한 lucide 아이콘 */
export const LUCIDE_ICONS = listOf(Object.keys(lucideIcons))

/** lucide 에 없어 직접 그린 아이콘 */
export const DRAWN_ICONS = listOf(Object.keys(all).filter((name) => !(name in lucideIcons)))
