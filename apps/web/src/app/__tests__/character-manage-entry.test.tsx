/**
 * @jest-environment jsdom
 */
/**
 * 캐릭터 관리 창의 입구. 상단 바 얼굴 · 스케줄러와 보스 수입의 캐릭터 선택 단추 · 조회 불가 안내가 주소를 바꾸지 않고 보던 페이지 위에
 * 같은 창을 여는지, 셸이 세우는 창의 자리가 내려가면(로그아웃) 창을 닫는지 본다. 창의 내용은 `character-manage-modal.test.tsx` 가 본다.
 */
import type { ReactElement } from 'react'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { CharacterIssuePopover } from '../../components/organisms/CharacterIssuePopover'
import { BossProfitBody, type ProfitHeadView } from '../../components/templates/BossProfitBody'
import { BossNoCharacters } from '../../components/templates/BossSchedulerBody'
import { ContentSchedulerBody } from '../../components/templates/ContentSchedulerBody'
import { useCharacterManageWindow } from '../../features/session/character-manage-window'
import { AccountActions } from '../inventory/account-actions'
import { CharacterManageWindowHost } from '../settings/app/character-manage-window-host'

// 창의 내용은 core 의 조회를 부른다. 여기서는 창이 서는지만 보므로 같은 이름의 빈 창으로 바꾼다.
jest.mock('../settings/app/characters-host', () => ({
  CharactersHost: ({ onClose }: { readonly onClose: () => void }) =>
    createElement('div', { role: 'dialog', 'aria-label': '캐릭터 관리' }, createElement('button', { type: 'button', onClick: onClose }, '창 닫기')),
}))
jest.mock('@maple-routine/core/features/schedule-sync/use-schedule-queries', () => ({
  useTrackedOcids: () => ['ocid-a'],
  useCharacterProfiles: () => ({ 'ocid-a': { name: '낮잠곰', level: 280, imageUrl: 'https://example.com/a.png', accessFlag: true } }),
}))
jest.mock('next/navigation', () => ({ usePathname: () => '/today' }))

const noop = () => {}

let host: HTMLDivElement
let root: Root

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

beforeEach(() => {
  act(() => useCharacterManageWindow.getState().close())
  window.history.replaceState(null, '', '/today')
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

/** 입구와 셸의 창 자리를 함께 그린다 */
function drawWithShell(entry: ReactElement) {
  act(() => root.render(createElement('div', null, entry, createElement(CharacterManageWindowHost))))
}

/** 이름이나 글자가 `label` 인 누를 것 */
function pressable(label: string): HTMLElement {
  const found = [...host.querySelectorAll<HTMLElement>('a, button')].find(
    (each) => each.getAttribute('aria-label') === label || each.textContent === label,
  )
  if (found === undefined) throw new Error(`${label} 이 없다`)
  return found
}

const managerOpen = () => host.querySelector('[role="dialog"][aria-label="캐릭터 관리"]') !== null

describe('캐릭터 관리 창의 입구', () => {
  it.each<[string, () => ReactElement, string]>([
    ['상단 바 얼굴', () => createElement(AccountActions), '캐릭터 관리'],
    [
      '컨텐츠 스케줄러의 캐릭터 선택하기',
      () => createElement(ContentSchedulerBody, { faq: null, caption: '', tab: 'daily', onSelectTab: noop, state: { kind: 'no-characters' } }),
      '캐릭터 선택하기',
    ],
    ['보스 스케줄러의 캐릭터 선택하기', () => createElement(BossNoCharacters), '캐릭터 선택하기'],
    [
      '보스 수입의 캐릭터 선택하러 가기',
      () => createElement(BossProfitBody, { faq: null, caption: '', head: {} as ProfitHeadView, state: { kind: 'no-characters' } }),
      '캐릭터 선택하러 가기',
    ],
  ])('%s 가 주소를 바꾸지 않고 보던 페이지 위에 창을 연다', (_, entryOf, label) => {
    drawWithShell(entryOf())
    expect(managerOpen()).toBe(false)

    act(() => pressable(label).click())

    expect(managerOpen()).toBe(true)
    expect(window.location.pathname + window.location.hash).toBe('/today')
  })

  // 안내 말풍선은 창 아래에 남으면 창을 닫은 뒤에도 떠 있어, 창을 열며 닫는다.
  it('조회 불가 안내의 캐릭터 관리로 이동이 안내를 닫고 창을 연다', () => {
    const closePopover = jest.fn()
    const anchor = { current: document.body }
    drawWithShell(
      createElement(CharacterIssuePopover, { issue: 'unavailable', anchor, anchorRect: document.body.getBoundingClientRect(), onClose: closePopover }),
    )

    act(() => pressable('캐릭터 관리로 이동').click())

    expect(managerOpen()).toBe(true)
    expect(closePopover).toHaveBeenCalled()
    expect(window.location.pathname + window.location.hash).toBe('/today')
  })

  it('창의 닫기는 창을 내린다', () => {
    drawWithShell(createElement(AccountActions))
    act(() => pressable('캐릭터 관리').click())

    act(() => pressable('창 닫기').click())

    expect(managerOpen()).toBe(false)
  })

  // 셸은 로그아웃하면 창의 자리를 내린다. 다음에 로그인한 사람에게 앞 사람이 연 창이 다시 서지 않게 한다.
  it('창의 자리가 내려가면 창을 닫는다', () => {
    drawWithShell(createElement(AccountActions))
    act(() => pressable('캐릭터 관리').click())

    act(() => root.render(createElement('div', null, createElement(AccountActions))))

    expect(useCharacterManageWindow.getState().open).toBe(false)
  })
})
