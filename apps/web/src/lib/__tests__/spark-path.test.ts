// MASPI 칩의 꺾은선. 받지 못한 날에도 칩이 사라지지 않고 평평한 선을 그려야 한다.
import { sparkAreaPath, sparkPath } from '../spark-path'

describe('sparkPath', () => {
  it('값이 둘 미만이면 가운데에 평평한 선을 긋는다', () => {
    expect(sparkPath([], 56, 20, 2)).toBe('M0 10L56 10')
    expect(sparkPath([9022.15], 56, 20, 2)).toBe('M0 10L56 10')
  })

  // 범위가 0 이면 나누기에서 선이 사라진다.
  it('값이 모두 같아도 가운데에 긋는다', () => {
    expect(sparkPath([5, 5, 5], 56, 20, 2)).toBe('M0 10L28 10L56 10')
  })

  it('큰 값을 위 여백 끝에, 작은 값을 아래 여백 끝에 놓고 처음과 끝을 폭의 양끝에 둔다', () => {
    expect(sparkPath([10, 30, 20], 56, 20, 2)).toBe('M0 18L28 2L56 10')
  })
})

describe('sparkAreaPath', () => {
  // MASPI 카드의 옅은 채움이다. 선의 위아래 여백까지 채우지 않으면 바닥에 빈 띠가 남는다.
  it('채움은 선을 따라간 뒤 바닥의 양 끝으로 닫아, 위아래 여백과 상관없이 바닥까지 찬다', () => {
    expect(sparkAreaPath([10, 30, 20], 56, 20, 2)).toBe('M0 18L28 2L56 10L56 20L0 20Z')
  })
})
