/**
 * @jest-environment jsdom
 */
// 웹 상단 바의 오른쪽 단추 · 로고와 2차 메뉴 칸의 커서 모양. 1차 · 2차 메뉴를 고르는 규칙은 `navigation/__tests__/menu.test.ts` 가 본다.
import { WORDMARK_GLYPHS } from '@maple-routine/tokens/splash-wordmark'
import { act, type ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { AccountActions } from '../../../app/inventory/account-actions'
import { WebFooter } from '../WebFooter'
import { WebTopBar, type WebTopBarProps } from '../WebTopBar'

jest.mock('@maple-routine/core/features/schedule-sync/use-schedule-queries', () => ({
  useTrackedOcids: () => ['ocid-a'],
  useCharacterProfiles: () => ({ 'ocid-a': { name: '낮잠곰', level: 280, imageUrl: 'https://example.com/a.png', accessFlag: true } }),
}))
jest.mock('next/navigation', () => ({ usePathname: () => '/today' }))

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
const face: ReactNode = <button type="button" aria-label="캐릭터 관리" />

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

describe('상단 바 로고', () => {
  // `/` 로 보내면 셸이 today 로 다시 보내기 전에 비로그인 홈이 한 번 그려진다.
  it('로그인하면 today 로, 비로그인은 비로그인 홈으로 간다', () => {
    render()
    expect(host.querySelector('a[aria-label="메이플 루틴 처음으로"]')?.getAttribute('href')).toBe('/today')

    render({ signedIn: false, pathname: '/' })
    expect(host.querySelector('a[aria-label="메이플 루틴 처음으로"]')?.getAttribute('href')).toBe('/')
  })
})

describe('상단 바 오른쪽', () => {
  // 인벤토리 가방이 있던 자리에 다크 모드 · 설정을 둔다. 얼굴은 캐릭터 관리로 가는 길이라 그대로다. 메뉴 단추는 폰 폭에서만 보인다.
  it('로그인하면 다크 모드 · 설정 · 얼굴 · 메뉴 차례이고 가방이 없다', () => {
    render()

    expect(rightSide()).toEqual(['다크 모드로 바꾸기', '설정', '캐릭터 관리', '메뉴 열기'])
    expect(host.querySelector('a[aria-label="설정"]')?.getAttribute('href')).toBe('/settings/app')
  })

  // 설정은 로그인해야 여는 페이지라 비로그인에게는 단추가 없다. 다크 모드는 로그인과 상관없다.
  it('비로그인은 다크 모드 · 로그인 · 메뉴다', () => {
    render({ signedIn: false, pathname: '/' })

    expect(rightSide()).toEqual(['다크 모드로 바꾸기', '로그인', '메뉴 열기'])
  })

  // 다크 모드만 먼저 세우면 읽은 뒤 붙는 단추에 밀려 옆으로 움직인다. 메뉴 단추는 맨 끝이라 앞에 단추가 붙어도 움직이지 않는다.
  it('저장된 로그인을 읽기 전에는 오른쪽에 메뉴 단추만 있다', () => {
    render({ restoring: true })

    expect(rightSide()).toEqual(['메뉴 열기'])
  })

  it('다크 모드 단추는 지금 테마의 반대를 이름으로 읽어 주고, 누르면 테마를 바꾼다', () => {
    const toggle = jest.fn()
    render({ theme: 'dark', onToggleTheme: toggle })

    const button = host.querySelector('button[aria-label="라이트 모드로 바꾸기"]') as HTMLButtonElement
    act(() => button.click())

    expect(toggle).toHaveBeenCalledTimes(1)
  })
})

/** Tailwind 클래스가 정한 폭 · 높이(px)와 둥근 정도. `size-N` 은 폭과 높이가 같다 */
function boxOf(element: Element) {
  const classes = (element.getAttribute('class') ?? '').split(/\s+/)
  const unit = (prefix: string) => {
    const found = classes.find((each) => each.startsWith(prefix))
    return found === undefined ? null : Number(found.slice(prefix.length)) * 4
  }
  const size = unit('size-')
  return { width: size ?? unit('w-'), height: size ?? unit('h-'), round: classes.includes('rounded-full') }
}

describe('상단 바 오른쪽 칸의 모양', () => {
  // 44 × 36 알약은 찌그러진 원으로 보인다. 칸이 모두 같은 원이어야 한 줄로 읽힌다.
  it('다크 모드 · 설정 · 메뉴 단추와 얼굴 칸이 모두 같은 지름의 원이다', () => {
    render({ accountActions: <AccountActions /> })

    const row = host.querySelector('header > div')?.lastElementChild
    const boxes = [...(row?.querySelectorAll(':scope > a, :scope > button') ?? [])].map(boxOf)

    expect(boxes).toHaveLength(4)
    for (const box of boxes) {
      expect(box.round).toBe(true)
      expect(box.width).not.toBeNull()
      expect(box.width).toBe(box.height)
      expect(box.width).toBe(boxes[0]?.width)
    }
  })

  // 얼굴이 원보다 크면 어깨가 원 밖으로 삐져 원과 얼굴이 따로 보인다. 머리만 원 위로 낸다.
  it('얼굴은 원과 같은 지름으로 그린다', () => {
    render({ accountActions: <AccountActions /> })

    const face = host.querySelector('button[aria-label="캐릭터 관리"]')
    const picture = face?.querySelector('span') as HTMLElement | null

    expect(picture?.style.width).toBe(`${boxOf(face as Element).width}px`)
    expect(picture?.style.height).toBe(`${boxOf(face as Element).height}px`)
  })

  // 캐릭터 그림은 바탕이 없는 그림이다. 얼굴 칸에 원 바탕을 깔면 캐릭터 뒤에 판이 하나 더 보인다.
  it('얼굴 칸은 바탕 없이 캐릭터만 그리고, 다크 모드 · 설정 · 메뉴만 원 바탕을 깐다', () => {
    render({ accountActions: <AccountActions /> })

    const row = host.querySelector('header > div')?.lastElementChild
    const fills = [...(row?.querySelectorAll(':scope > a, :scope > button') ?? [])].map((each) => [
      each.getAttribute('aria-label'),
      (each.getAttribute('class') ?? '').split(/\s+/).some((name) => /^(hover:)?bg-/.test(name)),
    ])

    expect(fills).toEqual([
      [expect.stringContaining('모드'), true],
      ['설정', true],
      ['캐릭터 관리', false],
      ['메뉴 열기', true],
    ])
  })
})

/** 로고 안의 글자 그림이 그리는 글자 패스. 띄어쓰기는 패스가 없다 */
function wordmarkPaths(logo: Element | null): string[] {
  return [...(logo?.querySelectorAll('svg path') ?? [])].map((each) => each.getAttribute('d') ?? '').filter((d) => WORDMARK_GLYPHS.some((glyph) => glyph.path === d))
}
const SPLASH_PATHS = WORDMARK_GLYPHS.filter((glyph) => glyph.path !== '').map((glyph) => glyph.path)

describe('로고', () => {
  // 앱 스플래시의 `메이플 루틴` 과 같은 서체다. 서체 파일을 싣지 않고 스플래시와 같은 글자 패스를 그린다.
  it('상단 바의 로고 글자는 스플래시와 같은 글자 패스를 그린 그림이고, 처음으로 가는 링크로 읽힌다', () => {
    render()

    const logo = host.querySelector('a[aria-label="메이플 루틴 처음으로"]')

    expect(wordmarkPaths(logo)).toEqual(SPLASH_PATHS)
    expect(logo?.textContent).toBe('')
  })

  it('footer 의 로고도 같은 글자 패스를 그리고 `메이플 루틴` 으로 읽힌다', () => {
    act(() => root.render(<WebFooter onOpenReleaseNotes={noop} />))

    const logo = host.querySelector('[role="img"][aria-label="메이플 루틴"]')

    expect(wordmarkPaths(logo)).toEqual(SPLASH_PATHS)
  })
})

describe('인벤토리', () => {
  // 구운 HTML 은 폭을 모른다. 자바스크립트로 가르면 첫 그림에 없는 칸이 한 번 보인다.
  it('2차 메뉴의 인벤토리는 1024 미만에만 보이게 CSS 로 가르고, 나머지 칸은 늘 보인다', () => {
    render({ pathname: '/profit' })

    const shown = [...host.querySelectorAll('nav[aria-label="수입·지출 메뉴"] a')].map((link) => {
      const classes = link.className.split(' ')
      return [link.textContent, classes.includes('hidden') ? '숨김' : '보임', classes.includes('mid:flex')]
    })
    expect(shown).toEqual([
      ['보스 수입', '보임', false],
      ['가계부', '보임', false],
      ['거래 내역', '보임', false],
      ['통계', '보임', false],
      ['인벤토리', '숨김', true],
    ])
    expect(rightSide()).not.toContain('인벤토리')
  })

  it('좁은 폭의 접는 줄에는 다른 칸처럼 보인다', () => {
    render({ pathname: '/inventory' })
    const fold = host.querySelector<HTMLButtonElement>('nav button[aria-expanded]')!
    expect(fold.textContent).toBe('수입·지출인벤토리')
    act(() => fold.click())
    const link = [...fold.closest('nav')!.querySelectorAll('a')].at(-1)!
    expect([link.textContent, link.getAttribute('href'), link.className.includes('hidden')]).toEqual(['인벤토리', '/inventory', false])
  })
})

describe('2차 메뉴 칸에 커서를 올림', () => {
  // 굵기와 밑줄은 고른 칸만 가져서, 커서를 올린 칸은 글자 색만 바뀌어도 고른 칸과 갈린다.
  it('고르지 않은 칸은 커서 · 초점에 글자만 accentInk 로 바뀌고, 고른 칸은 굵은 글자와 주황 밑줄 그대로다', () => {
    render({ pathname: '/profit' })

    const link = (label: string) => {
      const found = [...host.querySelectorAll('nav[aria-label="수입·지출 메뉴"] a')].find((each) => each.textContent === label)
      if (found === undefined) throw new Error(`${label} 칸이 없다`)
      return { text: found.className, underline: found.querySelector('span')?.className ?? '' }
    }
    expect(link('가계부').text).toContain('hover:text-accent-ink')
    expect(link('가계부').text).toContain('focus-visible:text-accent-ink')
    expect(link('가계부').text).not.toContain('font-bold')
    expect(link('가계부').underline).not.toContain('bg-')
    expect(link('보스 수입').text).toContain('font-bold')
    expect(link('보스 수입').underline).toContain('bg-accent')
  })
})

describe('좁은 폭의 2차 메뉴', () => {
  // 옆으로 미는 줄은 폭 390 에서 쓸 수 있는 폭이 358 이라 유틸리티 줄(418)의 끝이 잘렸다. 그래서 지금 페이지 한 줄로 접어 둔다.
  const fold = () => host.querySelector<HTMLButtonElement>('nav button[aria-expanded]')
  const foldLinks = () => [...(fold()?.closest('nav')?.querySelectorAll('a') ?? [])].map((link) => link.textContent)
  const secondRow = () => (host.querySelector('header > div:nth-child(2)')?.getAttribute('class') ?? '').split(/\s+/)

  it('묶음과 지금 페이지 한 줄로 접혀 있고, 누르면 하위 페이지를 모두 펴며 다시 누르면 접힌다', () => {
    render({ pathname: '/utility/maspi' })

    expect(fold()?.textContent).toBe('유틸리티MASPI')
    expect(fold()?.getAttribute('aria-expanded')).toBe('false')
    expect(foldLinks()).toEqual([])

    act(() => fold()?.click())
    expect(fold()?.getAttribute('aria-expanded')).toBe('true')
    expect(foldLinks()).toEqual(['MASPI', '판매 분배금 계산기', '주간 보스 수입 계산기'])

    act(() => fold()?.click())
    expect(fold()?.getAttribute('aria-expanded')).toBe('false')
    expect(foldLinks()).toEqual([])
  })

  it('펼친 하위 페이지를 누르면 접힌다', () => {
    render({ pathname: '/utility/maspi' })
    act(() => fold()?.click())

    const link = [...(fold()?.closest('nav')?.querySelectorAll('a') ?? [])].find((each) => each.textContent === 'MASPI')
    // 이 시험에는 Next 의 라우터가 없다. Ctrl 을 함께 누르면 `Link` 가 주소를 옮기지 않고 누름만 남는다.
    act(() => link?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true })))

    expect(fold()?.getAttribute('aria-expanded')).toBe('false')
  })

  it('다른 하위 페이지로 옮기면 접힌 채 그 페이지를 보인다', () => {
    render({ pathname: '/utility/maspi' })
    act(() => fold()?.click())
    render({ pathname: '/utility/item-split' })

    expect(fold()?.textContent).toBe('유틸리티판매 분배금 계산기')
    expect(fold()?.getAttribute('aria-expanded')).toBe('false')
  })

  // 접힌 줄에 묶음 이름만 서면 지금 페이지를 말해 주지 못한다. 스케줄러 · 수입·지출은 묶음의 첫 페이지가 하위 페이지다.
  it('고른 하위 페이지가 없는 유틸리티 홈에서는 줄을 두지 않고, 스케줄러 첫 페이지에는 줄이 선다', () => {
    render({ pathname: '/utility' })
    expect(secondRow()).toContain('phone:hidden')

    render({ pathname: '/appointments' })
    expect(secondRow()).not.toContain('phone:hidden')
    expect(fold()?.textContent).toBe('스케줄러파티 스케줄')
  })

  it('넓은 폭의 밑줄 메뉴는 좁은 폭에서 숨고, 접는 줄은 좁은 폭에서만 보인다', () => {
    render({ pathname: '/utility/maspi' })
    const navs = [...host.querySelectorAll('nav[aria-label="유틸리티 메뉴"]')].map((nav) => (nav.getAttribute('class') ?? '').split(/\s+/))

    expect(navs).toHaveLength(2)
    expect(navs[0]).toContain('phone:hidden')
    expect(navs[1]).toEqual(expect.arrayContaining(['hidden', 'phone:flex']))
  })
})
