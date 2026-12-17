// 도넛 조각 묶기. 앱 통계 · 앱 today · 웹 today 가 같은 함수로 조각을 나눠 같은 분류가 세 화면에서 같은 조각이 되는지 본다.
import type { CategoryTotal } from '../aggregate'
import { categorySlices } from '../slices'

function items(count: number): CategoryTotal[] {
  return Array.from({ length: count }, (_, index) => ({ key: `k${index}`, name: `분류 ${index}`, meso: 1000 - index }))
}

describe('categorySlices', () => {
  // 하나만 넘칠 때 `그 외 1` 로 묶으면 이름 하나를 가리고 조각 수는 그대로라 묶는 뜻이 없다.
  it('넷까지는 그대로 두고, 하나만 넘치면 묶지 않는다', () => {
    expect(categorySlices(items(4)).map((slice) => slice.rest)).toEqual([false, false, false, false])
    expect(categorySlices(items(5)).map((slice) => slice.key)).toEqual(['k0', 'k1', 'k2', 'k3', 'k4'])
  })

  it('둘 이상 넘치면 앞 넷 뒤에 `그 외 n` 한 조각으로 묶고, 묶인 분류를 상세로 든다', () => {
    const slices = categorySlices(items(7))
    const rest = slices.at(-1)

    expect(slices.map((slice) => slice.step)).toEqual([0, 1, 2, 3, 4])
    expect(rest).toMatchObject({ key: 'rest', name: '그 외 3', meso: 996 + 995 + 994, rest: true })
    expect(rest?.details.map((detail) => detail.key)).toEqual(['k4', 'k5', 'k6'])
  })

  it('묶지 않은 조각의 상세는 그 분류의 하위 분류다', () => {
    const part = { key: 'p', name: '하위', meso: 10 }
    expect(categorySlices([{ key: 'a', name: '가', meso: 10, parts: [part] }])[0]?.details).toEqual([part])
    expect(categorySlices([{ key: 'a', name: '가', meso: 10 }])[0]?.details).toEqual([])
  })
})
