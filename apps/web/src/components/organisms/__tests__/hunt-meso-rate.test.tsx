/**
 * @jest-environment jsdom
 */
// 웹 사냥 폼의 메소 획득량 칸. 캐릭터를 고른 뒤 늘 치는 칸이고, 칸 아래 판의 머리에서 넥슨 값을 다시 읽는다. 쓸 값과 친 값을 남기는 규칙은
// core `hunt-forms.spec` 이 보고, 여기서는 판을 누르는 동작을 본다. 고쳐 연 기록으로 본다. 새 기록과 칸 모양이 같고, 캐릭터를 고르는 목록을
// 열지 않아도 칸이 선다.
import type { IncomeRecord } from '@maple-routine/core/storage/income'
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'

import { HuntIncomeForm } from '../HuntIncomeForm'

const noop = () => {}

const 계산기기록: IncomeRecord = {
  id: 'income-1',
  recordedAt: '2026-11-26T03:00:00Z',
  ocid: 'ocid-eunho',
  earnedOn: '2026-11-26',
  category: 'hunting',
  item: '재와 침묵의 땅 1',
  itemKey: 'tallahart_land_of_ash_and_silence_1',
  mesoAmount: 1_000_000_000,
  pointAmount: null,
  pointPer100mMeso: null,
  cashAmount: null,
  quantity: null,
  itemKind: null,
  saleFeePercent: null,
  saleFeeMeso: null,
  saleFeeAuto: false,
  hunt: { mode: 'calculator', characterLevel: 294, missedMobs: 0, boosts: [], sojae: 4, fragments: 0, fragmentPrice: null, mesoRate: 180, unionTier: 3 },
}

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const rateInput = () => container.querySelector<HTMLInputElement>('input[aria-label="메소 획득량"]')
const panel = () => container.querySelector('[aria-label="빠른 입력"]')

describe('메소 획득량', () => {
  // 판을 연 채로 수만 바꾸면 그다음 Enter 가 그 수를 친 값으로 남긴다. 그래서 판을 닫고 다시 읽는다.
  it('판에는 설명 줄 없이 머리에 `인게임 데이터와 동기화` 가 서고, 누르면 판이 닫히고 넥슨 값을 다시 읽어 세운다', async () => {
    const loadMesoRate = jest.fn(() => Promise.resolve({ kind: 'read' as const, percent: 200 }))
    act(() =>
      root.render(
        <HuntIncomeForm
          editing={계산기기록}
          dateKey="2026-11-26"
          characters={[{ ocid: 'ocid-eunho', name: '강은호', level: 299, worldKey: 'scania' }]}
          lastHunts={{}}
          typedMesoRates={{}}
          loadMesoRate={loadMesoRate}
          loadHuntFragmentFloor={() => Promise.resolve(0)}
          loadHuntCoreFloors={() => Promise.resolve({})}
          onSave={noop}
          onDelete={noop}
          onClose={noop}
        />,
      ),
    )
    expect(rateInput()?.value).toBe('180')

    act(() => rateInput()?.focus())
    expect(panel()?.textContent).not.toContain('못 읽어')
    const sync = [...(panel()?.querySelectorAll('button') ?? [])].find((button) => button.textContent === '인게임 데이터와 동기화')
    expect(sync).toBeDefined()

    await act(async () => sync?.click())

    expect(panel()).toBeNull()
    expect(loadMesoRate).toHaveBeenCalledWith('ocid-eunho')
    expect(rateInput()?.value).toBe('200')
  })
})
