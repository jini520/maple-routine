/**
 * @jest-environment jsdom
 */
// 웹 초상화 레일. 앱 레일과 같은 칸(`packages/tokens/portrait-metrics` 의 치수와 `portrait-arc` 의 호)을 웹 색으로 그리는지, 고르기와 칸의
// 이름이 앱과 같은지 본다.
import { portraitRingArcPath, portraitRingSpan } from '@maple-routine/tokens/portrait-arc'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { CharacterRail, type CharacterRailEntry } from '../CharacterRail'

const ADELE: CharacterRailEntry = {
  key: 'a',
  name: '아델',
  level: 298,
  imageUrl: null,
  rings: [
    { label: '일일', completed: 3, total: 5 },
    { label: '주간', completed: 0, total: 4 },
  ],
}
const CHUNGMYO: CharacterRailEntry = { key: 'b', name: '청묘', level: 287, imageUrl: null, rings: [{ label: '주간', completed: 12, total: 12 }] }

describe('초상화 레일', () => {
  let container: HTMLDivElement
  let root: Root

  beforeAll(() => {
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  })

  beforeEach(() => {
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  function rail(entries: readonly CharacterRailEntry[], selectedKey: string | null, onSelect: (key: string) => void = () => {}) {
    act(() => root.render(<CharacterRail label="캐릭터" entries={entries} selectedKey={selectedKey} onSelect={onSelect} />))
  }

  const slots = () => [...container.querySelectorAll('li')]
  const rings = (slot: Element, part: string) => [...slot.querySelectorAll(`[data-ring="${part}"]`)]

  it('링이 둘이면 왼쪽 일일 · 오른쪽 주간 반원이 12시와 6시에서 비고, 하나면 틈 없는 원이다', () => {
    rail([ADELE, CHUNGMYO], 'a')
    const [adele, chungmyo] = slots()

    const left = portraitRingSpan('left')
    const right = portraitRingSpan('right')
    expect(rings(adele, 'track').map((track) => track.getAttribute('d'))).toEqual([
      portraitRingArcPath(left.from, left.to),
      portraitRingArcPath(right.from, right.to),
    ])
    // 일일은 주색, 주간은 셋째 색이다. 0 인 주간은 찬 호가 없다.
    expect(rings(adele, 'fill').map((fill) => fill.getAttribute('class'))).toEqual(['stroke-accent'])
    expect(rings(chungmyo, 'track').map((track) => track.tagName)).toEqual(['circle'])
    expect(rings(chungmyo, 'fill').map((fill) => `${fill.tagName} ${fill.getAttribute('class')}`)).toEqual(['circle stroke-accent'])
  })

  it('링이 없으면 빈 링이고, 고른 칸만 주색이며 고르지 않은 칸만 흐리다', () => {
    rail(
      [
        { ...ADELE, rings: [] },
        { ...CHUNGMYO, rings: [] },
      ],
      'b',
    )
    const [adele, chungmyo] = slots()

    expect(rings(adele, 'empty').map((ring) => ring.getAttribute('class'))).toEqual(['stroke-line'])
    expect(rings(chungmyo, 'empty').map((ring) => ring.getAttribute('class'))).toEqual(['stroke-accent'])
    expect(slots().map((slot) => (slot as HTMLElement).style.opacity)).toEqual(['0.3', '1'])
  })

  it('칸을 누르면 그 캐릭터를 고르고, 고른 칸만 눌린 칸이다', () => {
    const picked: string[] = []
    rail([ADELE, CHUNGMYO], 'a', (key) => picked.push(key))
    const buttons = [...container.querySelectorAll('button')]

    expect(buttons.map((button) => button.getAttribute('aria-pressed'))).toEqual(['true', 'false'])
    act(() => buttons[1].click())
    expect(picked).toEqual(['b'])
  })

  it('칸은 앱처럼 레벨 · 이름 · 링 차례로 읽히고, 레벨을 모르는 메이플 ID 칸은 이름만 가운데에 돈다', () => {
    rail([ADELE, { key: 'm', name: '본캐 ID', level: null, imageUrl: null, rings: [] }], 'a')
    const [adele, mapleId] = slots()

    expect(adele.querySelector('button')?.getAttribute('aria-label')).toBe('Lv.298 아델, 일일 3/5 · 주간 0/4')
    expect(mapleId.querySelector('button')?.getAttribute('aria-label')).toBe('본캐 ID')
    expect([...mapleId.querySelectorAll('text')].map((text) => `${text.getAttribute('text-anchor')} ${text.textContent}`)).toEqual(['middle 본캐 ID'])
  })
})
