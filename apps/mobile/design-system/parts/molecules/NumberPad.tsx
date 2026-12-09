/**
 * 값 칸 아래에 뜨는 6열 두 줄 숫자 판 molecule 의 브라우저 판. 다크에서 한 단 올린 바탕은 앱의 `buildPopoverScopeVariables` 를 고른 테마로
 * 불러 CSS 변수로 준다. 판 치수와 그림자는 앱의 `lib/number-pad-metrics` 를 읽는다
 */
import type { CSSProperties } from 'react'

import { boxShadowOf } from '@maple-routine/core/lib/shadow'

import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import type { NumberPadProps } from '../../../src/components/molecules/NumberPad/NumberPad'
import {
  NUMBER_PAD_GAP_PX,
  NUMBER_PAD_HEIGHT_PX,
  NUMBER_PAD_PADDING_PX,
  NUMBER_PAD_SHADOW,
} from '../../../src/lib/number-pad-metrics'
import { buildPopoverScopeVariables } from '../../../src/theme/theme-vars'
import { Pressable, View } from '../../native'
import { useThemeAppearance } from '../../theme'
import { DeleteIcon } from '../atoms/Icon'
import { Text } from '../atoms/Text'

const UPPER = ['1', '2', '3', '4', '5'] as const
const LOWER = ['6', '7', '8', '9', '0'] as const

/** 마지막 열의 폭 배수. `⌫` 와 `확인` 은 숫자 한 자보다 길다 */
const LAST_COLUMN = 1.35

const ROW: CSSProperties = { flexGrow: 1, flexBasis: 0, gap: NUMBER_PAD_GAP_PX }
const KEY = 'items-center justify-center rounded-[10px]'

function DigitKey(props: { digit: string; onPress: (digit: string) => void }): React.JSX.Element {
  return (
    <Pressable
      role="button"
      aria-label={props.digit}
      onPress={() => props.onPress(props.digit)}
      style={{ flexGrow: 1, flexBasis: 0 }}
      className={`${KEY} bg-surface active:bg-surface-2`}
    >
      <Text className="text-lg font-semibold text-text" style={TABULAR_NUMS}>
        {props.digit}
      </Text>
    </Pressable>
  )
}

export function NumberPad(props: NumberPadProps): React.JSX.Element {
  const { definition } = useThemeAppearance()
  return (
    <View
      testID="number-pad"
      style={{
        ...buildPopoverScopeVariables(definition),
        height: NUMBER_PAD_HEIGHT_PX,
        padding: NUMBER_PAD_PADDING_PX,
        gap: NUMBER_PAD_GAP_PX,
        boxShadow: boxShadowOf(definition.shadowColor, NUMBER_PAD_SHADOW),
      }}
      className="rounded-xl bg-bg"
    >
      <View testID="number-pad-row-1" style={ROW} className="flex-row">
        {UPPER.map((digit) => (
          <DigitKey key={digit} digit={digit} onPress={props.onDigit} />
        ))}
        {props.onDecimal !== undefined && (
          <Pressable
            testID="number-pad-decimal"
            role="button"
            aria-label="소수점"
            onPress={() => {
              if (props.decimalDisabled !== true) props.onDecimal?.()
            }}
            style={{ flexGrow: 1, flexBasis: 0 }}
            className={`${KEY} bg-surface active:bg-surface-2${props.decimalDisabled === true ? ' opacity-40' : ''}`}
          >
            <Text className="text-lg font-semibold text-text">.</Text>
          </Pressable>
        )}
        <Pressable
          testID="number-pad-backspace"
          role="button"
          aria-label="한 자리 지우기"
          onPress={props.onBackspace}
          style={{ flexGrow: LAST_COLUMN, flexBasis: 0 }}
          className={`${KEY} bg-surface-2 active:bg-track`}
        >
          <DeleteIcon className="h-5 w-5 text-text" aria-hidden />
        </Pressable>
      </View>

      <View testID="number-pad-row-2" style={ROW} className="flex-row">
        {LOWER.map((digit) => (
          <DigitKey key={digit} digit={digit} onPress={props.onDigit} />
        ))}
        <Pressable
          testID="number-pad-confirm"
          role="button"
          aria-label={props.confirmLabel ?? '확인'}
          onPress={props.onConfirm}
          style={{ flexGrow: props.onDecimal === undefined ? LAST_COLUMN : LAST_COLUMN + 1, flexBasis: 0 }}
          className={`${KEY} bg-primary`}
        >
          <Text numberOfLines={1} className="text-xs font-semibold text-on-primary">
            {props.confirmLabel ?? '확인'}
          </Text>
        </Pressable>
      </View>
    </View>
  )
}
