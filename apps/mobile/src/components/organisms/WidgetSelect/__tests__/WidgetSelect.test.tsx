// 위젯 제목 줄의 드롭다운. 버튼과 목록이 같은 폭이어야 한다(사용자 지정).
//
// jest 는 레이아웃을 재지 않아 폭을 숫자로 볼 수 없다. 그래서 폭을 정하는 배선을 본다. 버튼은 모든 이름을 목록 줄과 같은 글자로
// 품어 가장 긴 이름의 목록 줄 폭으로 서고, 목록은 그 버튼 폭으로 연다. 글자가 갈리면 버튼과 목록의 폭도 갈린다.
import { act, fireEvent, within } from '@testing-library/react-native'

import { flattenStyle, renderOverlay } from '../../../__tests__/render-atom'
import { WidgetSelect } from '../WidgetSelect'

const 이름들 = [
  { value: 'main', label: '주계정' },
  { value: 'sub', label: '부계정' },
  { value: 'default', label: '메이플ID-7f3c9a2e' },
] as const

async function 그리기(): Promise<ReturnType<typeof renderOverlay>> {
  return renderOverlay(
    <WidgetSelect label="공유 컨텐츠를 볼 메이플 ID" testID="pick" options={이름들} selected="main" onSelect={jest.fn()} />,
  )
}

/** 글자 폭을 정하는 스타일만 */
function 글자모양(style: unknown): Record<string, unknown> {
  const { fontSize, fontWeight, fontFamily, letterSpacing } = flattenStyle(style)
  return { fontSize, fontWeight, fontFamily, letterSpacing }
}

describe('WidgetSelect', () => {
  it('버튼이 모든 이름을 목록 줄과 같은 글자로 품어 가장 긴 이름의 목록 줄 폭(최소 120)으로 선다', async () => {
    const view = await 그리기()

    const sizer = view.getByTestId('pick-sizer', { includeHiddenElements: true })
    await act(async () => {
      fireEvent.press(view.getByRole('button', { name: '공유 컨텐츠를 볼 메이플 ID' }))
    })

    for (const { value, label } of 이름들) {
      const inButton = within(sizer).getByText(label, { includeHiddenElements: true })
      // 목록은 자리를 재기 전에 안 보이게 먼저 그린다. 그 줄의 글자도 펼친 목록과 같다.
      const inList = within(view.getByTestId(`pick-option-${value}`, { includeHiddenElements: true })).getByText(label, {
        includeHiddenElements: true,
      })
      expect(글자모양(inButton.props.style)).toEqual(글자모양(inList.props.style))
    }
    // 이름이 짧아도 버튼이 이 아래로 줄지 않는다(사용자 지정).
    expect(flattenStyle(view.getByTestId('pick-trigger').props.style).minWidth).toBe(120)
  })

  // 폭을 재려고 품은 이름까지 읽으면 버튼 하나가 이름을 넷 읽는다.
  it('폭을 재려고 품은 이름은 화면 읽기 프로그램이 읽지 않는다', async () => {
    const view = await 그리기()

    expect(view.getAllByText('주계정')).toHaveLength(1)
    expect(view.queryByText('부계정')).toBeNull()
    expect(view.getByTestId('pick-label')).toHaveTextContent('주계정')
  })
})
