/**
 * @jest-environment jsdom
 */
/**
 * 메이플 ID 고르개의 목록. 줄이 상한 안에 들면 목록을 스크롤 상자로 만들지 않아 첫 줄 얼굴의 머리가 목록 밖으로 나오고, 넘칠 때만
 * 목록 안에서 굴리는지 본다. 스크롤 상자는 네 변을 모두 잘라 머리가 목록 끝에서 잘린다.
 */
import type { AccountSummaryView } from '@maple-routine/core/features/character-manage/derivations'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { AccountSelect } from '../AccountSelect'

const accounts: AccountSummaryView[] = [1, 2].map((n) => ({
  accountId: `maple-${n}`,
  representative: { ocid: `ocid-${n}`, name: `캐릭터${n}`, world: '스카니아', worldKey: 'scania', jobClass: '아델', level: 280 },
  characterCount: 3,
}))

/** jsdom 은 배치를 재지 않아, 목록이 줄을 다 담은 높이를 정해 준다 */
let listContentHeight = 0
const realScrollHeight = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollHeight')

let host: HTMLDivElement
let root: Root

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  Object.defineProperty(Element.prototype, 'scrollHeight', {
    configurable: true,
    get(this: Element) {
      return this.getAttribute('role') === 'listbox' ? listContentHeight : 0
    },
  })
})

afterAll(() => {
  if (realScrollHeight !== undefined) Object.defineProperty(Element.prototype, 'scrollHeight', realScrollHeight)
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

/** 목록 내용의 높이를 정하고 고르개를 눌러 펼친 목록 */
function openList(contentHeight: number): HTMLElement {
  listContentHeight = contentHeight
  act(() =>
    root.render(<AccountSelect accounts={accounts} selectedAccountId="maple-1" portraitByAccountId={{}} inactiveMapleIds={new Set()} onSelect={() => {}} />),
  )
  act(() => (host.querySelector('button[aria-haspopup="listbox"]') as HTMLButtonElement).click())
  const list = host.querySelector<HTMLElement>('[role="listbox"]')
  if (list === null) throw new Error('목록이 펼쳐지지 않았다')
  return list
}

describe('메이플 ID 목록', () => {
  it('줄이 상한 안에 들면 스크롤 상자가 아니어서 첫 줄의 머리가 목록 밖으로 나온다', () => {
    const list = openList(132)

    expect(list.className).not.toMatch(/overflow-/)
    expect(list.style.maxHeight).toBe('')
  })

  it('줄이 상한을 넘으면 상한 높이 안에서 굴린다', () => {
    const list = openList(400)

    expect(list.className).toContain('overflow-y-auto')
    expect(Number.parseFloat(list.style.maxHeight)).toBeLessThan(400)
  })
})
