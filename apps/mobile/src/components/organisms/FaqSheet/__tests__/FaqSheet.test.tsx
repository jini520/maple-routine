// 설명이 필요한 자리가 여는 공용 시트.
//
// 여기가 지키는 것은 **전부 펼친 채 선다**는 것이다. 접고 펴는 장치를 두지 않는 이유는 여는
// 사람이 이미 질문을 들고 왔기 때문이다. 목차부터 보이면 답까지 한 번 더 눌러야 한다.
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
      jest.requireActual<typeof import('../../../__tests__/bottom-sheet-internal-fake')>(
        '../../../__tests__/bottom-sheet-internal-fake',
      ).fakeBottomSheetInternal(),
    BottomSheetModalProvider: (props: { children: ReactNode }) => props.children,
  }
})

import { screen } from '@testing-library/react-native'

import { flattenStyle, renderOverlay } from '../../../__tests__/render-atom'
import type { FaqItem } from '@maple-routine/core/types/faq'
import { FaqSheet } from '../FaqSheet'

const 문답: FaqItem[] = [
  {
    question: '결산이 무엇인가요?',
    answer: [{ kind: 'paragraph', text: '넥슨이 기록을 모아 확정하는 작업입니다.' }],
  },
  {
    question: '어떻게 해야 하나요?',
    answer: [
      { kind: 'paragraph', text: '기다려주세요.' },
      { kind: 'paragraph', text: '다음 조회에서 앱이 맞춥니다.' },
    ],
  },
]

async function 그리기(items: FaqItem[] = 문답): Promise<void> {
  await renderOverlay(<FaqSheet title="스케줄러 결산" items={items} onClose={jest.fn()} />)
}

it('질문과 답이 전부 펼쳐져 있다', async () => {
  await 그리기()

  expect(screen.getByText('결산이 무엇인가요?')).toBeTruthy()
  expect(screen.getByText('넥슨이 기록을 모아 확정하는 작업입니다.')).toBeTruthy()
  expect(screen.getByText('어떻게 해야 하나요?')).toBeTruthy()
  expect(screen.getByText('기다려주세요.')).toBeTruthy()
})

// 접고 펴는 장치가 없다. 셰브런이 있으면 누를 것이 있다는 뜻이 되어 거짓말이 된다.
it('펼치는 누르개가 없다', async () => {
  await 그리기()

  expect(screen.queryAllByRole('button')).toHaveLength(0)
})

// 앱은 구분선을 쓰지 않는다. 문답은 간격으로 가른다.
it('문답 사이에 구분선이 없다', async () => {
  await 그리기()

  expect(flattenStyle(screen.getByTestId('faq-item-1').props.style).borderTopWidth).toBeUndefined()
})

it('문답이 없으면 머리만 선다', async () => {
  await 그리기([])

  expect(screen.getByText('스케줄러 결산')).toBeTruthy()
  expect(screen.queryAllByTestId(/^faq-item-/)).toHaveLength(0)
})
