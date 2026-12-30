// 거래 내역의 `거래로 이동` 이 가계부에서 여는 드롭 한 건의 가격 카드. 저장은 서버 답을 기다리고, 카드는 받은 뒤에 닫힌다.
import { act, fireEvent } from '@testing-library/react-native'

import { ManualSaveError } from '@maple-routine/core/features/manual-save/run'
import { useInputCardStore } from '@maple-routine/core/features/input-card/store'
import type { BossDropRecord } from '@maple-routine/core/storage/boss-drops'

import { renderOverlay } from '../../../components/__tests__/render-atom'
import { openDropPriceCardOf } from '../open-drop-price-card'

jest.mock('@maple-routine/core/features/boss-profit/drop-price-store', () => ({
  loadDropPriceEntry: jest.fn(),
  saveDropPriceOf: jest.fn(),
  excludeDropPriceOf: jest.fn(),
}))

const store = jest.requireMock('@maple-routine/core/features/boss-profit/drop-price-store') as Record<string, jest.Mock>

const 드롭 = { dropRecordId: 'drop-1', ocid: 'ocid-a', itemKey: 'stone', category: 'consumable', quantity: 1 } as BossDropRecord

/** 풀 때까지 끝나지 않는 저장 */
function held(action: jest.Mock): { release: () => Promise<void>; fail: (error: Error) => Promise<void> } {
  let release: () => void = () => undefined
  let fail: (error: Error) => void = () => undefined
  action.mockImplementationOnce(
    () =>
      new Promise<void>((resolve, reject) => {
        release = resolve
        fail = reject
      }),
  )
  return { release: () => act(async () => release()), fail: (error) => act(async () => fail(error)) }
}

async function 값을친카드() {
  const onError = jest.fn()
  const view = await renderOverlay(<></>)
  await act(async () => {
    await openDropPriceCardOf({ drop: 드롭, characterName: '낮잠곰', gradeContext: null, onError })
  })
  await act(async () => {
    fireEvent.changeText(view.getByTestId('input-card-value'), '100000000')
  })
  return { view, onError }
}

beforeEach(() => {
  for (const mock of Object.values(store)) mock.mockReset()
  store.loadDropPriceEntry!.mockResolvedValue({
    ocid: 'ocid-a',
    bossKey: 'lucid',
    bossName: '루시드',
    difficulty: 'hard',
    periodKey: '2026-12-17',
    drop: { itemKey: 'stone', itemName: null, priceMeso: null },
    defaultShare: { mode: 'even', partySize: 1, myShare: 1, sharesTotal: 1 },
  })
})
afterEach(async () => {
  await act(() => {
    useInputCardStore.setState({ request: null })
  })
})

// 먼저 닫으면 실패했을 때 친 값이 사라지고, 실패 문구가 무엇에 대한 것인지 알 수 없다.
it('확인은 답이 올 때까지 카드를 연 채 스피너를 그리고, 서버가 받은 뒤에 닫는다', async () => {
  const save = held(store.saveDropPriceOf!)
  const { view } = await 값을친카드()

  await fireEvent.press(view.getByTestId('input-card-confirm'))

  expect(view.getByTestId('input-card-confirm-busy')).toBeTruthy()

  await save.release()

  expect(view.queryByTestId('input-card')).toBeNull()
})

it('서버가 받지 않으면 카드가 친 값을 든 채 남고 알린다', async () => {
  const save = held(store.saveDropPriceOf!)
  const { view, onError } = await 값을친카드()
  await fireEvent.press(view.getByTestId('input-card-confirm'))

  await save.fail(new ManualSaveError('failed'))

  expect(view.getByTestId('input-card-value').props.value).toBe('100,000,000')
  expect(onError).toHaveBeenCalledWith('가격을 저장하지 못했습니다')
})

// 다시 눌러도 같은 답이다. 문구는 저장이 이미 띄웠다.
it('다른 기기 때문에 거절되면 문구 없이 카드를 닫는다', async () => {
  const save = held(store.saveDropPriceOf!)
  const { view, onError } = await 값을친카드()
  await fireEvent.press(view.getByTestId('input-card-confirm'))

  await save.fail(new ManualSaveError('rejected', 'record_deleted'))

  expect(view.queryByTestId('input-card')).toBeNull()
  expect(onError).not.toHaveBeenCalled()
})

it('`기록 안함` 은 답이 올 때까지 그 버튼에 스피너를 그리고, 서버가 받은 뒤에 카드를 닫는다', async () => {
  const save = held(store.excludeDropPriceOf!)
  const { view } = await 값을친카드()

  await fireEvent.press(view.getByTestId('input-card-exclude'))

  expect(view.getByTestId('input-card-exclude-busy')).toBeTruthy()

  await save.release()

  expect(view.queryByTestId('input-card')).toBeNull()
})
