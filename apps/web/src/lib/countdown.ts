/** 숫자 타일 하나. 두 자리 숫자와 그 단위다 */
export interface CountdownTile {
  readonly value: string
  readonly unit: string
}

const SECOND_MS = 1000
const MINUTE_MS = 60 * SECOND_MS
const HOUR_MS = 60 * MINUTE_MS
const DAY_MS = 24 * HOUR_MS

function twoDigits(value: number): string {
  return String(value).padStart(2, '0')
}

/** 지난 시각을 넘겨받으면 0 이다. 다음 렌더가 새 초기화 시각을 받기 전의 한 틱에 음수가 서지 않게 한다 */
function clamp(remainingMs: number): number {
  return Math.max(0, remainingMs)
}

/**
 * 일일 초기화까지 남은 시간의 타일. 시간 · 분 · 초이고 모두 두 자리다.
 *
 * @example dailyCountdownTiles(5 * 3600_000 + 30 * 60_000) // 05 시간 · 30 분 · 00 초
 */
export function dailyCountdownTiles(remainingMs: number): CountdownTile[] {
  const ms = clamp(remainingMs)
  return [
    { value: twoDigits(Math.floor(ms / HOUR_MS)), unit: '시간' },
    { value: twoDigits(Math.floor((ms % HOUR_MS) / MINUTE_MS)), unit: '분' },
    { value: twoDigits(Math.floor((ms % MINUTE_MS) / SECOND_MS)), unit: '초' },
  ]
}

/**
 * 주간 초기화까지 남은 시간의 타일. 일 · 시간 · 분이고 모두 두 자리다.
 *
 * @example weeklyCountdownTiles(6 * 86400_000 + 5 * 3600_000 + 30 * 60_000) // 06 일 · 05 시간 · 30 분
 */
export function weeklyCountdownTiles(remainingMs: number): CountdownTile[] {
  const ms = clamp(remainingMs)
  return [
    { value: twoDigits(Math.floor(ms / DAY_MS)), unit: '일' },
    { value: twoDigits(Math.floor((ms % DAY_MS) / HOUR_MS)), unit: '시간' },
    { value: twoDigits(Math.floor((ms % HOUR_MS) / MINUTE_MS)), unit: '분' },
  ]
}
