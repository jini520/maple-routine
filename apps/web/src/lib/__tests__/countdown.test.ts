// 인사 줄의 초기화 숫자 타일. 시안처럼 두 자리이고, 경계(정각 · 지난 시각)에서 단위가 어긋나지 않는지 본다.
import { dailyCountdownTiles, weeklyCountdownTiles } from '../countdown'

const HOUR = 3_600_000
const MINUTE = 60_000

function text(tiles: { value: string; unit: string }[]): string {
  return tiles.map((tile) => `${tile.value}${tile.unit}`).join(' ')
}

describe('초기화 숫자 타일', () => {
  it('일일은 시간 · 분 · 초를, 주간은 일 · 시간 · 분을 두 자리로 쓴다', () => {
    expect(text(dailyCountdownTiles(5 * HOUR + 30 * MINUTE + 9_999))).toBe('05시간 30분 09초')
    expect(text(weeklyCountdownTiles(6 * 24 * HOUR + 5 * HOUR + 30 * MINUTE + 59_999))).toBe('06일 05시간 30분')
  })

  // 렌더가 새 초기화 시각을 받기 전의 한 틱에 남은 시간이 음수일 수 있다.
  it('지난 시각은 모두 00 이다', () => {
    expect(text(dailyCountdownTiles(-1_000))).toBe('00시간 00분 00초')
    expect(text(weeklyCountdownTiles(-1_000))).toBe('00일 00시간 00분')
  })
})
