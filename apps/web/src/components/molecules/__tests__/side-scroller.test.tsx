// 가로로 넘기는 띠. 파티 스케줄 보드가 쓴다. 화살표가 칸 경계로 한 칸씩 가는지, 화살표의 세로 자리, 처음 자리의 막힌 화살표다.
import { renderToStaticMarkup } from 'react-dom/server'

import { arrowTop, SideScroller, stepScroll } from '../SideScroller'

/** 보드의 칸 304 와 사이 8 */
const STEP = 312
// 1200 폭 띠에 304 칸 일곱과 사이 8 이 들면 넘길 수 있는 끝은 976 이다.
const MAX = 7 * 304 + 6 * 8 - 1200

describe('넘기기', () => {
  // 트랙패드로 반쯤 밀어 둔 자리에서 눌러도 칸 경계에 맞춰 선다.
  it('화살표는 칸 경계에 맞춰 한 칸씩 가고 양 끝에서 멈춘다', () => {
    expect(stepScroll(0, 1, MAX, STEP)).toBe(STEP)
    expect(stepScroll(400, 1, MAX, STEP)).toBe(2 * STEP)
    expect(stepScroll(400, -1, MAX, STEP)).toBe(STEP)
    expect(stepScroll(STEP, -1, MAX, STEP)).toBe(0)
    expect(stepScroll(3 * STEP, 1, MAX, STEP)).toBe(MAX)
  })

  // 브라우저는 넘긴 자리를 정수로 둔다. 칸 폭이 소수면 경계보다 조금 앞에 선 자리에서 눌렀을 때 같은 경계로 다시 가서 헛돈다.
  it('칸 폭이 소수여도 정수로 선 경계에서 한 칸씩 간다', () => {
    const step = (1162 - 50) / 6 + 10
    expect(stepScroll(Math.floor(step), 1, 10_000, step)).toBeCloseTo(2 * step)
    expect(stepScroll(Math.ceil(step), -1, 10_000, step)).toBe(0)
  })

  it('화살표는 띠가 화면에 다 들면 띠 가운데, 화면보다 길면 화면 가운데에 선다', () => {
    expect(arrowTop(300, 400, 900)).toBe(200 - 20)
    expect(arrowTop(300, 2000, 900)).toBe(300 - 20)
    expect(arrowTop(-1000, 2000, 900)).toBe(1450 - 20)
  })
})

it('처음 자리에서는 앞 화살표만 막혀 있다', () => {
  const html = renderToStaticMarkup(
    <SideScroller labels={{ prev: '앞 날', next: '뒤 날' }} stepOf={() => STEP} className="flex gap-2">
      <span>칸</span>
    </SideScroller>,
  )
  const tagOf = (label: string) => new RegExp(`<button(?=[^>]*aria-label="${label}")[^>]*>`).exec(html)?.[0] ?? ''
  expect(tagOf('앞 날')).toContain('disabled=""')
  expect(tagOf('뒤 날')).toMatch(/^<button/)
  expect(tagOf('뒤 날')).not.toContain('disabled=""')
})
