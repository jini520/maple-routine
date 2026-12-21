/**
 * @jest-environment jsdom
 */
// 폰 폭 상단 바의 메뉴 서랍. 묶음과 하위 페이지를 모두 펴고 지금 자리를 표시하는지, 잠긴 묶음이 로그인 창을 여는지, 여러 길로 닫히는지 본다.
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { WEB_MENU } from '../../../navigation/menu'
import { MODAL_OPEN_ATTRIBUTE } from '../ModalFrame'
import { WebTopBar, type WebTopBarProps } from '../WebTopBar'

jest.mock('next/navigation', () => ({ usePathname: () => '/cashbook' }))

let host: HTMLDivElement
let root: Root

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

beforeEach(() => {
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

const noop = () => {}

function render(props: Partial<WebTopBarProps> = {}) {
  act(() =>
    root.render(<WebTopBar pathname="/cashbook" signedIn theme="light" onToggleTheme={noop} onSignInPress={noop} {...props} />),
  )
}

function openDrawer() {
  act(() => (host.querySelector('button[aria-label="메뉴 열기"]') as HTMLButtonElement).click())
}

const drawer = () => host.querySelector('[role="dialog"][aria-label="메뉴"]')

/** 서랍 목록의 묶음 이름과 그 아래 하위 페이지 이름 */
function listed(): string[][] {
  return [...(drawer()?.querySelectorAll('nav > ul > li') ?? [])].map((item) =>
    [...item.querySelectorAll(':scope > a, :scope > button, :scope > ul a')].map((each) => each.textContent ?? ''),
  )
}

describe('메뉴 서랍', () => {
  it('메뉴 단추를 누르면 서랍이 열려 묶음 다섯과 하위 페이지를 모두 편다', () => {
    render()
    expect(drawer()).toBeNull()

    openDrawer()

    expect(listed()).toEqual(WEB_MENU.map((group) => [group.label, ...group.subs.map((sub) => sub.label)]))
  })

  it('지금 묶음과 지금 페이지를 표시한다', () => {
    render()
    openDrawer()

    expect([...(drawer()?.querySelectorAll('[aria-current]') ?? [])].map((each) => [each.textContent, each.getAttribute('aria-current')])).toEqual([
      ['수입·지출', 'true'],
      ['가계부', 'page'],
    ])
  })

  // 잠긴 묶음은 기기에 쌓인 기록을 보는 묶음이라 로그인해야 열린다
  it('비로그인에게 잠긴 묶음은 하위 페이지를 펴지 않고, 누르면 서랍을 닫고 로그인 창을 연다', () => {
    const signIn = jest.fn()
    render({ signedIn: false, pathname: '/', onSignInPress: signIn })
    openDrawer()

    const locked = WEB_MENU.filter((group) => group.locked).map((group) => group.label)
    expect(listed().filter(([label]) => locked.includes(label ?? ''))).toEqual(locked.map((label) => [label]))

    act(() => (drawer()?.querySelector(`button[aria-label="${locked[0]} (로그인 필요)"]`) as HTMLButtonElement).click())

    expect(signIn).toHaveBeenCalledTimes(1)
    expect(drawer()).toBeNull()
  })

  it('서랍 머리의 닫기 단추로 닫힌다', () => {
    render()
    openDrawer()

    act(() => (drawer()?.querySelector('button[aria-label="메뉴 닫기"]') as HTMLButtonElement).click())

    expect(drawer()).toBeNull()
  })

  it('서랍 밖의 막을 누르면 닫히고, 서랍 안을 누르면 닫히지 않는다', () => {
    render()
    openDrawer()

    act(() => drawer()?.querySelector('nav')?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })))
    expect(drawer()).not.toBeNull()

    act(() => drawer()?.parentElement?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })))
    expect(drawer()).toBeNull()
  })

  it('Esc 로 닫힌다', () => {
    render()
    openDrawer()

    act(() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })))

    expect(drawer()).toBeNull()
  })

  it('다른 페이지로 옮기면 닫힌다', () => {
    render()
    openDrawer()

    render({ pathname: '/stats' })

    expect(drawer()).toBeNull()
  })

  // 서랍 안을 굴리다 끝에 닿으면 뒤 페이지가 따라 움직인다
  it('열려 있는 동안 뒤 페이지의 스크롤을 잠그고, 닫으면 푼다', () => {
    render()
    openDrawer()
    expect(document.documentElement.hasAttribute(MODAL_OPEN_ATTRIBUTE)).toBe(true)

    act(() => (drawer()?.querySelector('button[aria-label="메뉴 닫기"]') as HTMLButtonElement).click())
    expect(document.documentElement.hasAttribute(MODAL_OPEN_ATTRIBUTE)).toBe(false)
  })
})
