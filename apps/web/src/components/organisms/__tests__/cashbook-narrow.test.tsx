/**
 * @jest-environment jsdom
 */
// 좁음 · 중간 폭의 웹 가계부. 제목 줄 밖으로 내려간 기간과 떠 있는 ＋, 날짜 아래에 서는 달력 금액, 좁은 폭에서 수입과 지출이 섞인 한 목록,
// 가운데 창으로 남는 기록 창과 그 뒤로 가기를 본다. 넓은 폭은 `cashbook.test.tsx` 와 `cashbook-modal.test.tsx` 가 본다.
import type { DayRecord } from '@maple-routine/core/features/cashbook/records'
import { MAINTENANCE_PICK_TEXT } from '@maple-routine/core/features/nexon-maintenance/copy'
import { nexonMaintenanceReporter, resetNexonMaintenanceForTest } from '@maple-routine/core/features/nexon-maintenance/store'
import { getCurrentKstDateKey } from '@maple-routine/core/lib/scheduler/reset-clock'
import type { IncomeRecord } from '@maple-routine/core/storage/income'
import type { SpendRecord } from '@maple-routine/core/storage/spend'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { CashbookHost } from '../../../app/cashbook/cashbook-host'
import type { FrameKind } from '../../../frame/frame-boot'
import { FrameScope } from '../../../frame/use-frame'

jest.mock('next/navigation', () => ({ usePathname: () => '/cashbook' }))
jest.mock('../../../app/web-shell', () => ({ useWebSession: () => ({ access: 'ready' }) }))
jest.mock('../../../app/ledger-loading', () => ({ LedgerLoading: () => null }))
jest.mock('@maple-routine/core/features/faq/use-faq-sheet', () => ({ useFaqSheet: () => null }))
jest.mock('@maple-routine/core/features/settlement/query', () => ({ useSettlementBanner: () => ({ visible: mockSettling, dismiss: async () => {} }) }))
jest.mock('@maple-routine/core/features/ledger/LedgerDataProvider', () => ({
  LedgerDataProvider: ({ children }: { children: React.ReactNode }) => children,
}))
jest.mock('@maple-routine/core/features/ledger/useLedgerRecords', () => ({ useLedgerRecords: () => ({ state: mockRecordState, retry: () => {} }) }))
jest.mock('@maple-routine/core/features/server-sync/scope', () => ({ useRecordGroupReceived: () => true }))
jest.mock('@maple-routine/core/features/refresh/freshness', () => ({ useRealtimeFetchedAt: () => null }))
jest.mock('@maple-routine/core/features/query/reset-timer', () => ({ useResetBoundaryTick: () => {} }))
jest.mock('@maple-routine/core/features/cashbook/ledger-query', () => ({ useLedgerDays: () => ({ days: null, isFetching: false }) }))
jest.mock('@maple-routine/core/features/cashbook/use-month-days', () => ({
  useMonthDays: () => ({ amounts: mockAmounts, recordsOn: () => mockDay, has: () => true }),
}))
jest.mock('@maple-routine/core/features/cashbook/account-names', () => ({ loadSheetAccounts: async () => [] }))
jest.mock('@maple-routine/core/features/cashbook/record-actions', () => ({
  saveIncomeRecord: async () => {},
  saveIncomeRecords: async () => {},
  saveSpendRecord: async () => {},
  saveRecordEdit: () => mockSave(),
  removeManualRecord: async () => {},
}))
jest.mock('@maple-routine/core/features/cashbook/records', () => ({
  ...jest.requireActual<object>('@maple-routine/core/features/cashbook/records'),
  loadLastPointRate: async () => null,
  loadLastHunts: async () => ({}),
  loadTypedMesoRates: async () => ({}),
  loadLastBossIncomeTransfers: async () => ({}),
  loadLastEpicDungeonRewards: async () => ({}),
  loadHexaStorageChecks: async () => ({ useStorage: false, storageAsSpend: false }),
}))

jest.mock('@maple-routine/core/features/cashbook/use-tracked-characters', () => ({ useTrackedCharacters: () => mockCharacters }))

const TODAY = getCurrentKstDateKey(new Date())
const mockAmounts = { [TODAY]: { incomeMeso: 300_000_000, expenseMeso: 100_000_000 } }
let mockDay: readonly DayRecord[] = []
let mockSettling = false
let mockRecordState: 'ready' | 'failed' = 'ready'
const ADEL = { ocid: 'ocid-adel', name: '아델', level: 285, worldKey: 'scania' }
let mockCharacters = [ADEL]
let mockSave: () => Promise<void> = async () => {}

function income(id: string, recordedAt: string): DayRecord {
  const record: IncomeRecord = {
    id,
    recordedAt,
    ocid: 'ocid-adel',
    earnedOn: TODAY,
    category: 'etc',
    item: '이벤트 보상',
    itemKey: null,
    mesoAmount: 300_000_000,
    pointAmount: null,
    pointPer100mMeso: null,
    cashAmount: null,
    quantity: null,
    itemKind: null,
    saleFeePercent: null,
    saleFeeMeso: null,
    saleFeeAuto: false,
    hunt: null,
  }
  return { kind: 'income', characterName: '아델', record }
}

function spend(id: string, recordedAt: string, item: string): DayRecord {
  const record: SpendRecord = {
    id,
    recordedAt,
    ocid: 'ocid-adel',
    spentOn: TODAY,
    category: 'etc',
    item,
    itemKey: null,
    formItemKeys: null,
    itemKind: null,
    levelFrom: null,
    levelTo: null,
    quantity: null,
    mesoAmount: 100_000_000,
    tariffMeso: null,
    pointAmount: null,
    pointPer100mMeso: null,
    mesoMarketFeePercent: null,
    cashAmount: null,
    hexa: null,
  }
  return { kind: 'spend', characterName: '아델', record }
}

let container: HTMLDivElement
let root: Root

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  const observer = class {
    observe() {}
    disconnect() {}
  }
  ;(globalThis as { ResizeObserver?: unknown }).ResizeObserver = observer
  ;(globalThis as { IntersectionObserver?: unknown }).IntersectionObserver = observer
})

beforeEach(() => {
  resetNexonMaintenanceForTest()
  mockSettling = false
  mockRecordState = 'ready'
  mockCharacters = [ADEL]
  window.history.replaceState({ at: 'cashbook' }, '', '/cashbook')
  mockDay = [income('in-1', `${TODAY}T01:00:00Z`)]
  mockSave = async () => {}
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const show = (frame: FrameKind) =>
  act(async () =>
    root.render(
      <FrameScope value={frame}>
        <CashbookHost />
      </FrameScope>,
    ),
  )
const dialog = () => container.querySelector('[role="dialog"][aria-modal="true"]')
const buttons = (name: string) =>
  [...container.querySelectorAll<HTMLButtonElement>('button')].filter((one) => one.getAttribute('aria-label') === name || one.textContent === name)
function button(name: string): HTMLButtonElement {
  const [found] = buttons(name)
  if (found === undefined) throw new Error(`${name} 단추가 없다`)
  return found
}
const press = (name: string) => act(async () => button(name).click())
async function openAdd(kind: '수입' | '지출'): Promise<void> {
  await press('기록 추가')
  await act(async () => [...container.querySelectorAll<HTMLButtonElement>('[role="menuitem"]')].find((one) => one.textContent?.startsWith(kind))!.click())
}
const nextPop = () => new Promise<void>((resolve) => window.addEventListener('popstate', () => resolve(), { once: true }))
async function goBack(): Promise<void> {
  const popped = nextPop()
  await act(async () => {
    window.history.back()
    await popped
  })
}
async function pressAndRelease(name: string): Promise<void> {
  const popped = nextPop()
  await act(async () => {
    button(name).click()
    await popped
  })
}
const pageEntries = () => (window.history.state as { mapleClosablePage?: number }).mapleClosablePage ?? 0
const title = () => container.querySelector('h1')!
const today = () => container.querySelector<HTMLElement>(`[data-calendar-day="${TODAY}"]`)!

describe('넥슨 점검 · 결산', () => {
  it('결산 띠와 점검 띠가 제목 위에 선다', async () => {
    mockSettling = true
    nexonMaintenanceReporter.maintenance('game', '/character/basic')
    await show('phone')
    const settlement = button('결산 안내 닫기')
    const maintenance = button('점검 안내 닫기')
    expect(settlement.compareDocumentPosition(maintenance)).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
    expect(maintenance.compareDocumentPosition(title())).toBe(Node.DOCUMENT_POSITION_FOLLOWING)
  })

  /** 기타 수입을 새로 여는 창의 캐릭터 칸 */
  async function characterField(): Promise<HTMLButtonElement> {
    await openAdd('수입')
    await act(async () => container.querySelector<HTMLButtonElement>('[data-cashbook-category="etc"]')!.click())
    return button('캐릭터 고르기')
  }

  it('점검 중이라 고를 캐릭터가 하나도 없으면 캐릭터 칸이 잠기고 언제 고를 수 있는지 적는다', async () => {
    mockCharacters = []
    nexonMaintenanceReporter.maintenance('game', '/character/basic')
    await show('wide')
    const field = await characterField()
    expect(field.textContent).toContain(MAINTENANCE_PICK_TEXT)
    expect(field.disabled).toBe(true)
  })

  it.each([
    ['점검 중이어도 고를 캐릭터가 있으면', true, [ADEL]],
    ['고를 캐릭터가 없어도 점검이 아니면', false, []],
  ])('%s 캐릭터 칸은 그대로다', async (_, maintenance, characters) => {
    mockCharacters = characters
    if (maintenance) nexonMaintenanceReporter.maintenance('game', '/character/basic')
    await show('wide')
    const field = await characterField()
    expect(field.textContent).toContain('캐릭터 선택')
    expect(field.disabled).toBe(false)
  })
})

describe('제목 줄', () => {
  it('두 폭 모두 제목 줄에는 `주간 · 월간` 만 있다. 기간은 아래 줄로 내려가고, 기록은 처음부터 떠 있는 ＋ 로 더한다', async () => {
    for (const frame of ['phone', 'mid'] as const) {
      await show(frame)
      const line = title().closest(':has([role="radiogroup"])')!
      expect(line.contains(button('기록 추가'))).toBe(false)
      expect(line.contains(button('이전 주'))).toBe(false)
      expect(buttons('기록 추가')).toHaveLength(1)
      expect(button('기록 추가').closest('[data-fab]')).not.toBeNull()
    }
  })

  it('넓은 폭은 제목 줄에서 기록을 더하고, 떠 있는 ＋ 는 제목 줄이 안 보일 때만 선다', async () => {
    await show('wide')
    expect(title().closest(':has([role="radiogroup"])')!.contains(button('기록 추가'))).toBe(true)
    expect(container.querySelector('[data-fab]')).toBeNull()
  })

  // 전 기간의 조각 보유량을 모르는 채 적으면 안 된다. 넓은 폭도 같은 때 숨긴다.
  it('기록을 받지 못했으면 떠 있는 ＋ 도 없다', async () => {
    mockRecordState = 'failed'
    await show('phone')
    expect(buttons('기록 추가')).toHaveLength(0)
  })
})

describe('달력', () => {
  // 넓은 폭은 날짜 원 오른쪽에 금액을 둔다. 칸이 좁으면 그 자리가 없어 금액이 잘린다.
  it('좁음 · 중간 폭은 금액이 날짜 아래에 칸 폭으로 선다', async () => {
    for (const frame of ['phone', 'mid'] as const) {
      await show(frame)
      expect(today().className).toContain('flex-col')
      expect(today().textContent).toContain('+3억')
      expect(today().textContent).toContain('−1억')
    }
  })
})

describe('고른 날', () => {
  const rows = () => [...container.querySelectorAll('[data-ledger-row]')].map((row) => (row.textContent?.includes('이벤트 보상') === true ? '수입' : '지출'))

  it('좁은 폭은 수입과 지출이 앱의 차례로 섞인 한 목록이고, 위에 그날 합계가 한 줄로 선다', async () => {
    mockDay = [
      spend('out-1', `${TODAY}T03:00:00Z`, '첫 지출'),
      income('in-1', `${TODAY}T02:00:00Z`),
      { ...spend('out-2', `${TODAY}T01:00:00Z`, '다른 지출'), characterName: '세나', record: { ...(spend('out-2', `${TODAY}T01:00:00Z`, '다른 지출') as { record: SpendRecord }).record, ocid: 'ocid-sena' } } as DayRecord,
    ]
    await show('phone')
    expect(container.querySelector('section[aria-label="수입"]')).toBeNull()
    expect(rows()).toEqual(['지출', '수입', '지출'])
    const total = container.querySelector('[data-day-total]')
    expect(total?.textContent).toBe('수입+3억지출−2억')

    await show('mid')
    expect(container.querySelector('[data-day-total]')).toBeNull()
    expect(container.querySelectorAll('section[aria-label="수입"], section[aria-label="지출"]')).toHaveLength(2)
  })

  // 두 열은 한쪽만 비어도 자리를 지키려고 열마다 안내를 둔다. 한 목록에는 지킬 자리가 없다.
  it('좁은 폭에서 기록이 없는 날은 빈 안내 하나만 서고 합계 줄이 없다', async () => {
    mockDay = []
    await show('phone')
    expect(container.textContent?.match(/기록이 없어요/g)).toHaveLength(1)
    expect(container.querySelector('[data-day-total]')).toBeNull()
  })
})

describe('빈 안내', () => {
  // 1024 미만에는 `＋ 기록 추가` 라는 버튼이 없다.
  it.each([
    ['phone', '아래 ＋ 를 눌러 적어 보세요'],
    ['mid', '아래 ＋ 를 눌러 적어 보세요'],
    ['wide', '‘＋ 기록 추가’ 를 눌러 적어 보세요'],
  ] as const)('%s 는 그 폭에 있는 버튼을 가리킨다', async (frame, hint) => {
    mockDay = []
    await show(frame)
    expect(container.textContent).toContain(hint)
  })
})

describe('기록 창', () => {
  // 폰에서 뒤로 가기가 창을 두고 페이지를 떠나면, 넣던 기록과 보던 날을 함께 잃는다.
  it('좁은 폭의 뒤로 가기는 창만 닫고 가계부에 남는다. 분류를 고른 뒤에도 같다', async () => {
    await show('phone')
    await openAdd('수입')
    expect(dialog()?.textContent).toContain('수입 추가')
    expect(title().textContent).toBe('가계부')
    expect(pageEntries()).toBe(1)
    await goBack()
    expect(dialog()).toBeNull()

    await openAdd('수입')
    await press('아이템 판매')
    expect(pageEntries()).toBe(1)
    await goBack()
    expect(dialog()).toBeNull()
    expect(title().textContent).toBe('가계부')
    expect(window.history.state).toEqual({ at: 'cashbook' })
  })

  it('고치기 창도 같고, 닫기로 닫으면 더한 방문 기록을 걷는다', async () => {
    await show('phone')
    await press('아델 · 기타 이벤트 보상 고치기')
    expect(buttons('수정')).toHaveLength(1)
    expect(pageEntries()).toBe(1)
    await pressAndRelease('닫기')
    expect(dialog()).toBeNull()
    expect(window.history.state).toEqual({ at: 'cashbook' })
  })

  // 폰에서는 저장을 누르고 곧바로 뒤로 가기를 누르기 쉽다.
  it('저장하는 동안 닫고 다른 창을 열면, 저장이 끝나도 새 창이 남는다', async () => {
    let finish = () => {}
    mockSave = () => new Promise<void>((resolve) => (finish = resolve))
    await show('phone')
    await press('아델 · 기타 이벤트 보상 고치기')
    await press('수정')
    await goBack()
    await openAdd('지출')
    await act(async () => finish())
    expect(dialog()?.textContent).toContain('지출 추가')
  })

  it('중간 · 넓은 폭의 창은 방문 기록을 더하지 않는다', async () => {
    for (const frame of ['mid', 'wide'] as const) {
      await show(frame)
      await openAdd('지출')
      expect(pageEntries()).toBe(0)
      await press('닫기')
    }
  })

  // 폰을 가로로 돌리면 폭 구간이 바뀐다.
  it('연 뒤 폭이 바뀌어도 고른 분류가 남고, 더한 방문 기록은 닫을 때 걷는다', async () => {
    await show('phone')
    await openAdd('수입')
    await press('아이템 판매')
    await show('mid')
    expect(dialog()?.textContent).toContain('아이템 판매')
    expect(buttons('분류 다시 고르기')).toHaveLength(1)
    await pressAndRelease('닫기')
    expect(window.history.state).toEqual({ at: 'cashbook' })
  })
})
