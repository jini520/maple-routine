/**
 * 테마 배경 그림 template 의 브라우저 판. 앱이 RN 좌표로 옮겨 계산하는 `cover` 와 위치를 CSS 그대로 깔고, 그 위를 테마 바탕색으로 덮는다.
 * 그 계산은 그림의 크기를 받아야 하는데 카드는 그림을 불러오기 전에 그린다. 그리는 기기가 안드로이드라 `ScreenBackdrop` 은 늘 화면이
 * 배경 그림을 들고 다니는 쪽을 그린다
 */
import { withHexAlpha } from '@maple-routine/core/lib/color'

import type { ScreenBackdrop as AppScreenBackdrop } from '../../../src/components/templates/ThemeBackdrop/ScreenBackdrop'
import { getThemeBackgroundUrl } from '../../../src/lib/assets/theme-backgrounds'
import { View } from '../../native'
import { useThemeAppearance } from '../../theme'

/** 배경을 선언한 테마에서만 서는 배경 그림. 나머지 테마는 아무것도 그리지 않는다 */
export function ThemeBackdrop(): React.JSX.Element | null {
  const { definition } = useThemeAppearance()
  const background = definition.background
  if (background === undefined) return null

  // 묶음은 앱에 든 그림을 data URI 글로 넣는다. Metro 의 에셋 번호와 받은 그림은 브라우저 판에 오지 않는다
  const source = getThemeBackgroundUrl(background.image)
  if (typeof source !== 'string') return null

  return (
    <View testID="theme-backdrop" pointerEvents="none" className="absolute inset-0 overflow-hidden" style={{ backgroundColor: definition.bg }}>
      <View
        testID="theme-backdrop-image"
        className="absolute inset-0"
        style={{ backgroundImage: `url("${source}")`, backgroundSize: 'cover', backgroundPosition: background.position, backgroundRepeat: 'no-repeat' }}
      />
      <View testID="theme-backdrop-dim" className="absolute inset-0" style={{ backgroundColor: withHexAlpha(definition.bg, background.dim) }} />
    </View>
  )
}

/** 화면이 들고 다니는 배경 그림. 첫 자식이라 화면 내용 뒤에 깔린다 */
export function ScreenBackdrop({ children }: Parameters<typeof AppScreenBackdrop>[0]): React.JSX.Element {
  return (
    <View className="flex-1">
      <ThemeBackdrop />
      {children}
    </View>
  )
}
