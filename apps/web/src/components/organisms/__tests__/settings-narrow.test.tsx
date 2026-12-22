/**
 * @jest-environment jsdom
 */
// 좁은 폭의 웹 설정. 카드가 한 열이고 화면을 읽는 차례가 보이는 차례와 같은지 본다. 보이고 숨는 것은 CSS 의 구간 변형(`phone:`)이 정해서,
// 그 구간에서 숨는 클래스가 걸린 판 안의 카드를 빼고 읽는다. 넓은 폭의 두 열은 `settings.test.tsx` 가 본다.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { AppSettingsBody } from '../../templates/AppSettingsBody'

const noop = () => {}

let host: HTMLDivElement
let root: Root

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  act(() =>
    root.render(
      <AppSettingsBody
        faq={null}
        characterCount={6}
        trackingLabel="자동"
        themeLabel="라이트"
        version="0.1.0"
        dataStartLabel="2025년 2월 27일 (목)"
        onOpenDataStart={noop}
        onOpenAccounts={noop}
        onOpenCharacters={noop}
        onOpenBosses={noop}
        onOpenTrackingMode={noop}
        onOpenTheme={noop}
        onOpenMvpGrade={noop}
        onOpenAbout={noop}
      />,
    ),
  )
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

/** 그 구간에서 보이는 카드 제목을 문서 차례로. 숨는 클래스가 걸린 판 안의 것은 뺀다 */
function readingOrder(frame: 'phone' | 'wide'): string[] {
  const hidden = (element: Element) => {
    const classes = (element.getAttribute('class') ?? '').split(/\s+/)
    return frame === 'phone' ? classes.includes('phone:hidden') : classes.includes('hidden')
  }
  return [...host.querySelectorAll('h2')]
    .filter((title) => {
      for (let at: Element | null = title; at !== null && at !== host; at = at.parentElement) if (hidden(at)) return false
      return true
    })
    .map((title) => title.textContent ?? '')
}

describe('설정의 좁은 폭', () => {
  // 두 열을 위아래로 쌓기만 하면 왼쪽 열의 `스케줄` 이 `테마` 앞에 선다. 앱 설정 화면은 계정 다음이 테마다.
  it('카드를 한 열로 쌓고, 읽는 차례가 앱 설정 화면처럼 계정 · 캐릭터 · 보스 · 테마 · MVP 등급 · 스케줄 · 앱 데이터다', () => {
    const columns = host.firstElementChild?.children[1]
    expect((columns?.getAttribute('class') ?? '').split(/\s+/)).toEqual(expect.arrayContaining(['phone:grid-cols-1']))
    expect(readingOrder('phone')).toEqual(['계정 · 캐릭터 · 보스', '테마', 'MVP 등급', '스케줄', '앱 데이터'])
  })

  it('중간 · 넓은 폭은 왼쪽 열(계정 · 스케줄)을 먼저 읽는 두 열이다', () => {
    expect(readingOrder('wide')).toEqual(['계정 · 캐릭터 · 보스', '스케줄', '테마', 'MVP 등급', '앱 데이터'])
  })
})
