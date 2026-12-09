/**
 * 시각을 고르는 팝오버 organism 의 브라우저 판. 앵커 팝오버 브라우저 판에 시 · 분 휠과 `확인` 을 싣는다. 휠이 멈춘 칸을 고를 수 없으면
 * `확인` 을 막는 것은 앱과 같다
 */
import { useState } from 'react'

import type { TimePopoverProps } from '../../../src/components/organisms/TimePopover/TimePopover'
import { View } from '../../native'
import { Button } from '../atoms/Button'
import { AnchoredPopover } from '../molecules/Popover'
import { TimeWheel } from '../molecules/TimeWheel'

/**
 * 앵커 아래로 열리는 시 · 분 휠
 * @example <TimePopover minutes={startMinutes} step={MINUTE_STEP} anchor={anchor} onConfirm={confirm} onClose={close} />
 */
export function TimePopover(props: TimePopoverProps): React.JSX.Element {
  const [value, setValue] = useState(props.minutes)
  const { isDisabled } = props
  const blocked = isDisabled?.(value) === true

  return (
    <AnchoredPopover
      testID="time-popover"
      ariaLabel="시각 고르기"
      closeLabel="시각 고르기 닫기"
      anchor={props.anchor}
      onClose={props.onClose}
      className="px-3 pb-2 pt-3"
    >
      <TimeWheel
        units={props.units}
        firstHour={props.firstHour}
        dayLabels={props.dayLabels}
        hour={Math.floor(value / 60)}
        minute={value % 60}
        step={props.step}
        isDisabled={isDisabled === undefined ? undefined : (hour, minute) => isDisabled(hour * 60 + minute)}
        onChange={(next) => setValue(next.hour * 60 + next.minute)}
      />
      <View className="mt-2 flex-row justify-end">
        <Button variant="soft" size="sm" aria-label="확인" disabled={blocked} onPress={() => props.onConfirm(value)}>
          확인
        </Button>
      </View>
    </AnchoredPopover>
  )
}
