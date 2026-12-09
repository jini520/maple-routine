/**
 * 수수료 줄 organism 의 브라우저 판. `자동` 체크박스를 켜면 값 자리에 등급 명패와 요율, 끄면 세그먼트가 선다. 값 줄 높이는 앱과 같게 못박는다
 */
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import type { FeeRow as AppFeeRow } from '../../../src/components/organisms/FeeRow/FeeRow'
import { Pressable, View } from '../../native'
import { CheckBox } from '../atoms/CheckBox'
import { Text } from '../atoms/Text'
import { MvpPlate } from '../molecules/MvpPlate'
import { Segment } from '../molecules/Segment'

export function FeeRow<T extends string>(props: Parameters<typeof AppFeeRow<T>>[0]): React.JSX.Element {
  const compact = props.variant === 'compact'
  const stacked = props.variant === 'stacked'
  const disabled = props.disabled === true

  const value = (
    <View
      testID={props.testID === undefined ? undefined : `${props.testID}-value`}
      // 흐림은 줄 전체가 한 번만 진다. 여기서는 누름만 막는다
      pointerEvents={disabled ? 'none' : 'auto'}
      className={`flex-row items-center justify-end gap-1.5 ${stacked ? 'h-[23px]' : 'h-[26px] flex-1'}`}
    >
      {props.auto ? (
        props.autoFee !== null ? (
          <>
            <MvpPlate grade={props.autoFee.grade} height={18} />
            <Text className="text-sm font-semibold text-text" style={TABULAR_NUMS}>
              {props.autoFee.percent}%
            </Text>
          </>
        ) : (
          props.autoPlaceholder !== undefined && <Text className="text-sm text-text-disabled">{props.autoPlaceholder}</Text>
        )
      ) : (
        <Segment options={props.options} selected={props.selected} onSelect={props.onSelect} size="sm" />
      )}
    </View>
  )

  return (
    <View testID={props.testID} className={`${stacked ? 'gap-1' : ''}${disabled ? ' opacity-40' : ''}`.trim() || undefined}>
      <View
        testID={props.testID === undefined || !stacked ? undefined : `${props.testID}-head`}
        className={
          compact || stacked
            ? 'flex-row items-center gap-2.5'
            : // 가계부 시트의 `FIELD_CELL_CLASS` 와 같은 값이다
              'min-h-11 flex-row items-center gap-3 rounded-[10px] bg-card-inset px-3 py-2'
        }
      >
        <Text className={compact ? 'text-xs tracking-[.04em] text-text-muted' : `shrink-0 text-xs text-text-muted${stacked ? ' flex-1' : ''}`}>
          {props.label}
        </Text>
        <Pressable
          role="checkbox"
          aria-label="자동"
          aria-checked={props.auto}
          aria-disabled={disabled}
          disabled={disabled}
          onPress={() => props.onAutoChange(!props.auto)}
          className="flex-row items-center gap-2"
        >
          <CheckBox checked={props.auto} />
          <Text className="text-xs text-text-muted">자동</Text>
        </Pressable>
        {!stacked && value}
      </View>
      {stacked && value}
    </View>
  )
}
