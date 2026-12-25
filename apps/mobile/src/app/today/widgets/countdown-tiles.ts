/**
 * 태블릿의 초기화까지 숫자 타일. 남은 시간을 두 자리 숫자와 단위로 나눈다. 앱과 브라우저 판이 함께 쓴다.
 *
 * 폰의 글자(`12시간 34분`)와 달리 앞의 0 단위를 떼지 않는다. 타일의 수가 바뀌면 옆 타일이 밀린다.
 */

const SECOND_MS = 1000
const MINUTE_MS = 60 * SECOND_MS
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS

export interface CountdownTile {
  value: string
  unit: string
}

function tile(value: number, unit: string): CountdownTile {
  return { value: String(value).padStart(2, '0'), unit }
}

/**
 * 일일은 시간 · 분 · 초, 주간은 일 · 시간 · 분이다.
 * @param remainingMs 남은 시간. 지났으면 0 으로 본다
 */
export function countdownTilesOf(cycle: 'daily' | 'weekly', remainingMs: number): CountdownTile[] {
  const ms = Math.max(0, remainingMs)
  const minutes = tile(Math.floor((ms % HOUR_MS) / MINUTE_MS), '분')
  if (cycle === 'daily') {
    return [tile(Math.floor(ms / HOUR_MS), '시간'), minutes, tile(Math.floor((ms % MINUTE_MS) / SECOND_MS), '초')]
  }
  return [tile(Math.floor(ms / DAY_MS), '일'), tile(Math.floor((ms % DAY_MS) / HOUR_MS), '시간'), minutes]
}
