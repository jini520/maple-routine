// 파티 칸의 열 수. 고리를 한 줄에 다 놓을 만큼 열을 잡고, 네 열을 넘지 않아 오른쪽 자리(926) 밖으로 나가지 않는지 본다.
import { GROUP_COLUMN_GAP, GROUP_COLUMN_WIDTH, occurrenceGroupSpan, occurrenceGroupWidth } from '../OccurrenceGroup'

describe('occurrenceGroupSpan', () => {
  it('보스 둘까지 한 열, 셋부터 여섯까지 두 열, 일곱부터 열까지 세 열이다', () => {
    expect([1, 2, 3, 6, 7, 10].map(occurrenceGroupSpan)).toEqual([1, 1, 2, 2, 3, 3])
  })

  it('열한 마리가 넘어도 네 열이고, 네 열의 폭은 오른쪽 자리를 꽉 채운다', () => {
    expect(occurrenceGroupSpan(14)).toBe(4)
    expect(occurrenceGroupWidth(4)).toBe(4 * GROUP_COLUMN_WIDTH + 3 * GROUP_COLUMN_GAP)
    expect(occurrenceGroupWidth(4)).toBe(926)
  })
})
