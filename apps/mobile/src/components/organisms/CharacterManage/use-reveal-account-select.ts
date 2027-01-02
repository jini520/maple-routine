import { useCallback, useRef } from 'react'
import type { ScrollView, View } from 'react-native'
import { runOnJS, useAnimatedReaction, type AnimatedRef, type SharedValue } from 'react-native-reanimated'

import { useTopSafeAreaPx } from '../../../lib/safe-area'
import { useScreenLayout } from '../../../lib/screen-layout'

/** 드롭다운 줄과 고정된 저장 바의 높이. 구분자 칸이 이보다 화면 아래에 가까우면 드롭다운이 가려진다. */
const HIDDEN_BELOW_PX = 200
/** 굴린 뒤 화면 위 끝과 아래 카드 사이의 여백. */
const TOP_GAP_PX = 16

/**
 * 메이플 ID 드롭다운이 화면 아래에 가려져 있으면 한 번 굴려 보이는 훅. 새 계정을 등록하고 온 화면이 쓴다.
 *
 * @param input.enabled 드롭다운이 선 뒤부터 사용자가 목록을 고치기 전까지 참
 * @returns 본문 상자에 다는 ref
 */
export function useRevealAccountSelect(input: {
  enabled: boolean
  scrollableRef: AnimatedRef<ScrollView>
  headerHeight: SharedValue<number>
  separatorTop: SharedValue<number | null>
}): React.RefObject<View | null> {
  const { enabled, scrollableRef, headerHeight, separatorTop } = input
  const bodyRef = useRef<View>(null)
  const revealed = useRef(false)
  const windowHeightPx = useScreenLayout((layout) => layout.windowHeightPx)
  const topSafeAreaPx = useTopSafeAreaPx()

  const reveal = useCallback(
    (offset: number) => {
      bodyRef.current?.measureInWindow((_x, bodyY) => {
        const top = bodyY + offset
        if (revealed.current || top < windowHeightPx - HIDDEN_BELOW_PX) return
        revealed.current = true
        scrollableRef.current?.scrollTo({ y: top - topSafeAreaPx - TOP_GAP_PX, animated: true })
      })
    },
    [windowHeightPx, scrollableRef, topSafeAreaPx],
  )

  useAnimatedReaction(
    () => (enabled && separatorTop.value !== null ? headerHeight.value + separatorTop.value : null),
    (offset, previous) => {
      if (offset !== null && offset !== previous) runOnJS(reveal)(offset)
    },
    [enabled, reveal],
  )

  return bodyRef
}
