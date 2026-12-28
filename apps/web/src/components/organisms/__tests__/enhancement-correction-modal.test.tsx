/**
 * @jest-environment jsdom
 */
// 웹 가계부의 강화 비용 보정 창. 앱 시트와 같은 core 폼(`enhancement-correction`)을 480 창의 칸에 펼친다. 기댓값을 치기 전에는 저장이
// 잠기고, 0 도 저장되며, 보정한 장비를 다시 열면 수정 · 삭제가 서는지 본다.
import type { EnhancedItem } from '@maple-routine/core/features/cashbook/records'
import { ManualSaveError } from '@maple-routine/core/features/manual-save/run'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { EnhancementCorrectionModal } from '../EnhancementCorrectionModal'

jest.mock('@maple-routine/core/features/cashbook/enhancement-correction', () => ({
  ...jest.requireActual('@maple-routine/core/features/cashbook/enhancement-correction'),
  saveEnhancedItemCorrection: jest.fn(async () => undefined),
}))

const { saveEnhancedItemCorrection } = jest.requireMock('@maple-routine/core/features/cashbook/enhancement-correction') as Record<
  string,
  jest.Mock
>

const CAPE: EnhancedItem = {
  totalId: 'total-cape',
  itemKey: 'eternel_thief_cape',
  targetItem: '에테르넬 시프케이프',
  count: 87,
  costMeso: 8_214_500_000,
  apiCostMeso: 8_214_500_000,
  corrected: false,
  fromStar: 17,
  toStar: 22,
}

let host: HTMLDivElement
let root: Root
let onClose: jest.Mock

/** 브라우저가 칸의 글자를 바꾸고 `input` 을 내는 것과 같이 한다. React 는 값의 setter 를 가로채서 원형의 setter 로 넣어야 바뀐 것으로 본다 */
function typeInto(input: HTMLInputElement, text: string): void {
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, text)
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

function button(name: string): HTMLButtonElement | undefined {
  return [...host.querySelectorAll('button')].find((each) => each.textContent === name)
}

async function render(item: EnhancedItem): Promise<void> {
  await act(async () => root.render(<EnhancementCorrectionModal item={item} dateKey="2026-11-26" onClose={onClose} />))
}

async function typeExpected(text: string): Promise<void> {
  const input = host.querySelector<HTMLInputElement>('input[aria-label="기댓값"]')!
  await act(async () => input.focus())
  await act(async () => typeInto(input, text))
  await act(async () => input.blur())
}

beforeAll(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
})

beforeEach(() => {
  saveEnhancedItemCorrection.mockReset().mockResolvedValue(undefined)
  onClose = jest.fn()
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(() => {
  act(() => root.unmount())
  host.remove()
})

describe('강화 비용 보정 창', () => {
  it('장비 · API 금액 · 빈 기댓값이 서고, 치기 전에는 저장이 잠긴다', async () => {
    await render(CAPE)

    expect(host.textContent).toContain('강화 비용 보정')
    expect(host.textContent).toContain('에테르넬 시프케이프17성 → 22성87회')
    expect(host.textContent).toContain('API 금액8,214,500,000메소')
    expect(button('저장')?.disabled).toBe(true)
    expect(button('삭제')).toBeUndefined()
  })

  // 0 은 그 장비를 가계부에서 뺀 것이다. 빈 칸으로 접으면 뺄 길이 없다.
  it('0 을 치고 저장하면 0 으로 보정하고 창을 닫는다', async () => {
    await render(CAPE)

    await typeExpected('0')
    await act(async () => button('저장')!.click())

    expect(saveEnhancedItemCorrection).toHaveBeenCalledWith(CAPE, 0)
    expect(onClose).toHaveBeenCalled()
  })

  it('보정한 장비를 다시 열면 그 금액과 수정 · 삭제가 서고, 삭제는 보정을 지운다', async () => {
    const corrected = { ...CAPE, costMeso: 5_100_000_000, corrected: true }
    await render(corrected)

    expect(host.querySelector<HTMLInputElement>('input[aria-label="기댓값"]')!.value).toBe('5,100,000,000')
    expect(button('수정')).toBeDefined()
    await act(async () => button('삭제')!.click())

    expect(saveEnhancedItemCorrection).toHaveBeenCalledWith(corrected, null)
  })

  it('저장이 실패하면 창이 열린 채 남는다', async () => {
    saveEnhancedItemCorrection.mockRejectedValue(new Error('db'))
    await render(CAPE)

    await typeExpected('510000000')
    await act(async () => button('저장')!.click())

    expect(saveEnhancedItemCorrection).toHaveBeenCalledWith(CAPE, 510_000_000)
    expect(onClose).not.toHaveBeenCalled()
  })

  // 같은 값을 다시 눌러도 같은 답이다. 열어 두어도 저장할 수 없다.
  it('다른 기기 때문에 거절되면 창을 닫는다', async () => {
    saveEnhancedItemCorrection.mockRejectedValue(new ManualSaveError('rejected', 'record_deleted'))
    await render(CAPE)

    await typeExpected('510000000')
    await act(async () => button('저장')!.click())

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  // 닫으면 실패했을 때 친 기댓값이 사라진다.
  it('서버 답을 기다리는 동안에는 X 와 Esc 로 닫히지 않는다', async () => {
    saveEnhancedItemCorrection.mockReturnValue(new Promise(() => undefined))
    await render(CAPE)
    await typeExpected('510000000')
    await act(async () => button('저장')!.click())

    await act(async () => host.querySelector<HTMLButtonElement>('button[aria-label="닫기"]')!.click())
    await act(async () => {
      document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })

    expect(onClose).not.toHaveBeenCalled()
  })

  // 스피너는 누른 것에 선다. 주 버튼에 서면 고친 값이 저장되는 것으로 읽힌다.
  it('삭제를 기다리는 동안 스피너가 `삭제` 글자 자리에 서고, 수정은 글자 그대로 잠긴다', async () => {
    saveEnhancedItemCorrection.mockReturnValue(new Promise(() => undefined))
    await render({ ...CAPE, costMeso: 5_100_000_000, corrected: true })

    await act(async () => button('삭제')!.click())

    expect(button('삭제')!.getAttribute('aria-busy')).toBe('true')
    expect(button('삭제')!.querySelector('[role=status]')).not.toBeNull()
    expect(button('수정')!.disabled).toBe(true)
    expect(button('수정')!.getAttribute('aria-busy')).toBe('false')
  })
})
