/**
 * @jest-environment jsdom
 */
// 웹 상단 바의 오른쪽 단추와 2차 메뉴 끝의 인벤토리 알약. 1차 · 2차 메뉴를 고르는 규칙은 `navigation/__tests__/menu.test.ts` 가 본다.
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { WebTopBar, type WebTopBarProps } from '../WebTopBar'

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
const face: ReactNode = <a href="/settings/app#characters" aria-label="캐릭터 관리" />
const inventory: ReactNode = (
  <button type="button" aria-pressed={false}>
    인벤토리
  </button>
)

function render(props: Partial<WebTopBarProps> = {}) {
  act(() =>
    root.render(
      <WebTopBar
        pathname="/today"
        signedIn
        theme="light"
        onToggleTheme={noop}
        onSignInPress={noop}
        accountActions={face}
        inventoryButton={inventory}
        {...props}
      />,
    ),
  )
}

/** 첫 줄 오른쪽 자리의 단추 · 링크 이름. 이름은 읽어 주는 이름이고 없으면 글자다 */
function rightSide(): string[] {
  const row = host.querySelector('header > div')
  const right = row?.lastElementChild
  return [...(right?.querySelectorAll('a, button') ?? [])].map((each) => each.getAttribute('aria-label') ?? each.textContent ?? '')
}

/** 2차 메뉴 줄의 끝에 선 인벤토리 알약. 없으면 `null` */
function inventoryInSubMenu(): Element | null {
  const sub = host.querySelector('nav[aria-label$=" 메뉴"]:not([aria-label="메뉴"])')
  return [...(sub?.querySelectorAll('button') ?? [])].find((each) => each.textContent === '인벤토리') ?? null
}

function hoverGroup(label: string) {
  const item = [...host.querySelectorAll('nav[aria-label="메뉴"] li')].find((each) => each.textContent === label)
  if (item === undefined) throw new Error(`${label} 칸이 없다`)
  act(() => item.dispatchEvent(new MouseEvent('mouseover', { bubbles: true })))
}

describe('상단 바 오른쪽', () => {
  // 인벤토리 가방이 있던 자리에 다크 모드 · 설정을 둔다. 얼굴은 캐릭터 관리로 가는 길이라 그대로다.
  it('로그인하면 다크 모드 · 설정 · 얼굴 차례이고 가방이 없다', () => {
    render()

    expect(rightSide()).toEqual(['다크 모드로 바꾸기', '설정', '캐릭터 관리'])
    expect(host.querySelector('a[aria-label="설정"]')?.getAttribute('href')).toBe('/settings/app')
  })

  // 설정은 로그인해야 여는 페이지라 비로그인에게는 단추가 없다. 다크 모드는 로그인과 상관없다.
  it('비로그인은 다크 모드와 로그인뿐이다', () => {
    render({ signedIn: false, pathname: '/' })

    expect(rightSide()).toEqual(['다크 모드로 바꾸기', '로그인'])
  })

  // 다크 모드만 먼저 세우면 읽은 뒤 붙는 단추에 밀려 옆으로 움직인다.
  it('저장된 로그인을 읽기 전에는 오른쪽이 비어 있다', () => {
    render({ restoring: true })

    expect(rightSide()).toEqual([])
  })

  it('다크 모드 단추는 지금 테마의 반대를 이름으로 읽어 주고, 누르면 테마를 바꾼다', () => {
    const toggle = jest.fn()
    render({ theme: 'dark', onToggleTheme: toggle })

    const button = host.querySelector('button[aria-label="라이트 모드로 바꾸기"]') as HTMLButtonElement
    act(() => button.click())

    expect(toggle).toHaveBeenCalledTimes(1)
  })
})

describe('2차 메뉴 끝의 인벤토리', () => {
  it('수입·지출 페이지의 2차 메뉴 끝에 선다', () => {
    render({ pathname: '/profit' })

    const sub = host.querySelector('nav[aria-label="수입·지출 메뉴"]')
    expect(sub?.lastElementChild?.textContent).toBe('인벤토리')
  })

  it('다른 묶음의 2차 메뉴에는 없다', () => {
    render({ pathname: '/appointments' })

    expect(inventoryInSubMenu()).toBeNull()
  })

  // 창은 어느 페이지에서나 열 수 있어야 한다. 수입·지출에 커서를 올리면 그 묶음의 2차 메뉴가 펼쳐진다.
  it('수입·지출 밖의 페이지에서는 수입·지출에 커서를 올리면 선다', () => {
    render({ pathname: '/today' })
    expect(inventoryInSubMenu()).toBeNull()

    hoverGroup('수입·지출')
    expect(inventoryInSubMenu()).not.toBeNull()
  })

  // 비로그인에게 수입·지출은 잠긴 묶음이라 펼치지 않는다. 인벤토리도 로그인해야 쓰는 창이다.
  it('비로그인은 수입·지출에 커서를 올려도 없다', () => {
    render({ signedIn: false, pathname: '/' })

    hoverGroup('수입·지출')
    expect(inventoryInSubMenu()).toBeNull()
  })
})

describe('2차 메뉴 칸에 커서를 올림', () => {
  // 고른 칸의 주황 밑줄과 같은 자리라 누르면 무엇이 바뀌는지 미리 보인다. 고른 칸의 밑줄은 커서와 상관없다.
  it('고르지 않은 칸은 커서 · 초점에 흐린 밑줄이 서고, 고른 칸은 주황 밑줄 그대로다', () => {
    render({ pathname: '/profit' })

    const underline = (label: string) => {
      const link = [...host.querySelectorAll('nav[aria-label="수입·지출 메뉴"] a')].find((each) => each.textContent === label)
      return link?.querySelector('span')?.className ?? ''
    }
    expect(underline('가계부')).toContain('group-hover:bg-text-subtle')
    expect(underline('가계부')).toContain('group-focus-visible:bg-text-subtle')
    expect(underline('보스 수입')).toContain('bg-accent')
    expect(underline('보스 수입')).not.toContain('group-hover')
  })
})
