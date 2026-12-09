/**
 * 버튼 atom 의 브라우저 판. 변형별 상자 · 여백 · 라벨 클래스는 앱의 표(`Button/variants.ts`)를 그대로 읽는다
 */
import { Children } from 'react'

import type { ButtonProps } from '../../../src/components/atoms/Button/Button'
import {
  BUTTON_SIZE_CLASS,
  BUTTON_VARIANT_CLASS,
  BUTTON_VARIANT_SPINNER_CLASS,
  BUTTON_VARIANT_TEXT_CLASS,
  buttonTextSizeClass,
} from '../../../src/components/atoms/Button/variants'
import { Pressable, View } from '../../native'
import { Spinner } from './Spinner'
import { Text } from './Text'

/** 라벨 자리에 서므로 크기는 라벨 글자와 같은 16px 이다 */
const BUSY_SPINNER_SIZE = 16

function join(base: string, extra: string | undefined): string {
  return extra === undefined ? base : `${base} ${extra}`
}

export function Button({ variant, size = 'md', className, busy = false, children, ...rest }: ButtonProps): React.JSX.Element {
  // 라벨을 지우지 않고 가린다. 자리를 그대로 차지해야 버튼 폭이 안 준다
  const label = join(join(BUTTON_VARIANT_TEXT_CLASS[variant], buttonTextSizeClass(variant, size)), busy ? 'opacity-0' : undefined)
  return (
    <Pressable role="button" aria-busy={busy} className={join(join(BUTTON_VARIANT_CLASS[variant], BUTTON_SIZE_CLASS[size]), className)} {...rest}>
      {Children.map(children, (child) =>
        typeof child === 'string' || typeof child === 'number' ? <Text className={label}>{child}</Text> : child,
      )}
      {busy && (
        <View testID="button-busy" className="absolute inset-0 items-center justify-center">
          <Spinner size={BUSY_SPINNER_SIZE} className={BUTTON_VARIANT_SPINNER_CLASS[variant]} inButton />
        </View>
      )}
    </Pressable>
  )
}
