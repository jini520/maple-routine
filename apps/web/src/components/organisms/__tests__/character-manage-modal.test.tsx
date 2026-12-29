/**
 * @jest-environment jsdom
 */
/**
 * 캐릭터 관리 창과 온보딩 캐릭터 설정 창의 높이와 스크롤. 두 창은 같은 두 열 본문이다. 메이플 ID 를 바꿔 후보 수가 달라져도 창 높이가
 * 그대로이고, 두 칸이 따로 구르며, 메이플 ID 고르개가 어느 스크롤 상자에도 들지 않아 고르개 얼굴의 머리가 칸 위로 나오는지 본다.
 */
import type { CharacterManageController } from '@maple-routine/core/features/character-manage/use-character-manage'
import { act, type ReactElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { CharacterManageModal } from '../CharacterManageModal'
import { CharacterSetupColumns } from '../CharacterSetupColumns'
import { OnboardingWindow } from '../OnboardingWindow'

const noop = () => {}

/** 고른 캐릭터 하나 · 후보 하나가 선 메이플 ID 하나의 캐릭터 관리 */
const LOADED: CharacterManageController = {
  accounts: [
    {
      accountId: 'maple-1',
      representative: { ocid: 'ocid-a', name: '아델', world: '스카니아', worldKey: 'scania', jobClass: '아델', level: 298 },
      characterCount: 2,
    },
  ],
  accountGroups: {},
  inactiveMapleIds: new Set(),
  deactivatedBySave: [],
  portraitByAccountId: {},
  selectedAccountId: 'maple-1',
  isAccountsLoading: false,
  accountsError: null,
  accountsCredentialType: 'key',
  selectedOcids: ['ocid-a'],
  selectedViews: [{ ocid: 'ocid-a', name: '아델', level: 298, jobClass: '아델', worldKey: 'scania', imageUrl: null, unavailable: false }],
  representativeOcid: 'ocid-a',
  candidates: [{ ocid: 'ocid-b', name: '세나', level: 270, imageUrl: null, worldKey: 'scania' }],
  selectableCount: 1,
  isRosterLoading: false,
  rosterError: null,
  isDirty: false,
  selectAccount: noop,
  addCharacter: noop,
  replaceSelection: noop,
  removeCharacter: noop,
  moveCharacter: noop,
  setRepresentative: noop,
  retryAccounts: noop,
  retryRoster: noop,
}

const manageWindow = () => <CharacterManageModal manage={LOADED} faq={null} onSave={noop} onClose={noop} />
const onboardingWindow = () => (
  <OnboardingWindow title="관리할 캐릭터를 선택해주세요" description="" onBack={noop} onOpenFaq={null} action={{ label: '계속하기', onClick: noop }}>
    <CharacterSetupColumns manage={LOADED} onBackToSignIn={noop} />
  </OnboardingWindow>
)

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

/** 창을 문서에 그린다 */
function draw(element: ReactElement): HTMLElement {
  act(() => root.render(element))
  const dialog = host.querySelector<HTMLElement>('[role="dialog"]')
  if (dialog === null) throw new Error('창이 없다')
  return dialog
}

/** 내용을 자르는 상자(스크롤 · 숨김) */
const CLIPS = /(?:^|\s)overflow-(?:[xy]-)?(?:auto|scroll|hidden|clip)(?:\s|$)/

/** 요소를 감싼 것 가운데 창 안에서 내용을 자르는 상자들 */
function clippingBoxes(element: Element, dialog: HTMLElement): Element[] {
  const boxes: Element[] = []
  for (let node = element.parentElement; node !== null && node !== dialog.parentElement; node = node.parentElement) {
    if (CLIPS.test(node.className)) boxes.push(node)
  }
  return boxes
}

describe('캐릭터 관리 창의 높이', () => {
  // 메이플 ID 를 바꿀 때마다 후보 수만큼 창이 늘고 줄던 것을 막는다. 같은 본문의 온보딩 창과 높이가 갈리면 두 창이 다르게 보인다.
  it('온보딩 캐릭터 설정 창과 같은 높이로 정해져 있다', () => {
    const heightOf = (dialog: HTMLElement) => /(?:^|\s)(h-\[\d+px\])(?:\s|$)/.exec(dialog.className)?.[1] ?? null

    const manage = heightOf(draw(manageWindow()))
    expect(manage).not.toBeNull()
    expect(manage).toBe(heightOf(draw(onboardingWindow())))
  })
})

describe.each([
  ['캐릭터 관리 창', manageWindow],
  ['온보딩 캐릭터 설정 창', onboardingWindow],
])('%s의 스크롤', (_, windowOf) => {
  // 스크롤 상자는 네 변을 모두 자른다. 고르개가 그 안에 들면 고르개 얼굴의 머리가 칸 위 끝에서 잘린다.
  it('메이플 ID 고르개는 어느 스크롤 상자에도 들지 않는다', () => {
    const dialog = draw(windowOf())
    const select = dialog.querySelector('button[aria-haspopup="listbox"]')

    expect(select).not.toBeNull()
    expect(clippingBoxes(select as Element, dialog)).toEqual([])
  })

  // 창 본문이 통째로 구르면 고르개도 함께 구르게 된다. 칸마다 굴려야 고르개를 스크롤 밖에 둘 수 있다.
  it('선택된 캐릭터와 캐릭터 추가가 각자의 스크롤 상자에서 구른다', () => {
    const dialog = draw(windowOf())
    const selectedRow = dialog.querySelector('button[aria-label="아델 순서 변경"]') as Element
    const candidateRow = dialog.querySelector('button[aria-label="세나 추가"]') as Element

    const selectedBoxes = clippingBoxes(selectedRow, dialog)
    const candidateBoxes = clippingBoxes(candidateRow, dialog)
    expect(selectedBoxes).toHaveLength(1)
    expect(candidateBoxes).toHaveLength(1)
    expect(selectedBoxes[0]).not.toBe(candidateBoxes[0])
  })
})
