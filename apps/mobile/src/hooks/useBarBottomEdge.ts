import { Platform } from 'react-native'

import type { BarBottomEdge } from '../lib/bottom-bar-metrics'
import { useBottomSafeAreaPx } from '../lib/safe-area'
import { useButtonNavigation } from './useButtonNavigation'

/**
 * 하단바 아래 끝의 자리를 정하는 기기 값을 모으는 훅. 바와 바 위에 서는 것(콘텐츠 끝 여백 · 페이드 · 토스트 · ＋ · 팝오버)이
 * 같은 값을 봐야 콘텐츠가 바 뒤로 들어가거나 토스트가 바에 겹치지 않는다.
 */
export function useBarBottomEdge(): BarBottomEdge {
  return { platform: Platform.OS, bottomSafeAreaPx: useBottomSafeAreaPx(), buttonNavigation: useButtonNavigation() }
}
