'use client'

import { dailyCountdownTiles, weeklyCountdownTiles } from '../../lib/countdown'
import { useNowMs } from '../../lib/use-now'
import { CountdownTiles } from '../molecules/CountdownTiles'
import { WidgetPanel } from '../molecules/WidgetPanel'

/**
 * 좁음 · 중간 폭 today 의 `초기화까지` 카드. 일일(시간 · 분 · 초)과 주간(일 · 시간 · 분) 숫자 타일 묶음을 나란히 두고, 타일이 반 칸의 폭을
 * 나눠 갖는다. 일일은 1초마다 바뀐다. 넓은 폭은 이 타일이 인사 줄 안에 있다.
 *
 * @example <ResetCountdownWidget dailyResetAtMs={view.resets.daily.atMs} weeklyResetAtMs={view.resets.weekly.atMs} />
 */
export function ResetCountdownWidget({ dailyResetAtMs, weeklyResetAtMs }: { readonly dailyResetAtMs: number; readonly weeklyResetAtMs: number }) {
  const nowMs = useNowMs(1000)
  return (
    <WidgetPanel title="초기화까지">
      <div className="flex gap-4">
        <CountdownTiles label="일일" tiles={dailyCountdownTiles(dailyResetAtMs - nowMs)} inCard />
        <CountdownTiles label="주간" tiles={weeklyCountdownTiles(weeklyResetAtMs - nowMs)} inCard />
      </div>
    </WidgetPanel>
  )
}
