/**
 * @jest-environment jsdom
 */
/**
 * 웹 캐릭터 관리 창의 저장. 비활성화되는 메이플 ID 가 있을 때만 저장하기 전에 묻는지, 취소하면 저장하지 않고 고르던 창으로 돌아가는지,
 * 새 계정을 등록하고 왔을 때 그 메이플 ID 로 여는지 본다.
 */
import { DEACTIVATE_MAPLE_ID_COPY } from '@maple-routine/core/features/character-manage/copy'
import { summarizeAccount } from '@maple-routine/core/features/character-manage/derivations'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { CharactersHost } from '../characters-host'

const mockUseCharacterManage = jest.fn()
const mockSave = jest.fn()

jest.mock('@maple-routine/core/features/character-manage/use-character-manage', () => ({
  useCharacterManage: (mapleId: string | null) => mockUseCharacterManage(mapleId),
}))
jest.mock('@maple-routine/core/features/schedule-sync/save-tracked', () => ({ saveTrackedCharacters: (ocids: string[]) => mockSave(ocids) }))
jest.mock('@maple-routine/core/features/auth/use-api-key-notice', () => ({ useApiKeyNotice: () => {} }))
jest.mock('@maple-routine/core/features/faq/use-faq-sheet', () => ({ useFaqSheet: () => null }))
jest.mock('@maple-routine/core/features/mvp-grade/flow-store', () => ({
  useMvpAskStore: { getState: () => ({ evaluate: () => Promise.resolve() }) },
}))
jest.mock('@maple-routine/core/features/character-selection/store', () => ({
  useCharacterSelectionStore: { getState: () => ({ setRepresentative: () => Promise.resolve() }) },
}))
jest.mock('../../../../components/organisms/CharacterManageModal', () => ({
  CharacterManageModal: ({ onSave }: { onSave: () => void }) => (
    <button type="button" onClick={onSave}>
      캐릭터 저장
    </button>
  ),
}))

const SECOND = summarizeAccount({
  accountId: '메이플ID-2',
  characters: [{ ocid: 'ocid-b', name: '청묘', world: '루나', worldKey: 'luna', jobClass: '아델', level: 275 }],
})

let host: HTMLDivElement
let root: Root
const onClose = jest.fn()

const manageOf = (deactivatedBySave: readonly string[]) => ({
  accounts: [SECOND],
  portraitByAccountId: {},
  rosterError: null,
  accountsError: null,
  selectedOcids: ['ocid-a'],
  representativeOcid: 'ocid-a',
  deactivatedBySave,
})

const render = (mapleId: string | null = null) => act(() => root.render(<CharactersHost mapleId={mapleId} onClose={onClose} />))
const press = (label: string) =>
  act(async () => {
    const button = [...document.querySelectorAll('button')].find((one) => one.textContent === label || one.getAttribute('aria-label') === label)
    if (button === undefined) throw new Error(`${label} 버튼이 없다`)
    button.click()
  })

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

beforeEach(() => {
  jest.clearAllMocks()
  mockSave.mockResolvedValue(undefined)
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

describe('캐릭터 관리 저장', () => {
  it('비활성화되는 메이플 ID 가 없으면 묻지 않고 저장한다', async () => {
    mockUseCharacterManage.mockReturnValue(manageOf([]))
    render()
    await press('캐릭터 저장')

    expect(mockSave).toHaveBeenCalledWith(['ocid-a'])
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('비활성화되는 메이플 ID 가 있으면 그 줄을 보이며 묻고, 확인해야 저장한다', async () => {
    mockUseCharacterManage.mockReturnValue(manageOf(['메이플ID-2']))
    render()
    await press('캐릭터 저장')

    expect(mockSave).not.toHaveBeenCalled()
    expect(document.body.textContent).toContain(DEACTIVATE_MAPLE_ID_COPY.title)
    expect(document.body.textContent).toContain('청묘')

    await press(DEACTIVATE_MAPLE_ID_COPY.action)
    expect(mockSave).toHaveBeenCalledWith(['ocid-a'])
  })

  it('확인 창을 닫으면 저장하지 않고 고르던 창이 남는다', async () => {
    mockUseCharacterManage.mockReturnValue(manageOf(['메이플ID-2']))
    render()
    await press('캐릭터 저장')
    await press('닫기')

    expect(mockSave).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
    expect(document.body.textContent).not.toContain(DEACTIVATE_MAPLE_ID_COPY.title)
    expect(document.body.textContent).toContain('캐릭터 저장')
  })

  it('새 계정을 등록하고 오면 그 메이플 ID 로 연다', () => {
    mockUseCharacterManage.mockReturnValue(manageOf([]))
    render('메이플ID-2')
    expect(mockUseCharacterManage).toHaveBeenCalledWith('메이플ID-2')
  })
})
