// today 의 MASPI 한 줄 위젯. 종가와 전일 대비 화살표를 적고, 값이 없어도 위젯이 사라지지 않는다.
import { within } from '@testing-library/react-native'

import { flattenStyle, renderOverlay } from '../../../../components/__tests__/render-atom'
import { MaspiWidget } from '../MaspiWidget'
import { 태블릿_창, 폰_창으로 } from './tablet-window'
import { 뷰모델 } from './widget-fixture'

const 날마다 = (values: number[]) => values.map((value, index) => ({ date: `2026-11-${String(index + 1).padStart(2, '0')}`, value }))

describe('MaspiWidget', () => {
  it('왼쪽 `MASPI` 라벨 옆에 `beta` 배지가 선다', async () => {
    const view = await renderOverlay(<MaspiWidget data={뷰모델({ maspi: null })} />)

    expect(within(view.getByTestId('widget-maspi')).getByText('beta')).toBeTruthy()
  })

  it('종가와 전일 대비를 화살표로 적는다. 내리면 ▼, 오르면 ▲ 다', async () => {
    const 내림 = await renderOverlay(
      <MaspiWidget data={뷰모델({ maspi: { date: '2026-11-14', close: 9082.3, change: -24.82, series: 날마다([9200, 9082.3]) } })} />,
    )
    expect(내림.getByTestId('widget-maspi-close')).toHaveTextContent('9,082.30')
    expect(내림.getByTestId('widget-maspi-change')).toHaveTextContent('▼ 24.82')

    const 오름 = await renderOverlay(
      <MaspiWidget data={뷰모델({ maspi: { date: '2026-11-15', close: 9119, change: 36.7, series: 날마다([9082.3, 9119]) } })} />,
    )
    expect(오름.getByTestId('widget-maspi-change')).toHaveTextContent('▲ 36.70')
  })

  it('전일과 같으면 화살표 없이 0.00 이고, 남긴 값도 받은 값도 없으면 종가와 등락이 모두 0.00 이다', async () => {
    const 같음 = await renderOverlay(
      <MaspiWidget data={뷰모델({ maspi: { date: '2026-11-15', close: 9119, change: 0, series: 날마다([9119, 9119]) } })} />,
    )
    expect(같음.getByTestId('widget-maspi-change')).toHaveTextContent(/^0\.00$/)

    const 없음 = await renderOverlay(<MaspiWidget data={뷰모델({ maspi: null })} />)
    expect(없음.getByTestId('widget-maspi-close')).toHaveTextContent('0.00')
    expect(없음.getByTestId('widget-maspi-change')).toHaveTextContent(/^0\.00$/)
  })
})

// 태블릿은 빠른 이동과 한 줄에 서는 카드다. 폰의 높이 44 를 그대로 두면 옆 카드보다 낮은 띠가 된다.
describe('태블릿의 카드', () => {
  afterEach(() => 폰_창으로())

  it.each(['세로', '가로'] as const)('%s. 높이를 못 박지 않고 종가 24 와 전일 대비를 꺾은선 왼쪽에 둔다', async (방향) => {
    await 태블릿_창(방향)
    const view = await renderOverlay(
      <MaspiWidget data={뷰모델({ maspi: { date: '2026-11-15', close: 9119, change: 36.7, series: 날마다([9082.3, 9119]) } })} />,
    )

    expect(flattenStyle(view.getByTestId('widget-maspi').props.style).height).toBeUndefined()
    expect(flattenStyle(view.getByTestId('widget-maspi-close').props.style).fontSize).toBe(24)
    expect(view.getByTestId('widget-maspi-close')).toHaveTextContent('9,119.00')
    expect(view.getByTestId('widget-maspi-change')).toHaveTextContent('▲ 36.70')
  })

  it('값이 없으면 폰과 같이 0.00 을 적는다', async () => {
    await 태블릿_창('세로')
    const view = await renderOverlay(<MaspiWidget data={뷰모델({ maspi: null })} />)

    expect(view.getByTestId('widget-maspi-close')).toHaveTextContent('0.00')
    expect(view.getByTestId('widget-maspi-change')).toHaveTextContent(/^0\.00$/)
  })
})
