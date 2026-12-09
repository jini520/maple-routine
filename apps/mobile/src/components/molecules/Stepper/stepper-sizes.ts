/** 스테퍼의 크기 표와 버튼 그림자. 앱 부품과 디자인 시스템의 브라우저 판이 함께 읽는 값 */
import type { ShadowLayer } from '@maple-routine/core/lib/shadow'

/** 크기 둘. 모양은 같고 치수만 다르다. */
export const STEPPER_SIZES = {
  sm: { button: 'h-6 w-6', icon: 'h-2.5 w-2.5', value: 'w-6 text-xs font-semibold' },
  md: { button: 'h-8 w-8', icon: 'h-3 w-3', value: 'w-8 text-sm font-semibold' },
} as const

/** 버튼이 트랙에서 떠 보이게 하는 옅은 그림자. 테두리를 쓰지 않으므로 이것이 버튼의 경계다. */
export const STEPPER_BUTTON_SHADOW: ShadowLayer = { opacity: 0.3, radius: 1, y: 1 }
