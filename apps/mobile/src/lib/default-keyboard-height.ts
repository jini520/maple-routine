import { Platform } from 'react-native'

/**
 * 저장값이 없는 첫 실행에 쓰는 키보드 높이.
 *
 * 안드로이드는 숫자판과 글자판의 높이가 같다. iOS 는 숫자판(308pt)보다 한글 글자판이 높아서 **높은 쪽**을 둔다.
 * 키보드를 높게 잡아야 모를 때 판 쪽으로 기울어 값 칸이 키보드에 가리지 않는다.
 */
export const DEFAULT_KEYBOARD_PX = { android: 372, ios: 335 } as const

/** 이 플랫폼의 첫 실행 기본값. */
export function defaultKeyboardPx(): number {
  return Platform.OS === 'ios' ? DEFAULT_KEYBOARD_PX.ios : DEFAULT_KEYBOARD_PX.android
}
