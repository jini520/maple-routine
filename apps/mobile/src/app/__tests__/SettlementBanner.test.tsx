// 결산 안내 줄. today · 가계부 · 통계의 머리글 바로 아래에 서는 띠 한 줄. 둘째 줄은 화면이 준다.
//
// 여기가 지키는 것 셋. **훅이 보이라고 할 때만 선다**(결산 중인지 · 닫았는지는 `settlement/query.spec` 이 본다) ·
// **닫기와 탭이 다른 일을 한다**(X 는 닫고 그 밖은 FAQ 를 연다) · **문장 둘이 각자 한 줄**이다(한 문단으로 흘리면 폭에
// 따라 문장 가운데가 끊긴다).
import type { ReactNode } from 'react'

jest.mock('@gorhom/bottom-sheet', () => {
  const ReactNative = jest.requireActual<typeof import('react-native')>('react-native')
  const React = jest.requireActual<typeof import('react')>('react')

  return {
    BottomSheetBackdrop: (props: Record<string, unknown>) =>
      React.createElement(ReactNative.View, { testID: 'sheet-backdrop', ...props }),
    BottomSheetModal: React.forwardRef((props: Record<string, unknown>, ref: unknown) => {
      React.useImperativeHandle(ref as never, () => ({ present: jest.fn(), dismiss: jest.fn() }))
      return React.createElement(ReactNative.View, props)
    }),
    BottomSheetScrollView: (props: Record<string, unknown>) =>
      React.createElement(ReactNative.View, props),
    useBottomSheetTimingConfigs: (config: unknown) => config,
    useBottomSheetInternal: () =>
      jest.requireActual<typeof import('../../components/__tests__/bottom-sheet-internal-fake')>(
        '../../components/__tests__/bottom-sheet-internal-fake',
      ).fakeBottomSheetInternal(),
    BottomSheetModalProvider: (props: { children: ReactNode }) => props.children,
  }
})
jest.mock('@maple-routine/core/features/settlement/query', () => ({ useSettlementBanner: jest.fn() }))

import { act, fireEvent, screen } from '@testing-library/react-native'

import { renderOverlay, type AtomElement } from '../../components/__tests__/render-atom'
import { useSettlementBanner } from '@maple-routine/core/features/settlement/query'
import { faqsTable } from '@maple-routine/core/lib/faq/faqs'
import { SettlementBanner } from '../SettlementBanner'

const dismiss = jest.fn().mockResolvedValue(undefined)

function 세우기(visible = true): void {
  jest.mocked(useSettlementBanner).mockReturnValue({ visible, dismiss })
}

async function press(element: AtomElement): Promise<void> {
  await act(async () => {
    fireEvent.press(element)
  })
}

beforeEach(() => {
  dismiss.mockClear()
  세우기(false)
})

it('결산 중이면 문장 둘이 각자 한 줄로 선다', async () => {
  세우기()

  await renderOverlay(<SettlementBanner testID="today-settlement-banner" detail="일부 데이터가 갱신되지 않을 수 있습니다." />)

  expect(screen.getByText('스케줄러 데이터를 결산 중입니다.')).toBeTruthy()
  expect(screen.getByText('일부 데이터가 갱신되지 않을 수 있습니다.')).toBeTruthy()
})

// 결산 중이 아닐 때 빈 상자를 두면 아래 것들이 이유 없이 밀린다.
it('결산 중이 아니면 아무것도 안 그린다', async () => {
  await renderOverlay(<SettlementBanner testID="today-settlement-banner" detail="일부 데이터가 갱신되지 않을 수 있습니다." />)

  expect(screen.queryByTestId('today-settlement-banner')).toBeNull()
})

it('닫기를 누르면 훅의 닫기를 부른다', async () => {
  세우기()
  await renderOverlay(<SettlementBanner testID="today-settlement-banner" detail="일부 데이터가 갱신되지 않을 수 있습니다." />)

  await press(screen.getByLabelText('결산 안내 닫기'))

  expect(dismiss).toHaveBeenCalled()
})

it('줄을 탭하면 FAQ 시트가 열린다. 가계부 · 통계 문답도 든다', async () => {
  세우기()
  await renderOverlay(<SettlementBanner testID="today-settlement-banner" detail="일부 데이터가 갱신되지 않을 수 있습니다." />)

  await press(screen.getByLabelText('결산이 무엇인지 보기'))

  expect(screen.getByText('스케줄러 결산')).toBeTruthy()
  expect(screen.getByText('결산이 무엇인가요?')).toBeTruthy()
  expect(screen.getByText('가계부와 통계에 오늘 잡은 보스가 안 보여요.')).toBeTruthy()
})

// 문구는 서버 FAQ 묶음이다. 관리 화면에서 문항을 다 지우면 줄은 그대로 서고 열 시트만 없다.
it('FAQ 묶음에 문항이 없으면 줄을 탭해도 시트가 열리지 않는다', async () => {
  세우기()
  const before = faqsTable.get()
  const settlement = before.faqSheets.find((sheet) => sheet.key === 'settlement')?.id
  faqsTable.set({ ...before, faqItems: before.faqItems.filter((item) => item.sheetId !== settlement) })
  try {
    await renderOverlay(<SettlementBanner testID="today-settlement-banner" detail="일부 데이터가 갱신되지 않을 수 있습니다." />)

    expect(screen.getByLabelText('결산이 무엇인지 보기')).toBeDisabled()
    await press(screen.getByLabelText('결산이 무엇인지 보기'))

    expect(screen.getByText('스케줄러 데이터를 결산 중입니다.')).toBeTruthy()
    expect(screen.queryByText('스케줄러 결산')).toBeNull()
  } finally {
    await act(() => {
      faqsTable.set(before)
    })
  }
})

// 재조회가 아닌 이유는 결산 중에는 같은 값이 다시 와서 앱이 고장 난 것으로 읽히기 때문이다.
it('닫기는 시트를 안 연다', async () => {
  세우기()
  await renderOverlay(<SettlementBanner testID="today-settlement-banner" detail="일부 데이터가 갱신되지 않을 수 있습니다." />)

  await press(screen.getByLabelText('결산 안내 닫기'))

  expect(screen.queryByText('결산이 무엇인가요?')).toBeNull()
})
