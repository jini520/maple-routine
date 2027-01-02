/**
 * 화면이 쓰는 안전영역. 위아래 둘 다 안드로이드에만 하한을 다는 계산.
 *
 * 인셋을 그대로 쓰면 플랫폼 차이가 화면에 직접 나온다(위 iOS 59 대 안드로이드 31.3, 아래 34 대 15).
 * 위는 상단 페이드 구간이 이 값과 같은 선이라 헤더 패딩에만 더하면 선이 갈라지고, 아래는 바 높이 ·
 * 콘텐츠 몫 · 페이드 · 토스트가 서로 물려 있어 한 자리만 인셋으로 남으면 카드가 캡슐 뒤로 들어간다.
 *
 * **`useSafeAreaInsets` 를 덮어쓰지 않는다.** 오버레이의 인셋은 리듬이 아니라 `상태바·내비바를 안
 * 가린다` 를 뜻해서 하한을 깔면 내용만 좁아진다. 어느 쪽을 쓸지는
 * `src/__tests__/{top,bottom}-safe-area-policy.test.ts` 가 지킨다.
 */
import { Platform } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useScreenLayout } from './screen-layout'
import { resolveBottomSafeAreaPx, resolveTopSafeAreaPx } from './resolve-safe-area'

export {
  ANDROID_BOTTOM_SAFE_AREA_MIN_PX,
  ANDROID_TOP_SAFE_AREA_MIN_PX,
  resolveBottomSafeAreaPx,
  resolveTopSafeAreaPx,
} from './resolve-safe-area'

/**
 * 위 값을 화면에서 바로 쓰는 훅. 쓰는 자리가 여덟이라 세 줄을 여덟 벌 두지 않는다.
 *
 *  이 *"여백을 되살릴 땐 여덟 자리가 아니라 한 자리부터"* 라 한 그 여덟이다.
 */
export function useTopSafeAreaPx(): number {
  const insets = useSafeAreaInsets()
  const edgeGapPx = useScreenLayout((layout) => layout.edgeGapPx)

  return resolveTopSafeAreaPx({ insetTopPx: insets.top, platform: Platform.OS, edgeGapPx })
}

/** `useTopSafeAreaPx()` 의 하단 판. */
export function useBottomSafeAreaPx(): number {
  const insets = useSafeAreaInsets()

  return resolveBottomSafeAreaPx({ insetBottomPx: insets.bottom, platform: Platform.OS })
}
