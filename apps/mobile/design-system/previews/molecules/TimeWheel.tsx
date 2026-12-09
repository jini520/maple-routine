import type { CSSProperties } from 'react'

import { WEEKDAY_LABELS } from '@maple-routine/core/lib/calendar'

import type { Cards } from '../../card'
import { buildPopoverScopeVariables } from '../../../src/theme/theme-vars'
import { TimeWheel } from '../../parts/molecules/TimeWheel'
import { useThemeAppearance } from '../../theme'

/** Figma `TimeWheel` 의 고른 시각과 분 단위 */
const HOUR = 21
const MINUTE = 30
const STEP = 10

function noop(): void {}

/** 시 · 분 휠이 놓이는 시각 팝오버 바탕. 다크에서 팝오버처럼 표면을 올린다 */
function Plate(props: { children: React.ReactNode }): React.JSX.Element {
  const { definition } = useThemeAppearance()
  return (
    <div className="rounded-[12px] bg-surface px-3 py-2" style={buildPopoverScopeVariables(definition) as CSSProperties}>
      {props.children}
    </div>
  )
}

export const cards: Cards = {
  TimeWheel: {
    height: 140,
    render: () => (
      <div className="flex flex-row flex-wrap items-start gap-4">
        <Plate>
          <TimeWheel hour={HOUR} minute={MINUTE} step={STEP} onChange={noop} />
        </Plate>
        {/* 파티 알람의 미리 알림 시간 휠 */}
        <Plate>
          <TimeWheel hour={HOUR} minute={MINUTE} step={STEP} units={{ hour: '시간', minute: '분 전' }} onChange={noop} />
        </Plate>
        {/* 요일로 도는 파티의 종료 시각 휠. 시작 시부터 서고, 자정 뒤는 다음 요일이다 */}
        <Plate>
          <TimeWheel
            hour={23}
            minute={MINUTE}
            step={STEP}
            firstHour={HOUR}
            dayLabels={{ today: `${WEEKDAY_LABELS[5]}요일`, next: `${WEEKDAY_LABELS[6]}요일` }}
            onChange={noop}
          />
        </Plate>
      </div>
    ),
  },
}
