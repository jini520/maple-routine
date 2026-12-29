import { act, fireEvent, waitFor, within } from '@testing-library/react-native'
import { processColor } from 'react-native'

import { flattenStyle, renderOverlay, 기본테마 } from '../../../components/__tests__/render-atom'
import { ManualSaveError } from '@maple-routine/core/features/manual-save/run'
import { installNoopNativePorts } from '@maple-routine/core/native/__tests__/fake-native-ports'
import { CumulativeSection } from '../CumulativeSection'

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

const days = {
  '2026-09-05': [수입('2026-09-05', 100_000_000)],
  '2026-09-18': [수입('2026-09-18', 200_000_000)],
  '2026-09-25': [수입('2026-09-25', 300_000_000)],
  '2026-10-02': [수입('2026-10-02', 999_000_000)],
} as never

beforeEach(() => {
  installNoopNativePorts()
})

describe('CumulativeSection', () => {
  // 알약을 한 줄에 따로 두면 그만큼 카드가 높아진다. 웹 통계도 같은 자리다(사용자 선택 2026-11-30).
  it('처음 기록부터 고른 기간까지 더한 값이 크게 서고, 같은 줄 오른쪽에 시작일을 적는다', async () => {
    const view = await renderOverlay(<CumulativeSection days={days} cycle="weekly" periodKey="2026-09-24" startDateKey={null} earliest="2025-03-27" latest="2026-09-29" onChangeStart={jest.fn()} />)

    const row = view.getByTestId('stats-cumulative-total-row')
    expect(within(row).getByTestId('stats-cumulative-total').props.children.join('')).toContain('+6억')
    expect(within(row).getByTestId('stats-cumulative-start').props.children).toBe('9월 5일 (토)')
  })

  // 추이 막대 · 기간 줄과 같은 주 이름이다. `9월 17일 주` 는 같은 주를 다르게 불렀다.
  it('월간은 n월까지로 부른다', async () => {
    const view = await renderOverlay(<CumulativeSection days={days} cycle="monthly" periodKey="2026-09" startDateKey={null} earliest="2025-03-27" latest="2026-09-29" onChangeStart={jest.fn()} />)

    await act(async () => {
      fireEvent.press(view.getByLabelText('9월까지 보기'))
    })

    expect(view.getByTestId('stats-cumulative-bubble-title').props.children).toBe('9월까지')
  })

  it('기간을 누르면 그 기간까지의 누적이 뜨고, 다시 누르면 닫힌다', async () => {
    const view = await renderOverlay(<CumulativeSection days={days} cycle="weekly" periodKey="2026-09-24" startDateKey={null} earliest="2025-03-27" latest="2026-09-29" onChangeStart={jest.fn()} />)
    const 누르기 = async (): Promise<void> => {
      await act(async () => {
        fireEvent.press(view.getByLabelText('9월 3주차까지 보기'))
      })
    }

    await 누르기()

    expect(view.getByTestId('stats-cumulative-bubble-title').props.children).toBe('9월 3주차까지')
    expect(view.getByTestId('stats-cumulative-bubble-value').props.children).toBe('+3억')
    // 말풍선은 팝오버와 같은 면이다. 테두리 없이 그림자로 뜬다.
    expect(flattenStyle(view.getByTestId('stats-cumulative-bubble').props.style).borderWidth ?? 0).toBe(0)

    await 누르기()

    expect(view.queryByTestId('stats-cumulative-bubble-title')).toBeNull()
  })
})

describe('CumulativeSection 선 색', () => {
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

  // 안드로이드의 react-native-svg 는 ClipPath 안 도형이 바뀌어도 다시 그리지 않는다. 드러내기를 클립으로
  // 내면 첫 프레임(폭 0)의 빈 클립에 굳어 그래프가 통째로 안 보인다(1.0.12 실기기).
  it('드러내기를 ClipPath 로 내지 않는다', async () => {
    const view = await renderOverlay(
      <CumulativeSection
        days={days}
        cycle="weekly"
        periodKey="2026-09-24"
        startDateKey={null}
        earliest="2025-03-27"
        latest="2026-09-29"
        onChangeStart={jest.fn()}
      />,
    )

    expect(JSON.stringify(view.toJSON())).not.toContain('stats-cumulative-reveal')
  })

  // 0 선 위는 빨강, 아래는 파랑이다. 누적이 음수로 내려간 구간이 파랑으로 보여야 한다.
  it('0 선 위는 수익 색, 아래는 지출 색으로 나눠 그린다', async () => {
    const view = await renderOverlay(
      <CumulativeSection
        days={{ '2026-09-05': [지출('2026-09-05', 300_000_000)], '2026-09-25': [수입('2026-09-25', 500_000_000)] } as never}
        cycle="weekly"
        periodKey="2026-09-24"
        startDateKey={null}
        earliest="2025-03-27"
        latest="2026-09-29"
        onChangeStart={jest.fn()}
      />,
    )

    expect(view.getByTestId('stats-cumulative-line-above').props.stroke.payload).toBe(processColor(기본테마.riseInk))
    expect(view.getByTestId('stats-cumulative-line-below').props.stroke.payload).toBe(processColor(기본테마.fallInk))
  })
})

describe('CumulativeSection 시작 날짜', () => {
  async function 달력에서고르기(onChangeStart: jest.Mock) {
    const view = await renderOverlay(
      <CumulativeSection days={days} cycle="weekly" periodKey="2026-09-24" startDateKey="2026-09-18" earliest="2025-03-27" latest="2026-09-29" onChangeStart={onChangeStart} />,
    )
    await fireEvent.press(view.getByTestId('stats-cumulative-start'))
    const calendar = within(view.getByTestId('calendar-popover'))
    await fireEvent.press(calendar.getByLabelText('2026-09-10'))
    await fireEvent.press(calendar.getByRole('button', { name: '확인' }))
    return view
  }

  it('달력의 `확인` 은 저장을 기다리는 동안 스피너를 그리고, 받은 뒤에 달력을 닫는다', async () => {
    let 받음: () => void = () => undefined
    const onChangeStart = jest.fn(() => new Promise<void>((resolve) => (받음 = resolve)))

    const view = await 달력에서고르기(onChangeStart)

    expect(onChangeStart).toHaveBeenCalledWith('2026-09-10')
    expect(within(view.getByTestId('calendar-popover')).getByRole('button', { name: '확인' }).props.accessibilityState).toMatchObject({
      disabled: true,
      busy: true,
    })

    await act(async () => 받음())

    expect(view.queryByTestId('calendar-popover')).toBeNull()
  })

  // 닫으면 실패 문구가 무엇에 대한 것인지 알 수 없다.
  it('서버가 받지 않으면 달력을 연 채로 두고 다시 누를 수 있다', async () => {
    const view = await 달력에서고르기(jest.fn().mockRejectedValue(new ManualSaveError('failed')))

    await waitFor(() =>
      expect(within(view.getByTestId('calendar-popover')).getByRole('button', { name: '확인' }).props.accessibilityState).toMatchObject({
        disabled: false,
        busy: false,
      }),
    )
  })

  // 다시 눌러도 같은 답이다.
  it('다른 기기 때문에 거절되면 달력을 닫는다', async () => {
    const view = await 달력에서고르기(jest.fn().mockRejectedValue(new ManualSaveError('rejected', 'duplicate_record')))

    await waitFor(() => expect(view.queryByTestId('calendar-popover')).toBeNull())
  })

  it('고른 날부터 더하고 그 날짜를 알약에 적는다', async () => {
    const view = await renderOverlay(
      <CumulativeSection days={days} cycle="weekly" periodKey="2026-09-24" startDateKey="2026-09-18" earliest="2025-03-27" latest="2026-09-29" onChangeStart={jest.fn()} />,
    )

    expect(view.getByTestId('stats-cumulative-total').props.children.join('')).toContain('+5억')
    expect(view.getByTestId('stats-cumulative-start').props.children).toBe('9월 18일 (금)')
  })

  it('고른 적이 없으면 기록이 처음 있는 날이 알약에 선다', async () => {
    const view = await renderOverlay(
      <CumulativeSection days={days} cycle="weekly" periodKey="2026-09-24" startDateKey={null} earliest="2025-03-27" latest="2026-09-29" onChangeStart={jest.fn()} />,
    )

    expect(view.getByTestId('stats-cumulative-start').props.children).toBe('9월 5일 (토)')
  })

  // 누적 차트는 높이가 96 이라 점 위에 말풍선을 띄울 자리가 거의 없다. 많이 누르는 끝 점의 오른쪽에는 자리가 없어 왼쪽이 먼저다.
  // 점 넷(1억 · 1억 · 3억 · 6억)이 폭 312 에 고르게 서고, 높이는 위아래 여백 8 을 뺀 80 에 0 부터 6억까지다.
  it('말풍선은 점 옆에 서서 꼬리가 점을 가리킨다. 끝 점은 왼쪽, 첫 점은 오른쪽이다', async () => {
    const view = await renderOverlay(<CumulativeSection days={days} cycle="weekly" periodKey="2026-09-24" startDateKey={null} earliest="2025-03-27" latest="2026-09-29" onChangeStart={jest.fn()} />)
    const 고르기 = async (index: number): Promise<{ box: Record<string, unknown>; caret: Record<string, unknown> }> => {
      await act(async () => {
        fireEvent.press(view.getAllByLabelText(/까지 보기$/)[index])
      })
      await fireEvent(view.getByTestId('stats-cumulative-bubble'), 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 90, height: 36 } } })
      return {
        box: flattenStyle(view.getByTestId('stats-cumulative-bubble').props.style),
        caret: flattenStyle(view.getByTestId('stats-cumulative-bubble-caret', { includeHiddenElements: true }).props.style),
      }
    }

    // 꼬리 끝(상자 밖 6)과 점(반지름 4) 사이를 4 띄운다.
    const last = await 고르기(3)
    expect((last.box.left as number) + 90 + 6 + 4 + 4).toBeCloseTo(312)
    expect(last.caret.right).toBe(-6)

    const first = await 고르기(0)
    expect((first.box.left as number) - 6 - 4 - 4).toBeCloseTo(0)
    expect(first.caret.left).toBe(-6)
    expect((first.box.top as number) + (first.caret.top as number) + 6).toBeCloseTo(8 + 80 - 80 / 6)
  })
})
