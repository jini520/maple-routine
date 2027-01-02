// 넓은 폭 스케줄러에서 판 목록을 줄로 나누는 계산. 판은 캐릭터 관리의 차례를 지키고, 같은 폭으로 둘씩 놓을 때보다 높아지지 않아야 한다.
import { boardHeightOf, linesHeightOf, scheduleLinesOf, type ScheduleBoard, type ScheduleLine } from '../schedule-lines'

const boards = (...counts: readonly (readonly number[])[]): ScheduleBoard[] => counts.map((groups) => ({ groups, stacked: false }))
const sum = (values: readonly number[]) => values.reduce((total, value) => total + value, 0)
/** 줄마다의 판. 마지막 자리에 쌓은 판은 한 배열에 든다 */
const placesOf = (line: ScheduleLine) =>
  line.columns.map((columns, place) => ({
    columns,
    boards: Array.from({ length: place === line.columns.length - 1 ? line.stack : 1 }, (_, index) => line.from + place + index),
  }))

/** 판을 같은 폭으로 한 줄에 둘씩 놓은 높이. 타일은 134 보다 좁아지지 않는다 */
function pairsHeight(list: readonly ScheduleBoard[], width: number): number {
  const inner = (width - 16) / 2 - 32
  const columns = Math.floor((inner + 8) / 142)
  const tile = (inner - 8 * (columns - 1)) / columns
  let height = -16
  for (let index = 0; index < list.length; index += 2) {
    height += 16 + Math.max(...list.slice(index, index + 2).map((board) => boardHeightOf(board, columns, tile)))
  }
  return height
}

/** 씨앗이 같으면 늘 같은 판 목록. 안내만 선 판(묶음 없음)과 묶음이 여럿인 판이 섞인다 */
function sampleOf(seed: number): { width: number; list: ScheduleBoard[] } {
  let state = seed * 7919 + 13
  const next = (limit: number) => {
    state = (state * 48271) % 2147483647
    return state % limit
  }
  const list = Array.from({ length: 1 + next(12) }, () => ({
    groups: next(8) === 0 ? [] : Array.from({ length: 1 + next(3) }, () => 1 + next(9)),
    stacked: next(3) === 0,
  }))
  return { width: 976 + next(225), list }
}
const SAMPLES = Array.from({ length: 600 }, (_, seed) => sampleOf(seed + 1))

describe('넓은 폭의 판 목록', () => {
  it('일일 타일이 2 · 4 · 1 · 6 · 1 · 18 · 7 이면 셋 · 둘 · 둘로 서고, 둘씩 놓은 높이 1280 이 833 이 된다', () => {
    const list = boards([2], [4], [1], [6], [1], [18], [7])
    const lines = scheduleLinesOf(list, 1200)
    expect(lines.map((line) => line.columns)).toEqual([
      [2, 4, 2],
      [6, 2],
      [5, 3],
    ])
    expect(pairsHeight(list, 1200)).toBe(1280)
    expect(linesHeightOf(list, lines)).toBe(833)
  })

  it('어떤 타일 수에서도 판이 받은 차례대로 한 번씩 선다', () => {
    for (const { width, list } of SAMPLES) {
      const order = scheduleLinesOf(list, width).flatMap((line) => placesOf(line).flatMap((place) => place.boards))
      expect(order).toEqual(list.map((_, index) => index))
    }
  })

  it('같은 폭으로 둘씩 놓을 때보다 높아지지 않는다', () => {
    for (const { width, list } of SAMPLES) {
      expect(linesHeightOf(list, scheduleLinesOf(list, width))).toBeLessThanOrEqual(pairsHeight(list, width) + 0.5)
    }
  })

  it('줄마다 본문 폭을 다 쓰고, 타일은 128 보다 좁아지지 않는다', () => {
    for (const { width, list } of SAMPLES) {
      for (const line of scheduleLinesOf(list, width)) {
        const used = sum(line.columns.map((columns) => columns * line.tileWidth + 8 * (columns - 1) + 32)) + 16 * (line.columns.length - 1)
        expect(used).toBeCloseTo(width, 6)
        expect(line.tileWidth).toBeGreaterThanOrEqual(128)
      }
    }
  })

  it('판은 두 칸보다 좁아지지 않고, 안내만 선 판은 세 칸보다 좁아지지 않는다', () => {
    for (const { width, list } of SAMPLES) {
      for (const place of scheduleLinesOf(list, width).flatMap(placesOf)) {
        for (const index of place.boards) expect(place.columns).toBeGreaterThanOrEqual(list[index].groups.length === 0 ? 3 : 2)
      }
    }
  })

  it('타일이 줄을 바꾸는 판은 셋이 한 줄에 서지 않는다', () => {
    for (const { width, list } of SAMPLES) {
      for (const line of scheduleLinesOf(list, width).filter(({ columns }) => columns.length === 3)) {
        for (const place of placesOf(line)) {
          for (const index of place.boards) expect(boardHeightOf(list[index], place.columns, line.tileWidth)).toBeLessThanOrEqual(boardHeightOf({ groups: [1], stacked: false }, 2, 128))
        }
      }
    }
  })

  it('오른쪽 자리에 위아래로 쌓는 판은 모두 왼쪽 판보다 타일이 적다', () => {
    const stacked = SAMPLES.flatMap(({ width, list }) => scheduleLinesOf(list, width).filter((line) => line.stack > 1).map((line) => ({ list, line })))
    expect(stacked.length).toBeGreaterThan(0)
    for (const { list, line } of stacked) {
      expect(line.columns).toHaveLength(2)
      for (const index of placesOf(line)[1].boards) expect(sum(list[index].groups)).toBeLessThan(sum(list[line.from].groups))
    }
  })

  it('보스처럼 모든 판의 타일 수가 같으면 반씩 둘이고, 홀수로 남은 마지막 판은 본문 폭을 다 쓴다', () => {
    const boss = (count: number): ScheduleBoard[] => Array.from({ length: count }, () => ({ groups: [1, 12], stacked: true }))
    expect(scheduleLinesOf(boss(4), 1200).map((line) => line.columns)).toEqual([
      [4, 4],
      [4, 4],
    ])
    expect(scheduleLinesOf(boss(5), 1200).map((line) => line.columns)).toEqual([[4, 4], [4, 4], [8]])
  })
})
