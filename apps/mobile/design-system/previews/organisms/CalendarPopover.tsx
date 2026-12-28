import { monthKeyOf } from '@maple-routine/core/lib/calendar'

import { cardWidth, type Cards } from '../../card'
import { View } from '../../native'
import { DateSelect } from '../../parts/molecules/DateSelect'
import { CalendarPopover } from '../../parts/organisms/CalendarPopover'

/** Figma `CalendarPopover` 의 고른 날. 오늘에 기대지 않게 날을 박아 둔다 */
const SELECTED = '2026-11-24'
/** 고를 수 있는 범위. 지난달로는 넘기고 다음 달로는 못 넘기는 장면이다 */
const MIN = '2026-01-01'
const MAX = '2026-11-30'

/** 팝오버가 뜨는 장면 상자. 폭 248 팝오버에 양옆 12 를 더한 폭이다 */
const SCENE = { width: 272, height: 320 }
/** 날짜 칸이 선 앵커. 장면 위쪽 가운데이고, 칸은 이 안의 가운데에 선다 */
const ANCHOR = { left: 12, top: 12, width: 248, height: 24 }

function noop(): void {}

/** 달력이 뜬 장면 하나. `busy` 면 고른 날의 저장을 기다리는 장면이다 */
function Scene(props: { label: string; busy?: boolean }): React.JSX.Element {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs text-text-muted">{props.label}</span>
      <div className="relative overflow-hidden rounded-[12px] bg-bg" style={SCENE}>
        <View className="items-center justify-center" style={{ position: 'absolute', ...ANCHOR }}>
          <DateSelect dateKey={SELECTED} label="적는 날" onPress={noop} />
        </View>
        <CalendarPopover
          selected={SELECTED}
          min={MIN}
          max={MAX}
          monthKey={monthKeyOf(SELECTED)}
          anchor={ANCHOR}
          busy={props.busy}
          onChangeMonth={noop}
          onConfirm={noop}
          onClose={noop}
        />
      </div>
    </div>
  )
}

export const cards: Cards = {
  CalendarPopover: {
    height: 370,
    width: cardWidth(SCENE.width * 2 + 24),
    render: () => (
      <div className="flex flex-row gap-6">
        <Scene label="기본" />
        <Scene label="busy · 고른 날의 저장을 기다림" busy />
      </div>
    ),
  },
}
