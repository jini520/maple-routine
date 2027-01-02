/**
 * @jest-environment jsdom
 */
/**
 * 캐릭터 관리 창과 온보딩 캐릭터 설정 창의 높이와 스크롤. 두 창은 같은 두 열 본문이다. 메이플 ID 를 바꿔 후보 수가 달라져도 창 높이가
 * 그대로이고, 두 칸이 따로 구르며, 메이플 ID 고르개가 어느 스크롤 상자에도 들지 않아 고르개 얼굴의 머리가 칸 위로 나오는지 본다. 후보가
 * 없는 칸의 문구와 점검 중에 얼굴이 빈 캐릭터의 문구도 본다.
 */
import type { CharacterManageController } from '@maple-routine/core/features/character-manage/use-character-manage'
import { MAINTENANCE_CHARACTER_TEXT } from '@maple-routine/core/features/nexon-maintenance/copy'
import { nexonMaintenanceReporter, resetNexonMaintenanceForTest } from '@maple-routine/core/features/nexon-maintenance/store'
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
  resetNexonMaintenanceForTest()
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

const draws = (over: Partial<CharacterManageController>) =>
  draw(<CharacterManageModal manage={{ ...LOADED, ...over }} faq={null} onSave={noop} onClose={noop} />).textContent

describe('후보 줄을 그릴 수 없는 때', () => {
  // 받아 둔 후보를 모두 고른 사용자가 새 캐릭터를 만들고 열면, 조회가 실패해도 `표시할 캐릭터가 없어요` 만 보였다.
  const PICKED_ALL = { candidates: [], selectableCount: 1 }

  it('받아 둔 후보를 모두 골랐어도 조회 중 · 실패를 먼저 말하고, 조회가 끝난 뒤에만 표시할 캐릭터가 없다고 한다', () => {
    expect(draws({ ...PICKED_ALL, isRosterLoading: true })).toContain('캐릭터 목록을 불러오고 있어요')

    const failed = draws({ ...PICKED_ALL, rosterError: { kind: 'network' } })
    expect(failed).toContain('캐릭터 목록을 불러오지 못했습니다')
    expect(failed).toContain('다시 시도')
    expect(failed).not.toContain('표시할 캐릭터가 없어요')

    expect(draws(PICKED_ALL)).toContain('표시할 캐릭터가 없어요')
  })

  it('보이는 후보가 있으면 실패해도 후보를 지우지 않고 목록이 최신이 아니라고만 한다', () => {
    const text = draws({ rosterError: { kind: 'network' } })
    expect(text).toContain('목록이 최신이 아닙니다')
    expect(text).toContain('세나')
  })
})

describe('점검 중에 얼굴이 빈 캐릭터', () => {
  const [known] = LOADED.selectedViews
  const FACE = 'https://example.invalid/a.png'

  it('선택된 캐릭터 머리 아래에 언제 채워지는지 적는다', () => {
    nexonMaintenanceReporter.maintenance('game', '/character/basic')
    expect(draws({})).toContain(MAINTENANCE_CHARACTER_TEXT)
  })

  // 조회 불가 캐릭터는 점검이 끝나도 얼굴이 채워지지 않는다.
  it('얼굴을 모두 알거나 조회 불가 캐릭터의 얼굴만 비었으면 적지 않는다', () => {
    nexonMaintenanceReporter.maintenance('game', '/character/basic')
    expect(draws({ selectedViews: [{ ...known!, imageUrl: FACE }] })).not.toContain(MAINTENANCE_CHARACTER_TEXT)
    expect(draws({ selectedViews: [{ ...known!, unavailable: true }] })).not.toContain(MAINTENANCE_CHARACTER_TEXT)
  })

  it('점검이 아니면 얼굴이 비어도 적지 않는다', () => {
    expect(draws({})).not.toContain(MAINTENANCE_CHARACTER_TEXT)
  })
})
