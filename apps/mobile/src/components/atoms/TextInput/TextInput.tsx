/**
 * 입력 칸 atom. RN 의 `TextInput` 을 그대로 그리고 네 가지를 대신 채운다.
 *
 * `react-native` 의 `TextInput` 직접 import 는 ESLint 와 `src/__tests__/font-scaling-policy.test.ts`
 * 가 막는다. **이 파일이 그 규칙의 예외 둘 중 하나다**(다른 하나는 `atoms/Text/Text.tsx`).
 */
import { cssInterop } from 'nativewind'
import { useImperativeHandle, useRef, type Ref } from 'react'
import {
  Platform,
  TextInput as RNTextInput,
  StyleSheet,
  type TextInputProps as RNTextInputProps,
} from 'react-native'

import { fitToBytes } from '@maple-routine/core/lib/text-bytes'
import { useThemeAppearance } from '../../../theme/context'
import { useTextScale } from '../../../theme/text-scale'
import { BASE_TEXT_STYLE } from '../Text/app-font'
import { scaleTextStyle } from '../Text/font-scaling'
import { setNativeText } from './set-native-text'

/** `ref` 로 받는 칸. 호출부가 `react-native` 의 `TextInput` 을 가져오지 않고 `focus()` 를 부르게 하는 이름 */
export type TextInputHandle = RNTextInput

/** RN 의 `TextInputProps` 에서 시스템 배수 프롭 둘을 뺀 것. 배수는 앱 설정이 정한다. */
export type TextInputProps = Omit<RNTextInputProps, 'allowFontScaling' | 'maxFontSizeMultiplier'> & {
  /** 넘는 입력을 칸에서 되돌리는 바이트 상한. 세는 법은 `textBytes` 다 */
  maxBytes?: number
  /** 칸 상자를 누르면 `focus()` 를 부르는 자리. 바이트 상한이 쓰는 안쪽 참조와 같은 칸을 가리킨다 */
  ref?: Ref<TextInputHandle>
}

/**
 * iOS 한 줄 칸에서 지우는 줄 높이. 남으면 글자에 단어 단위 줄바꿈 문단 스타일이 붙고, iOS 26 은 초점 없는
 * 한 줄 칸의 긴 값을 그 줄바꿈대로 두 줄로 그려 칸 밖으로 넘친다. 한 줄 칸에는 띄울 줄 사이가 없다.
 */
const NO_LINE_HEIGHT = { lineHeight: undefined }

/** 조합이 안 도는 키보드. 숫자만 나오므로 IME 가 조합 구간을 쥘 일이 없다. */
const NUMERIC_KEYBOARDS = new Set<RNTextInputProps['keyboardType']>([
  'number-pad',
  'numeric',
  'decimal-pad',
  'phone-pad',
])

/**
 * 입력 칸 하나. `value`·`onChangeText` 를 평소처럼 준다. 호출부가 아래 넷을 안 고른다.
 *
 *  ① 시스템 글자 배수 대신 설정의 글자 크기 배수를 곱한다
 *  ② 조합이 도는 칸은 `value` 대신 `defaultValue` 로 심는다
 *  ③ 자리표시자 색과 상자를 못박아 두 플랫폼을 맞춘다
 *  ④ iOS 한 줄 칸에는 줄 높이를 안 넘긴다.
 *
 * 치수를 주고 싶으면 `className` 이나 `style` 로 주면 되고, 그쪽이 여기 기본값을 이긴다.
 *
 * @example
 * // 숫자 칸. `keyboardType` 이 숫자면 `value` 로 통제하므로 서식이 산다
 * <TextInput
 *   aria-label="판매가"
 *   value={meso === 0 ? '' : meso.toLocaleString()}
 *   onChangeText={(text) => setMeso(parseMesoInput(text))}
 *   keyboardType="number-pad"
 *   className="px-3 py-2"
 * />
 *
 * // 글자 칸. 같은 프롭을 주지만 안에서 `defaultValue` 로 심어 한글 조합이 산다.
 * // 그래서 **밖에서 값을 갈아 끼워도 안 바뀐다.** 다시 심어야 하면 `key` 를 준다
 * <TextInput aria-label="아이템" value={name} onChangeText={setName} placeholder="아이템 명" />
 */
export function TextInput({
  value,
  keyboardType,
  maxBytes,
  ref,
  ...rest
}: TextInputProps): React.JSX.Element {
  const scale = useTextScale()
  const { definition } = useThemeAppearance()
  const input = useRef<RNTextInput>(null)
  useImperativeHandle(ref, () => input.current as RNTextInput, [])
  /** 마지막으로 받은 글자. 넘는 입력은 이 글자에 견줘 뗀다. */
  const accepted = useRef(value ?? '')
  const eventCount = useRef(0)

  /**
   * 숫자 키패드 칸은 되쓰기가 필요하다(`1234` 를 `1,234` 로 갈아 끼운다). 글자 칸은 되쓰면 한글
   * 조합이 깨진다. 그래서 갈림은 키보드 종류다.
   */
  const numeric = keyboardType !== undefined && NUMERIC_KEYBOARDS.has(keyboardType)

  /**
   * 조합을 지키려고 칸의 글자를 되쓰지 않으므로, 넘는 입력은 그 입력의 차례를 붙인 명령으로만 되돌린다. 글자 수 상한도
   * 같은 수로 달아 1바이트 글자는 칸이 먼저 막는다. 영문이 들어갔다 지워지는 깜빡임이 없다.
   */
  const byteLimit: Partial<RNTextInputProps> =
    maxBytes === undefined
      ? {}
      : {
          maxLength: rest.maxLength ?? maxBytes,
          onChange: (event) => {
            eventCount.current = event.nativeEvent.eventCount
            rest.onChange?.(event)
          },
          onChangeText: (text) => {
            const fitted = fitToBytes(accepted.current, text, maxBytes)
            if (fitted.text !== text && input.current !== null) {
              setNativeText(input.current, eventCount.current, fitted.text, fitted.caret)
            }
            accepted.current = fitted.text
            rest.onChangeText?.(fitted.text)
          },
        }

  return (
    <RNTextInput
      /** `{...rest}` 보다 앞이라 호출부가 직접 주면 그쪽이 이긴다. */
      placeholderTextColor={definition.textDisabled}
      {...rest}
      {...byteLimit}
      ref={input}
      keyboardType={keyboardType}
      {...(numeric ? { value } : { defaultValue: value })}
      /** 플랫폼 기본 상자를 지우는 값. 배열 앞이라 호출부의 치수가 이긴다. */
      style={scaleTextStyle(
        StyleSheet.flatten([
          { ...BASE_TEXT_STYLE, padding: 0, includeFontPadding: false, textAlignVertical: 'center' },
          rest.style,
          Platform.OS === 'ios' && rest.multiline !== true ? NO_LINE_HEIGHT : null,
        ]),
        scale,
      )}
      /** 스프레드 뒤라 호출부가 시스템 배수를 되살리지 못한다. */
      allowFontScaling={false}
    />
  )
}

/** `className` 을 `style` 로 풀어 받는 등록. 안 하면 클래스로 준 크기를 몰라 배수를 못 곱한다. */
cssInterop(TextInput, { className: 'style' })
