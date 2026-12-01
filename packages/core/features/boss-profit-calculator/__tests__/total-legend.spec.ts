// 합계 카드의 범례 줄. 앱과 웹이 같은 줄을 세운다.
import { DONUT_STEP_COUNT, legendPercent, totalLegendRows, type TotalCharacter } from '../total-legend'

function character(ocid: string, meso: number): TotalCharacter {
  return { ocid, name: `이름${ocid}`, meso }
}

describe('totalLegendRows', () => {
  it('금액이 큰 캐릭터부터 늘어놓고 0 인 캐릭터는 빼며, 조각 색 단계는 그 차례다', () => {
    const rows = totalLegendRows([character('a', 100), character('b', 0), character('c', 300), character('d', 200)])

    expect(rows.map((row) => [row.key, row.step])).toEqual([
      ['c', 0],
      ['d', 1],
      ['a', 2],
    ])
  })

  it('모든 캐릭터가 0 이면 줄이 없다', () => {
    expect(totalLegendRows([character('a', 0), character('b', 0)])).toEqual([])
  })

  it('다섯 캐릭터까지는 묶지 않고 모두 제 이름으로 적는다', () => {
    const rows = totalLegendRows(['a', 'b', 'c', 'd', 'e'].map((ocid, index) => character(ocid, 100 - index)))

    expect(rows).toHaveLength(DONUT_STEP_COUNT)
    expect(rows.some((row) => row.grouped !== undefined)).toBe(false)
  })

  it('여섯 캐릭터부터는 큰 넷 뒤에 나머지를 그 외 n캐릭터 한 줄로 묶어 마지막 단계 색을 준다', () => {
    const rows = totalLegendRows(['a', 'b', 'c', 'd', 'e', 'f'].map((ocid, index) => character(ocid, 600 - index * 100)))

    expect(rows.map((row) => row.key)).toEqual(['a', 'b', 'c', 'd', 'other'])
    expect(rows[4]).toMatchObject({ name: '그 외 2캐릭터', meso: 300, step: DONUT_STEP_COUNT - 1 })
    expect(rows[4]?.grouped?.map((one) => one.ocid)).toEqual(['e', 'f'])
  })
})

describe('legendPercent', () => {
  it('비율은 정수로 반올림한다', () => {
    expect([legendPercent(1, 3), legendPercent(2, 3)]).toEqual(['33%', '67%'])
  })
})
