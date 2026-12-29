// 빠른 이동 편집 시트. 이 파일이 지키는 것 다섯.
// ① 본문 타일을 누르면 트레이 끝에 붙고, 다시 누르거나 트레이 칸을 누르면 빠진다
// ② 칸이 다 차면 고르지 않은 타일이 흐려지고 눌러도 붙지 않는다
// ③ `한 줄` 로 바꾸면 트레이 차례로 여섯 번째부터 빠진다
// ④ `적용` 해야 저장된다. 하나도 고르지 않으면 `적용` 을 누를 수 없다
// ⑤ 서버 분류 표에 없는 가계부 분류는 본문 타일도 트레이 칸도 서지 않는다
import type { ReactNode } from 'react'
import { act, fireEvent, waitFor, within } from '@testing-library/react-native'

import { flattenStyle, renderOverlay } from '../../../components/__tests__/render-atom'
import { ManualSaveError } from '@maple-routine/core/features/manual-save/run'
import { DEFAULT_QUICK_LINKS } from '@maple-routine/core/features/quick-links/config'
import { useQuickLinksStore } from '@maple-routine/core/features/quick-links/store'
import type { QuickLinksConfig } from '@maple-routine/core/types/quick-links'
import { QuickLinksSheet } from '../QuickLinksSheet'
import { cashbookCategoriesTable } from '@maple-routine/core/lib/cashbook/categories'

// 시트 라이브러리를 맨 뷰로 바꾼다. 여기서 보는 것은 시트 안에 무엇이 서는가다.
jest.mock('@gorhom/bottom-sheet', () => {
  const ReactNative = jest.requireActual<typeof import('react-native')>('react-native')
  const React = jest.requireActual<typeof import('react')>('react')

  return {
    BottomSheetBackdrop: (props: Record<string, unknown>) => React.createElement(ReactNative.View, props),
    BottomSheetModal: React.forwardRef((props: Record<string, unknown>, ref: unknown) => {
      React.useImperativeHandle(ref as never, () => ({ present: jest.fn(), dismiss: jest.fn() }))
      return React.createElement(ReactNative.View, props)
    }),
    BottomSheetScrollView: (props: Record<string, unknown>) => React.createElement(ReactNative.View, props),
    useBottomSheetTimingConfigs: (config: unknown) => config,
    useBottomSheetInternal: () =>
      jest.requireActual<typeof import('../../../components/__tests__/bottom-sheet-internal-fake')>(
        '../../../components/__tests__/bottom-sheet-internal-fake',
      ).fakeBottomSheetInternal(),
    BottomSheetModalProvider: (props: { children: ReactNode }) => props.children,
  }
})

const save = jest.fn((config: QuickLinksConfig) => {
  useQuickLinksStore.setState({ config })
  return Promise.resolve()
})

beforeEach(() => {
  save.mockClear()
  useQuickLinksStore.setState({ config: DEFAULT_QUICK_LINKS, save })
})

async function 시트(config: QuickLinksConfig, onClose = jest.fn()) {
  const view = await renderOverlay(<QuickLinksSheet config={config} onClose={onClose} />)
  return { view, onClose }
}

function 트레이(view: Awaited<ReturnType<typeof renderOverlay>>): string[] {
  return view.queryAllByTestId(/^quick-links-tray-/).map((node) => String(node.props.testID).replace('quick-links-tray-', ''))
}

describe('베타 표시', () => {
  it('MASPI 칸에만 `beta` 배지가 선다. 고르면 트레이 칸에도 선다', async () => {
    const { view } = await 시트({ rows: 1, ids: ['profit'] })

    expect(within(view.getByTestId('quick-links-tile-maspi')).getByText('beta')).toBeTruthy()
    expect(view.getAllByText('beta')).toHaveLength(1)

    await fireEvent.press(view.getByTestId('quick-links-tile-maspi'))

    expect(within(view.getByTestId('quick-links-tray-maspi')).getByText('beta')).toBeTruthy()
    expect(view.getAllByText('beta')).toHaveLength(2)
  })
})

describe('고르기', () => {
  it('타일을 누르면 트레이 끝에 붙고, 다시 누르면 빠진다', async () => {
    const { view } = await 시트({ rows: 1, ids: ['profit'] })

    await fireEvent.press(view.getByTestId('quick-links-tile-boss'))
    expect(트레이(view)).toEqual(['profit', 'boss'])
    expect(view.getByTestId('quick-links-check-boss')).toBeTruthy()

    await fireEvent.press(view.getByTestId('quick-links-tile-boss'))
    expect(트레이(view)).toEqual(['profit'])
  })

  it('트레이 칸을 누르면 빠진다', async () => {
    const { view } = await 시트({ rows: 1, ids: ['profit', 'stats'] })

    await fireEvent.press(view.getByTestId('quick-links-tray-profit'))

    expect(트레이(view)).toEqual(['stats'])
  })

  it('칸이 다 차면 고르지 않은 타일이 흐려지고 눌러도 붙지 않는다', async () => {
    const { view } = await 시트(DEFAULT_QUICK_LINKS)

    const 보스 = view.getByTestId('quick-links-tile-boss')
    expect(flattenStyle(보스.props.style).opacity).toBeLessThan(1)
    expect(flattenStyle(view.getByTestId('quick-links-tile-profit').props.style).opacity ?? 1).toBe(1)

    await fireEvent.press(보스)
    expect(트레이(view)).toEqual(DEFAULT_QUICK_LINKS.ids)
  })
})

describe('줄 수', () => {
  it('`한 줄` 로 바꾸면 여섯 번째부터 빠진다', async () => {
    const ids: QuickLinksConfig['ids'] = ['profit', 'stats', 'boss-manage', 'item-split', 'app-settings', 'boss', 'notices']
    const { view } = await 시트({ rows: 2, ids })

    await fireEvent.press(view.getByText('한 줄'))

    expect(트레이(view)).toEqual(ids.slice(0, 5))
  })
})

describe('적용', () => {
  it('누르기 전에는 저장하지 않고, 누르면 저장하고 닫는다', async () => {
    const { view, onClose } = await 시트({ rows: 1, ids: ['profit'] })

    await fireEvent.press(view.getByTestId('quick-links-tile-stats'))
    expect(save).not.toHaveBeenCalled()

    await fireEvent.press(view.getByRole('button', { name: '적용' }))

    expect(save).toHaveBeenCalledWith({ rows: 1, ids: ['profit', 'stats'] })
    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })

  it('하나도 고르지 않으면 누를 수 없다', async () => {
    const { view } = await 시트({ rows: 1, ids: ['profit'] })

    await fireEvent.press(view.getByTestId('quick-links-tray-profit'))
    await fireEvent.press(view.getByRole('button', { name: '화면을 골라 주세요' }))

    expect(save).not.toHaveBeenCalled()
  })

  it('서버 답을 기다리는 동안 스피너를 그리고 다시 눌리지 않으며, 받은 뒤에 닫는다', async () => {
    let 받음: () => void = () => undefined
    save.mockImplementationOnce(() => new Promise<void>((resolve) => (받음 = resolve)))
    const { view, onClose } = await 시트({ rows: 1, ids: ['profit'] })

    await fireEvent.press(view.getByRole('button', { name: '적용' }))
    await fireEvent.press(view.getByRole('button', { name: '적용' }))

    expect(view.getByRole('button', { name: '적용' }).props.accessibilityState).toMatchObject({ disabled: true, busy: true })
    expect(view.getByTestId('quick-links-apply-busy')).toBeTruthy()
    expect(save).toHaveBeenCalledTimes(1)
    expect(onClose).not.toHaveBeenCalled()

    await act(async () => 받음())

    expect(onClose).toHaveBeenCalled()
  })

  // 닫으면 고른 것이 사라지고, 실패 문구가 무엇에 대한 것인지 알 수 없다.
  it('서버가 받지 않으면 시트를 연 채로 두고 다시 누를 수 있다', async () => {
    save.mockRejectedValueOnce(new ManualSaveError('failed'))
    const { view, onClose } = await 시트({ rows: 1, ids: ['profit'] })

    await fireEvent.press(view.getByRole('button', { name: '적용' }))

    await waitFor(() =>
      expect(view.getByRole('button', { name: '적용' }).props.accessibilityState).toMatchObject({ disabled: false, busy: false }),
    )
    expect(onClose).not.toHaveBeenCalled()
  })

  // 다시 눌러도 같은 답이다.
  it('다른 기기 때문에 거절되면 시트를 닫는다', async () => {
    save.mockRejectedValueOnce(new ManualSaveError('rejected', 'duplicate_record'))
    const { view, onClose } = await 시트({ rows: 1, ids: ['profit'] })

    await fireEvent.press(view.getByRole('button', { name: '적용' }))

    await waitFor(() => expect(onClose).toHaveBeenCalled())
  })
})

describe('가계부 분류 타일', () => {
  const 표 = cashbookCategoriesTable.get()
  // 시트가 아직 마운트돼 있어 표를 되돌리면 다시 그린다. 그 갱신도 `act` 안에서 끝낸다.
  afterEach(() => act(() => cashbookCategoriesTable.set(표)))

  it('서버 분류 표에 없는 분류는 본문과 트레이에 서지 않고, 그대로 `적용` 하면 구성에서 빠진다', async () => {
    cashbookCategoriesTable.set({
      ...표,
      cashbookCategories: 표.cashbookCategories.filter((each) => each.key !== 'hunt_loot_sale'),
    })
    const { view } = await 시트({ rows: 1, ids: ['profit', 'income-hunt-loot-sale'] })

    expect(view.queryByTestId('quick-links-tile-income-hunt-loot-sale')).toBeNull()
    expect(view.getByTestId('quick-links-tile-income-hunting')).toBeTruthy()
    expect(트레이(view)).toEqual(['profit'])

    await fireEvent.press(view.getByRole('button', { name: '적용' }))

    expect(save).toHaveBeenCalledWith({ rows: 1, ids: ['profit'] })
  })
})
