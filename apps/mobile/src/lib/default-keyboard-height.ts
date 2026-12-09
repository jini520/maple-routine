import { Platform } from 'react-native'

/**
 * 저장값이 없는 첫 실행에 쓰는 키보드 높이. 둘 다 실측이다.
 *
 * 안드로이드는 숫자판과 글자판이 **같은 372dp** 다(Z Flip3 에서 IME 인셋을 읽어 확인). iOS 는
 * 숫자 308pt · 한글 글자판 335pt 로 갈리는데, **높은 쪽**을 둔다. 모르면 판 쪽으로 기우는
 * 규칙이 여기에도 걸린다.
 */
export const DEFAULT_KEYBOARD_PX = { android: 372, ios: 335 } as const

/** 이 플랫폼의 첫 실행 기본값. */
export function defaultKeyboardPx(): number {
  return Platform.OS === 'ios' ? DEFAULT_KEYBOARD_PX.ios : DEFAULT_KEYBOARD_PX.android
}
