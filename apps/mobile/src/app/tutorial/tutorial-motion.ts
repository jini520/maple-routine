/**
 * 튜토리얼의 움직임. Reanimated 의 CSS 애니메이션이고 `AnimatedView` 에 얹는다. 움직임 줄이기는 그리는 쪽이 빼서 지킨다.
 */
import { cubicBezier, type CSSTransitionProperties } from 'react-native-reanimated'

const PULSE_MS = '1700ms'
const EASE = cubicBezier(0.4, 0, 0.2, 1)

/** 다음 단계의 위치로 미끄러지는 상자 */
export const GLIDE: CSSTransitionProperties = {
  transitionProperty: ['left', 'top', 'width', 'height'],
  transitionDuration: '500ms',
  transitionTimingFunction: EASE,
}

/** 다음 위치에서 새로 밝아지는 빛. `opacity` 가 없으면 애니메이션이 붙기 전 한 프레임이 번쩍인다 */
export const APPEAR = {
  opacity: 0,
  animationName: { from: { opacity: 0 }, to: { opacity: 1 } },
  animationDuration: '320ms',
  animationTimingFunction: 'ease-out',
  animationFillMode: 'both',
} as const

/** 밝힌 곳 둘레의 빛 */
export const GLOW = {
  animationName: { '0%': { opacity: 0.45 }, '50%': { opacity: 1 }, '100%': { opacity: 0.45 } },
  animationDuration: PULSE_MS,
  animationTimingFunction: 'ease-in-out',
  animationIterationCount: 'infinite',
} as const

/** 톡톡 누르는 손가락 */
export const FINGER_PRESS = {
  animationName: {
    '0%': { transform: [{ translateX: 9 }, { translateY: 11 }, { scale: 1 }] },
    '38%': { transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] },
    '50%': { transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 0.86 }] },
    '62%': { transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] },
    '100%': { transform: [{ translateX: 9 }, { translateY: 11 }, { scale: 1 }] },
  },
  animationDuration: PULSE_MS,
  animationTimingFunction: EASE,
  animationIterationCount: 'infinite',
} as const

/** 누를 때마다 손가락 끝에서 번지는 물결 */
export const RIPPLE = {
  animationName: {
    '0%': { opacity: 0, transform: [{ scale: 0.35 }] },
    '46%': { opacity: 0, transform: [{ scale: 0.35 }] },
    '50%': { opacity: 0.55, transform: [{ scale: 0.45 }] },
    '100%': { opacity: 0, transform: [{ scale: 1.7 }] },
  },
  animationDuration: PULSE_MS,
  animationTimingFunction: 'ease-out',
  animationIterationCount: 'infinite',
} as const

/** 말하는 캐릭터의 위아래 움직임 */
export const BOB = {
  animationName: {
    '0%': { transform: [{ translateY: 0 }] },
    '50%': { transform: [{ translateY: -4 }] },
    '100%': { transform: [{ translateY: 0 }] },
  },
  animationDuration: '1900ms',
  animationTimingFunction: 'ease-in-out',
  animationIterationCount: 'infinite',
} as const
