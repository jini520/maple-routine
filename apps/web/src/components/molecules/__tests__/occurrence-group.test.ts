// 파티 칸의 폭. 고리를 한 줄에 다 놓을 만큼 열을 잡고, 열 수 상한을 넘지 않아 자리 밖으로 나가지 않는지 본다.
import {
  LIST_GROUP_COLUMNS,
  occurrenceGroupMinWidth,
  occurrenceGroupSpan,
  occurrenceGroupWidth,
  TODAY_GROUP_COLUMNS,
} from '../OccurrenceGroup'

const spansOf = (counts: readonly number[], columns = TODAY_GROUP_COLUMNS) => counts.map((count) => occurrenceGroupSpan(count, columns))

describe('today 의 다음 파티 스케줄(열 227)', () => {
  it('보스 둘까지 한 열, 셋부터 여섯까지 두 열, 일곱부터 열까지 세 열이다', () => {
    expect(spansOf([1, 2, 3, 6, 7, 10])).toEqual([1, 1, 2, 2, 3, 3])
  })

  it('열한 마리가 넘어도 네 열이고, 네 열의 폭은 오른쪽 자리(926)를 꽉 채운다', () => {
    expect(occurrenceGroupSpan(14)).toBe(4)
    expect(occurrenceGroupWidth(4)).toBe(926)
  })
})

describe('파티 스케줄 목록의 회차 카드(열 286)', () => {
  it('보스 1 ~ 3 은 한 열, 4 ~ 8 은 두 열이다', () => {
    expect(spansOf([1, 3, 4, 8, 9], LIST_GROUP_COLUMNS)).toEqual([1, 1, 2, 2, 3])
  })

  it('네 열의 폭은 카드 안 자리(1162)를 꽉 채운다', () => {
    expect(occurrenceGroupWidth(4, LIST_GROUP_COLUMNS)).toBe(1162)
  })
})

describe('보드 카드의 짝 짓기', () => {
  it('보스 하나짜리 칸 둘이 카드 안 폭(280)에 나란히 들고, 보스 둘부터는 반 폭을 넘는다', () => {
    const half = (280 - 6) / 2
    expect(occurrenceGroupMinWidth(1)).toBe(half)
    expect(occurrenceGroupMinWidth(2)).toBeGreaterThan(half)
  })
})
