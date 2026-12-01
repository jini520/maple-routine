import { act, fireEvent, within } from '@testing-library/react-native'

import { flattenStyle, renderOverlay } from '../../../components/__tests__/render-atom'
import { installNoopNativePorts } from '@maple-routine/core/native/__tests__/fake-native-ports'
import { statsRanges } from '@maple-routine/core/features/stats/periods'
import { TrendSection } from '../TrendSection'

function 수입(dateKey: string, meso: number): unknown {
  return {
    kind: 'income',
    characterName: '',
    record: {
      id: `i-${dateKey}`, ocid: null, earnedOn: dateKey, category: 'etc', item: null, itemKey: null,
      mesoAmount: meso, pointAmount: null, pointPer100mMeso: null, cashAmount: null, quantity: null,
      itemKind: null, saleFeePercent: null, saleFeeMeso: null, saleFeeAuto: false, hunt: null,
      recordedAt: dateKey,
    },
  }
}

function 지출(dateKey: string, meso: number): unknown {
  return {
    kind: 'spend',
    characterName: '',
    record: {
      id: `s-${dateKey}`, ocid: null, spentOn: dateKey, category: 'etc', item: null, itemKey: null,
      formItemKeys: null, itemKind: null, levelFrom: null, levelTo: null, quantity: null, mesoAmount: meso,
      tariffMeso: null, pointAmount: null, pointPer100mMeso: null, cashAmount: null,
      recordedAt: dateKey,
    },
  }
}

const days = {
  '2026-09-18': [수입('2026-09-18', 100_000_000), 지출('2026-09-18', 300_000_000)],
  '2026-09-25': [수입('2026-09-25', 500_000_000), 지출('2026-09-25', 200_000_000)],
} as never

async function 그리기(): Promise<Awaited<ReturnType<typeof renderOverlay>>> {
  return renderOverlay(<TrendSection days={days} cycle="weekly" trend={statsRanges('weekly', '2026-09-24').trend} />)
}

async function 누르기(view: Awaited<ReturnType<typeof renderOverlay>>, label: string): Promise<void> {
  await act(async () => {
    fireEvent.press(view.getByLabelText(label))
  })
}

beforeEach(() => {
  installNoopNativePorts()
})

describe('TrendSection', () => {
  it('막대를 누르면 그 주의 순수익과 수입 · 지출이 뜨고, 다시 누르면 닫힌다', async () => {
    const view = await 그리기()

    await 누르기(view, '9월 4주차 보기')

    expect(view.getByTestId('stats-trend-bubble-title').props.children).toBe('9월 4주차')
    expect(view.getByTestId('stats-trend-bubble-value').props.children).toBe('순수익 +3억')
    expect(view.getByTestId('stats-trend-bubble-sub').props.children).toBe('수입 5억 · 지출 2억')

    await 누르기(view, '9월 4주차 보기')

    expect(view.queryByTestId('stats-trend-bubble-title')).toBeNull()
  })

  it('세그먼트를 바꾸면 고름이 풀리고, 지출만 보면 말풍선은 지출 하나다', async () => {
    const view = await 그리기()
    await 누르기(view, '9월 3주차 보기')

    await 누르기(view, '지출')
    expect(view.queryByTestId('stats-trend-bubble-title')).toBeNull()

    await 누르기(view, '9월 4주차 보기')
    expect(view.getByTestId('stats-trend-bubble-value').props.children).toBe('지출 2억')
    expect(view.queryByTestId('stats-trend-bubble-sub')).toBeNull()
  })

  // 주 키(목요일)가 든 달에서 몇째 주인가다. 9/24 주는 9월 넷째, 10/1 주는 10월 첫째 목요일이다.
  it('주는 n월 m주차로 부른다', async () => {
    const view = await renderOverlay(
      <TrendSection days={days} cycle="weekly" trend={statsRanges('weekly', '2026-10-01').trend} />,
    )

    expect(view.getByLabelText('10월 1주차 보기')).toBeTruthy()
    expect(view.getByLabelText('9월 4주차 보기')).toBeTruthy()
  })

  // 폭을 재기 전의 차트 폭 312 에서 막대 칸은 눈금 자리 46 을 뺀 266 을 여덟로 나눈 폭이고, 막대는 칸의 반이다.
  // 차트 높이 162 에서 위 여백 8 · 아래 축 32 를 뺀 122 가 그리는 높이다. 음수가 있어 0 선은 그 가운데(69)다.
  const slot = (312 - 46) / 8
  const barHalf = slot / 4
  const 말풍선재기 = async (view: Awaited<ReturnType<typeof 그리기>>): Promise<void> => {
    await fireEvent(view.getByTestId('stats-trend-bubble'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 120, height: 48 } } })
  }
  const 말풍선 = (view: Awaited<ReturnType<typeof 그리기>>): { box: Record<string, unknown>; caret: Record<string, unknown> } => ({
    box: flattenStyle(view.getByTestId('stats-trend-bubble').props.style),
    caret: flattenStyle(view.getByTestId('stats-trend-bubble-caret', { includeHiddenElements: true }).props.style),
  })

  // 말풍선이 설 빈칸을 차트 위에 따로 두지 않는다(사용자 선택 2026-11-30).
  it('막대 위에 자리가 있으면 막대 위에 서고 꼬리가 아래로 막대 가운데를 가리킨다', async () => {
    const view = await 그리기()
    await 누르기(view, '9월 1주차 보기')
    await 말풍선재기(view)

    const { box, caret } = 말풍선(view)
    // 순수익 0 인 주라 막대 위끝은 0 선이다. 꼬리 끝(상자 밖 6)과 0 선 사이를 4 띄운다.
    expect((box.top as number) + 48 + 6 + 4).toBeCloseTo(69)
    expect((box.left as number) + (caret.left as number) + 6).toBeCloseTo(46 + slot * 4.5)
    expect(caret.bottom).toBe(-6)
  })

  // 가장 높은 막대는 위끝이 차트 칸 위 끝이라 위에 설 자리가 없다. 맨 오른쪽 막대의 오른쪽에도 자리가 없어 왼쪽이 먼저다.
  it('막대 위에 자리가 없으면 막대 왼쪽에 서고 꼬리가 오른쪽으로 막대 위끝을 가리킨다', async () => {
    const view = await 그리기()
    await 누르기(view, '9월 4주차 보기')
    await 말풍선재기(view)

    const { box, caret } = 말풍선(view)
    const barLeft = 46 + slot * 7.5 - barHalf
    expect((box.left as number) + 120 + 6 + 4).toBeCloseTo(barLeft)
    expect(caret.right).toBe(-6)
    // 상자는 차트 칸 안에 선다. 위끝(8)에 맞추면 위로 넘쳐 상자만 내려오고 꼬리는 모서리 안쪽에서 멈춘다.
    expect(box.top).toBe(0)
  })

  it('왼쪽에 들어가지 않으면 막대 오른쪽에 선다', async () => {
    const 첫주 = { '2026-08-06': [수입('2026-08-06', 500_000_000)] } as never
    const view = await renderOverlay(<TrendSection days={첫주} cycle="weekly" trend={statsRanges('weekly', '2026-09-24').trend} />)
    await 누르기(view, '8월 1주차 보기')
    await 말풍선재기(view)

    const { box, caret } = 말풍선(view)
    const barRight = 46 + slot * 0.5 + barHalf
    expect((box.left as number) - 6 - 4).toBeCloseTo(barRight)
    expect(caret.left).toBe(-6)
  })

  // 차트 아래에 한 줄을 따로 두면 그만큼 카드가 높아진다. 웹 통계도 같은 자리다(사용자 선택 2026-11-30).
  it('구간 평균은 카드 제목 옆에 선다', async () => {
    const view = await 그리기()

    // 여덟 주의 순수익 합은 +1억이다.
    const head = view.getByTestId('stats-trend-head')
    expect(within(head).getByTestId('stats-trend-average').props.children).toBe('8주 평균 순수익 +1,250만')
  })
})

describe('TrendSection 기간 바꾸기', () => {
  // 화면은 기간이 바뀌어도 섹션을 새로 만들지 않는다(다시 마운트하면 폭을 다시 재느라 두 번 그린다).
  // 그래서 고른 막대는 기간이 바뀌면 스스로 풀려야 한다.
  it('고른 막대는 기간이 바뀌면 풀린다', async () => {
    let setPeriod: ((periodKey: string) => void) | null = null
    function 하네스(): React.JSX.Element {
      const react = require('react') as typeof import('react')
      const [periodKey, set] = react.useState('2026-09-24')
      setPeriod = set
      return <TrendSection days={days} cycle="weekly" trend={statsRanges('weekly', periodKey).trend} />
    }
    const view = await renderOverlay(<하네스 />)
    await 누르기(view, '9월 2주차 보기')
    expect(view.getByTestId('stats-trend-bubble-title').props.children).toBe('9월 2주차')

    await act(async () => {
      setPeriod?.('2026-09-17')
    })

    expect(view.queryByTestId('stats-trend-bubble-title')).toBeNull()
  })
})
