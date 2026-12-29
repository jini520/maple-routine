/**
 * @jest-environment jsdom
 */
// 웹의 아이템 가격 입력(이어 넣기 창 · 한 건 창)이 서버 답을 기다리는 꼴. 누른 버튼에 스피너를 그리고, 그동안 다른 버튼과 닫기를 잠그며,
// 받은 뒤에 다음 건으로 가거나 닫는다. 받지 않으면 친 값을 든 채 남는다.
import type { DropPriceEntry } from '@maple-routine/core/features/boss-profit/drop-price-store'
import { ManualSaveError } from '@maple-routine/core/features/manual-save/run'
import { useToastStore } from '@maple-routine/core/features/toast/store'
import type { BossDropRecord } from '@maple-routine/core/storage/boss-drops'
import type { RecordedDrop } from '@maple-routine/core/types/drops'
import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { DropPriceEntryModal } from '../DropPriceEntryModal'
import { DropPriceModal, type DropPriceSource, type PriceChain } from '../DropPriceModal'

jest.mock('@maple-routine/core/features/faq/use-faq-sheet', () => ({ useFaqSheet: () => null }))
jest.mock('@maple-routine/core/features/mvp-grade/store', () => ({ useMvpGradeContext: () => null, autoFeeFrom: () => null }))
jest.mock('@maple-routine/core/features/boss-profit/drop-price-store', () => ({
  loadDropPriceEntry: jest.fn(),
  saveDropPriceOf: jest.fn(),
  excludeDropPriceOf: jest.fn(),
}))

const store = jest.requireMock('@maple-routine/core/features/boss-profit/drop-price-store') as Record<string, jest.Mock>

let host: HTMLDivElement
let root: Root

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})
beforeEach(() => {
  host = document.createElement('div')
  document.body.append(host)
  root = createRoot(host)
  useToastStore.setState({ toasts: [], queue: [] })
  for (const mock of Object.values(store)) mock.mockReset()
})
afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

function button(name: string): HTMLButtonElement {
  const found = [...document.body.querySelectorAll('button')].find((one) => one.getAttribute('aria-label') === name || one.textContent === name)
  if (found === undefined) throw new Error(`${name} 단추가 없다`)
  return found
}
const press = (name: string) => act(async () => button(name).click())
const toasts = (): string[] => useToastStore.getState().toasts.map((toast) => toast.message)

/** 값 칸에 친다. React 는 값 설정기를 가로채므로 원래 설정기로 넣고 input 이벤트를 낸다 */
async function type(value: string): Promise<void> {
  const field = document.body.querySelector<HTMLInputElement>('input[inputmode="decimal"], input[inputmode="numeric"]')
  if (field === null) throw new Error('값 칸이 없다')
  const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
  await act(async () => {
    setter?.call(field, value)
    field.dispatchEvent(new Event('input', { bubbles: true }))
  })
}

/** 풀 때까지 끝나지 않는 저장 */
function held(): { run: jest.Mock; release: () => Promise<void>; fail: (error: Error) => Promise<void> } {
  let release: () => void = () => undefined
  let fail: (error: Error) => void = () => undefined
  const run = jest.fn(
    () =>
      new Promise<void>((resolve, reject) => {
        release = resolve
        fail = reject
      }),
  )
  return { run, release: () => act(async () => release()), fail: (error) => act(async () => fail(error)) }
}

const SHARE = { mode: 'even' as const, partySize: 1, myShare: 1, sharesTotal: 1 }
const drop = (itemKey: string, itemName: string): RecordedDrop => ({ dropRecordId: itemKey, category: 'equipment', itemKey, itemName, quantity: 1 })
function entry(id: string, item: RecordedDrop): DropPriceEntry {
  return { id, ocid: 'ocid-adel', bossKey: 'gloom', bossName: '더스크', difficulty: 'chaos', periodKey: '2026-09-10', dropIndex: 0, drop: item, defaultShare: SHARE }
}
const ITEMS = [entry('a', drop('giant_terror', '거대한 공포')), entry('b', drop('estella_earring', '에스텔라 이어링'))]

describe('이어 넣기 창', () => {
  function Chain({ source, onClose }: { readonly source: DropPriceSource; readonly onClose: () => void }) {
    const [chain, setChain] = useState<PriceChain | null>({ items: ITEMS, index: 0, edits: new Map(), seq: 1 })
    return <DropPriceModal periodKey="2026-09-10" source={source} chain={chain} onChangeChain={setChain} onClose={onClose} />
  }
  function open(overrides: Partial<DropPriceSource>, onClose = jest.fn()): jest.Mock {
    const source: DropPriceSource = {
      status: 'ready',
      periodKey: '2026-09-10',
      groups: [{ ocid: 'ocid-adel', characterName: '아델', imageUrl: null, entries: ITEMS }],
      load: async () => {},
      savePrice: async () => {},
      excludePrice: async () => {},
      gradeContext: null,
      ...overrides,
    }
    act(() => root.render(<Chain source={source} onClose={onClose} />))
    return onClose
  }

  // 답이 오기 전에 넘어가면 못 쓴 건을 지나치고, 닫히면 실패 문구가 무엇에 대한 것인지 알 수 없다.
  it('확인은 답이 올 때까지 스피너를 그리고 다른 버튼과 닫기를 잠그며, 받은 뒤에 다음 건으로 간다', async () => {
    const save = held()
    open({ savePrice: save.run })
    await type('100000000')

    await press('저장 후 다음(2/2)')

    expect(button('저장 후 다음(2/2)').getAttribute('aria-busy')).toBe('true')
    expect(button('기록 안함').disabled).toBe(true)
    expect(button('닫기').disabled).toBe(true)
    expect(document.body.textContent).toContain('거대한 공포')

    await save.release()

    expect(document.body.textContent).toContain('에스텔라 이어링')
    expect(button('닫기').disabled).toBe(false)
  })

  it('서버가 받지 않으면 그 건에 친 값을 든 채 남고 알린다', async () => {
    open({ savePrice: async () => Promise.reject(new ManualSaveError('failed')) })
    await type('100000000')

    await press('저장 후 다음(2/2)')

    expect(document.body.textContent).toContain('거대한 공포')
    expect(document.body.querySelector<HTMLInputElement>('input[inputmode="decimal"], input[inputmode="numeric"]')?.value).toBe('100,000,000')
    expect(button('저장 후 다음(2/2)').getAttribute('aria-busy')).toBe('false')
    expect(toasts()).toEqual(['가격을 저장하지 못했습니다'])
  })

  // 다시 눌러도 같은 답이다. 문구는 저장이 이미 띄웠다.
  it('다른 기기 때문에 거절되면 문구 없이 목록으로 돌아간다', async () => {
    open({ savePrice: async () => Promise.reject(new ManualSaveError('rejected', 'record_deleted')) })
    await type('100000000')

    await press('저장 후 다음(2/2)')

    expect(document.body.textContent).toContain('이어서 입력')
    expect(toasts()).toEqual([])
  })

  it('`기록 안함` 은 답이 올 때까지 그 버튼에 스피너를 그린다', async () => {
    const save = held()
    open({ excludePrice: save.run })

    await press('기록 안함')

    expect(button('기록 안함').getAttribute('aria-busy')).toBe('true')
    expect(button('다음(2/2)').disabled).toBe(true)

    await save.release()

    expect(document.body.textContent).toContain('에스텔라 이어링')
  })
})

describe('한 건 창', () => {
  const RECORD = { dropRecordId: 'drop-1', ocid: 'ocid-adel', itemKey: 'giant_terror', category: 'equipment', quantity: 1 } as BossDropRecord

  async function open(): Promise<jest.Mock> {
    store.loadDropPriceEntry!.mockResolvedValue(ITEMS[0])
    const onClose = jest.fn()
    await act(async () => root.render(<DropPriceEntryModal drop={RECORD} characterName="아델" onClose={onClose} />))
    await type('100000000')
    return onClose
  }

  it('확인은 답이 올 때까지 스피너를 그리고 닫기를 잠그며, 받은 뒤에 닫는다', async () => {
    const save = held()
    store.saveDropPriceOf!.mockImplementation(save.run)
    const onClose = await open()

    await press('완료')

    expect(button('완료').getAttribute('aria-busy')).toBe('true')
    expect(button('닫기').disabled).toBe(true)
    await act(async () => document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })))
    expect(onClose).not.toHaveBeenCalled()

    await save.release()

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('서버가 받지 않으면 창을 연 채로 두고 알린다', async () => {
    store.saveDropPriceOf!.mockRejectedValue(new ManualSaveError('failed'))
    const onClose = await open()

    await press('완료')

    expect(onClose).not.toHaveBeenCalled()
    expect(toasts()).toEqual(['가격을 저장하지 못했습니다'])
  })

  it('다른 기기 때문에 거절되면 문구 없이 닫는다', async () => {
    store.saveDropPriceOf!.mockRejectedValue(new ManualSaveError('rejected', 'record_deleted'))
    const onClose = await open()

    await press('완료')

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(toasts()).toEqual([])
  })
})
