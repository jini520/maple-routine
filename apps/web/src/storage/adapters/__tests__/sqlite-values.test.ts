import { bindableOf } from '../sqlite-values'

describe('wa-sqlite 에 묶는 값', () => {
  it('21억을 넘는 메소 금액은 정수로 묶이게 bigint 로 바꾼다', () => {
    // wa-sqlite 는 32비트를 넘는 수를 실수로 묶는다. 그러면 `? / 100` 이 50000000.01 처럼 소수를 낸다(앱은 50000000).
    expect(bindableOf(5_000_000_001)).toBe(BigInt(5_000_000_001))
    expect(bindableOf(-3_000_000_000)).toBe(BigInt(-3_000_000_000))
  })

  it('32비트 안의 정수 · 소수 · 문자열 · null 은 그대로 둔다', () => {
    expect([2_147_483_647, -2_147_483_648, 1.5, 'W202648', null].map(bindableOf)).toEqual([2_147_483_647, -2_147_483_648, 1.5, 'W202648', null])
  })
})
