'use client'

import { dailyCountdownTiles, weeklyCountdownTiles } from '../../lib/countdown'
import { useNowMs } from '../../lib/use-now'
import { CountdownTiles } from '../molecules/CountdownTiles'

/**
 * 좁음 · 중간 폭 today 의 초기화까지 카드. 앱 폰의 카드처럼 제목 줄 없이 일일(시간 · 분 · 초)과 주간(일 · 시간 · 분) 숫자 타일 묶음이 판을
 * 반씩 쓴다. 일일은 1초마다 바뀐다. 넓은 폭은 이 타일이 인사 줄 안에 있다.
 *
 * @example <ResetCountdownWidget dailyResetAtMs={view.resets.daily.atMs} weeklyResetAtMs={view.resets.weekly.atMs} />
 */
export function ResetCountdownWidget({ dailyResetAtMs, weeklyResetAtMs }: { readonly dailyResetAtMs: number; readonly weeklyResetAtMs: number }) {
  const nowMs = useNowMs(1000)
  return (
    <section aria-label="초기화까지" className="flex min-w-0 gap-4 rounded-[24px] bg-panel px-[19px] pt-[18px] pb-3.5">
      <CountdownTiles shape="card" label="일일 초기화까지" tiles={dailyCountdownTiles(dailyResetAtMs - nowMs)} />
      <CountdownTiles shape="card" label="주간 초기화까지" tiles={weeklyCountdownTiles(weeklyResetAtMs - nowMs)} />
    </section>
  )
}
