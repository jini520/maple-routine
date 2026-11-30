/**
 * 페이지 위에 떠서 그림자로 페이지와 갈리는 판. 하단바와 화면 머리의 원 버튼(`HeaderButton`)이 같은 판을 쓴다.
 *
 * 두 곳이 값을 따로 들면 한쪽만 고쳐져, 한 화면에 뜬 두 판의 색이나 그림자가 갈린다.
 */
import { withHexAlpha } from '../color'
import type { ShadowLayer } from '../shadow'
import type { ThemeDefinition } from '../../types/theme'

/** 판의 그림자. 페이지와 판을 가르는 유일한 장치라 선을 걷은 만큼 조금 진하다. */
export const FLOATING_PLATE_SHADOW: ShadowLayer = { opacity: 0.3, radius: 16, y: 6 }

export interface FloatingPlate {
  /**
   * 유리가 없는 곳(iOS 26 미만 · 안드로이드)의 판. 그 모드에서 가장 밝은 표면이다.
   *
   * 판을 어둡게 해서 페이지와 가르면 그 위 글자가 안 읽힌다. 가르는 일은 그림자가 한다.
   */
  readonly color: string
  /** iOS 26 이상의 유리에 얹는 아주 옅은 색. 진하게 넣으면 재질이 색에 가려 그냥 반투명 판이 된다. */
  readonly glassTint: string
}

export function resolveFloatingPlate(theme: ThemeDefinition): FloatingPlate {
  if (theme.mode === 'dark') return { color: theme.surface2, glassTint: withHexAlpha(theme.surface2, 0.28) }
  return { color: theme.surface, glassTint: withHexAlpha(theme.surface, 0.3) }
}
