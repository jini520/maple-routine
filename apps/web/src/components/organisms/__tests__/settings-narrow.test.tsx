/**
 * @jest-environment jsdom
 */
// 웹 설정의 배치. 묶음과 카드의 차례는 모든 폭에서 같고, 한 줄에 놓는 카드 수만 폭 구간의 클래스가 바꾼다. 폭마다 다른 곳에 그려 두고 숨기면
// 화면을 읽는 차례가 보이는 차례와 달라져서, 카드가 한 번씩만 있는지도 본다.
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

const groups = () => [...host.querySelectorAll('section')]
const cardsOf = (group: Element) => [...group.querySelectorAll('button')]

describe('설정의 배치', () => {
  // 앱과 웹을 함께 쓰는 사람이 같은 차례로 찾는다.
  it('묶음 셋과 카드 여덟이 앱 설정 화면의 차례로 한 번씩 선다', () => {
    const shown = groups().map((group) => [group.querySelector('h2')!.textContent, ...cardsOf(group).map(({ textContent }) => textContent)])

    expect(shown).toEqual([
      ['계정 · 캐릭터 · 보스', '계정 관리', '캐릭터 관리6개', '보스 관리'],
      ['테마 · MVP 등급 · 스케줄', '테마라이트', 'MVP 등급', '스케줄 관리 방법자동'],
      ['앱 데이터', '기록 시작일2025년 2월 27일 (목)', '앱 정보 및 계정0.1.0'],
    ])
  })

  it('넓은 · 중간 폭은 카드가 한 줄에 셋이고 좁은 폭은 한 열이다', () => {
    for (const group of groups()) {
      const row = cardsOf(group)[0]!.parentElement!.className.split(/\s+/)
      expect(row).toEqual(expect.arrayContaining(['grid-cols-3', 'phone:grid-cols-1']))
      expect(row.filter((name) => /^mid:grid-cols/.test(name))).toEqual([])
    }
  })
})
