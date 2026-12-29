// 가로로 넘기는 띠. 파티 스케줄 보드와 today 남은 스케줄 세로 열이 함께 쓴다. 화살표가 칸 경계로 한 칸씩 가는지, 화살표의 세로 자리,
// 처음 자리의 막힌 화살표다.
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

  // 남은 스케줄 세로 열은 띠 폭을 여섯으로 나눠 칸 폭이 소수인데, 브라우저는 넘긴 자리를 정수로 둔다. 경계보다 조금 앞에 선 자리에서
  // 누르면 같은 경계로 다시 가서 한 번 누른 것이 헛돈다.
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

describe('화살표', () => {
  const scroller = (arrows: boolean) =>
    renderToStaticMarkup(
      <SideScroller labels={{ prev: '앞 날', next: '뒤 날' }} stepOf={() => STEP} arrows={arrows} className="flex gap-2">
        <span>칸</span>
      </SideScroller>,
    )
  const tagOf = (html: string, label: string) => new RegExp(`<button(?=[^>]*aria-label="${label}")[^>]*>`).exec(html)?.[0] ?? ''

  // 띠가 판 안쪽 여백 안에 있는 화면(today 남은 스케줄)과 판 끝에 붙은 화면(파티 보드)의 화살표가 같은 자리에 서야 한다.
  it('띠가 판 안쪽 여백만큼 들어가 있으면 화살표가 그만큼 더 바깥에 선다', () => {
    const leftOf = (inset?: number) => {
      const html = renderToStaticMarkup(
        <SideScroller labels={{ prev: '앞 날', next: '뒤 날' }} stepOf={() => STEP} inset={inset} className="flex gap-2">
          <span>칸</span>
        </SideScroller>,
      )
      return Number(/left:(-?\d+)px/.exec(tagOf(html, '앞 날'))?.[1])
    }
    expect(leftOf(19) - leftOf()).toBe(-19)
  })

  it('처음 자리에서는 앞 화살표만 막혀 있고, 넘길 칸이 없으면 화살표를 두지 않는다', () => {
    const html = scroller(true)
    expect(tagOf(html, '앞 날')).toContain('disabled=""')
    expect(tagOf(html, '뒤 날')).not.toContain('disabled=""')
    expect(scroller(false)).not.toContain('<button')
  })
})
