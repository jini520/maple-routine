// 공유 컨텐츠 · 결정석 판매의 메이플 ID 쪽 넘기기. 목록이 줄어 지금 쪽이 사라져도 빈 쪽을 보이지 않는지 본다.
import { clampPage, pageCountOf, pageItems } from '../paging'

describe('쪽 넘기기', () => {
  it('셋씩 나누고, 하나도 없어도 한 쪽이다', () => {
    expect([0, 3, 4, 7].map((total) => pageCountOf(total, 3))).toEqual([1, 1, 2, 3])
    expect(pageItems(['a', 'b', 'c', 'd'], 1, 3)).toEqual(['d'])
  })

  it('없는 쪽을 고르면 마지막 쪽을 보인다', () => {
    expect(clampPage(2, 4, 3)).toBe(1)
    expect(pageItems(['a', 'b', 'c', 'd'], 5, 3)).toEqual(['d'])
  })
})
