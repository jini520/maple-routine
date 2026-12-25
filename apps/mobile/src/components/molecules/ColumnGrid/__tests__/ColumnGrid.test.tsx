// 태블릿에서 줄 · 카드를 여러 열로 놓는 격자. RN 에는 CSS 격자가 없어 줄마다 상자로 묶는데, 마지막 줄의 빈 칸을 채우지 않으면
// 남은 칸이 줄 전체로 늘어난다.
import { Text } from 'react-native'

import { flattenStyle, renderAtom } from '../../../__tests__/render-atom'
import { ColumnGrid } from '../ColumnGrid'

const 칸들 = ['가', '나', '다'].map((이름) => <Text key={이름}>{이름}</Text>)

describe('ColumnGrid', () => {
  it('두 열이면 한 줄에 둘씩 놓고, 마지막 줄의 남은 칸도 다른 칸과 같은 폭이다', async () => {
    const { getAllByTestId } = await renderAtom(
      <ColumnGrid columns={2} testID="격자">
        {칸들}
      </ColumnGrid>,
    )
    const rows = getAllByTestId('격자-row')

    expect(rows).toHaveLength(2)
    expect(rows.map((row) => row.children.length)).toEqual([2, 2])
    expect(rows.flatMap((row) => row.children as unknown as { props: { style: unknown } }[]).map((cell) => flattenStyle(cell.props.style).flex)).toEqual([1, 1, 1, 1])
  })

  // 폰의 트리에 상자를 더하면 화면이 주는 간격(`gap`)이 자식 대신 상자에 걸린다.
  it('한 열이면 상자를 두르지 않는다', async () => {
    const { queryByTestId, getByText } = await renderAtom(
      <ColumnGrid columns={1} testID="격자">
        {칸들}
      </ColumnGrid>,
    )

    expect(queryByTestId('격자')).toBeNull()
    expect(getByText('다')).toBeOnTheScreen()
  })

  it('비어 있는 자식(조건부 렌더링의 false)은 칸을 차지하지 않는다', async () => {
    const { getAllByTestId } = await renderAtom(
      <ColumnGrid columns={2} testID="격자">
        {false}
        {칸들.slice(0, 2)}
      </ColumnGrid>,
    )

    expect(getAllByTestId('격자-row')).toHaveLength(1)
  })
})
