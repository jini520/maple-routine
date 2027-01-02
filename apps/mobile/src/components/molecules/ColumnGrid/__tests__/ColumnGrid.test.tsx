// 태블릿에서 줄 · 카드를 여러 열로 놓는 격자. RN 에는 CSS 격자가 없어 칸에 비율 폭을 주고 다음 줄로 넘긴다.
import { render } from '@testing-library/react-native'
import { useEffect } from 'react'
import { Text } from 'react-native'

import { columnsOf, flattenStyle, renderAtom } from '../../../__tests__/render-atom'
import { ColumnGrid } from '../ColumnGrid'

const 칸들 = ['가', '나', '다'].map((이름) => <Text key={이름}>{이름}</Text>)

describe('ColumnGrid', () => {
  it('마지막 줄의 칸도 다른 칸과 같은 폭이다', async () => {
    const { getAllByTestId } = await renderAtom(
      <ColumnGrid columns={2} testID="격자">
        {칸들}
      </ColumnGrid>,
    )

    expect(getAllByTestId('격자-cell').map(columnsOf)).toEqual([2, 2, 2])
  })

  // 레이아웃 엔진은 칸의 폭을 32비트 소수로 더한다. 20% 다섯이 부모보다 넓어지는 폭이 있어 다섯째 칸이 다음 줄로 밀렸다.
  it.each([2, 3, 4, 5, 6, 7])('한 줄 %i칸이 어느 폭에서도 다음 줄로 밀리지 않는다', async (columns) => {
    const { getAllByTestId } = await renderAtom(
      <ColumnGrid columns={columns} testID="격자">
        {칸들}
      </ColumnGrid>,
    )
    const percent = Math.fround(parseFloat(String(flattenStyle(getAllByTestId('격자-cell')[0]!.props.style).width)))
    const { fround } = Math
    const rowWidth = (parent: number): number => {
      const cell = fround(fround(percent * parent) * fround(0.01))
      return Array.from({ length: columns }).reduce<number>((sum) => fround(sum + cell), 0)
    }
    const parents = Array.from({ length: 7200 }, (_, index) => fround(200 + index / 6))

    expect(parents.filter((parent) => rowWidth(parent) > parent)).toEqual([])
    expect(1400 - rowWidth(1400)).toBeLessThan(0.15)
  })

  // 화면을 돌리면 열 수가 바뀐다. 타일을 새로 만들면 그만큼 늦게 바뀐다.
  it('열 수가 바뀌어도 칸을 다시 마운트하지 않는다', async () => {
    const mounted = jest.fn()
    function Tile(props: { name: string }): React.JSX.Element {
      const { name } = props
      useEffect(() => mounted(name), [name])
      return <Text>{name}</Text>
    }
    const 격자 = (columns: number): React.JSX.Element => (
      <ColumnGrid columns={columns}>
        {['가', '나', '다', '라', '마'].map((이름) => (
          <Tile key={이름} name={이름} />
        ))}
      </ColumnGrid>
    )
    const view = await render(격자(4))
    await view.rerender(격자(3))

    expect(mounted).toHaveBeenCalledTimes(5)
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

    expect(getAllByTestId('격자-cell')).toHaveLength(2)
  })
})
