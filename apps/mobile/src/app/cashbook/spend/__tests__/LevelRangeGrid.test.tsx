// 강화 전 · 강화 후 레벨 격자의 앱 그리기. 칸 계산(고를 수 있는 칸 · 띠)은 core `level-range.test.ts` 가 본다.
import { fireEvent } from '@testing-library/react-native'

jest.mock('@maple-routine/core/native/haptics', () => ({ selectionFeedback: jest.fn() }))

import { renderAtom } from '../../../../components/__tests__/render-atom'
import { LevelRangeGrid } from '../LevelRangeGrid'

// 안드로이드는 배경 없는 View 를 만들지 않다가 배경이 붙을 때 그 렌더에서 바뀐 값만으로 만들어, borderRadius 가 빠진 네모가 된다.
it('고르지 않은 칸의 원 자리도 처음부터 네이티브 뷰다', async () => {
  const view = await renderAtom(
    <LevelRangeGrid min={1} max={20} range={{ from: 9, to: 10 }} editing="to" onChange={jest.fn()} testID="grid" />,
  )

  for (const level of ['9', '12']) {
    expect(view.getByText(level).parent?.props.collapsable).toBe(false)
  }
})

it('탭을 누르면 고르는 쪽이 바뀌고, 막힌 칸은 눌러도 안 바뀐다', async () => {
  const onChange = jest.fn()
  const view = await renderAtom(
    <LevelRangeGrid min={0} max={30} range={{ from: 25, to: 28 }} editing="to" onChange={onChange} testID="grid" />,
  )

  await fireEvent.press(view.getByTestId('grid-tab-from'))
  expect(onChange).toHaveBeenLastCalledWith({ range: { from: 25, to: 28 }, editing: 'from' })

  onChange.mockClear()
  await fireEvent.press(view.getByTestId('grid-level-20'))
  expect(onChange).not.toHaveBeenCalled()

  await fireEvent.press(view.getByTestId('grid-level-29'))
  expect(onChange).toHaveBeenLastCalledWith({ range: { from: 25, to: 29 }, editing: 'to' })
})
