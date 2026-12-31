// 보스 추가 단계의 선택 줄. 이미 고른 보스를 들고 들어오면 칸이 제자리에 바로 서야 한다.
import { act, fireEvent, within } from '@testing-library/react-native'
import { useState } from 'react'
import { Pressable } from 'react-native'
import { getAnimatedStyle } from 'react-native-reanimated'

import { flattenStyle, renderAtom, 기본테마 } from '../../../__tests__/render-atom'
import type { PartyAppointmentBoss } from '@maple-routine/core/types/party-appointment'
import { BossPickerTray, type BossPickerTrayProps } from '../BossPickerTray'

let mock줄프롭: Record<string, unknown> | null = null
let mock묶음프롭: Record<string, unknown>[] = []

// 정렬 라이브러리는 받은 프롭만 붙든다. 여기서 보는 것은 무엇을 넘겼는가다.
jest.mock('react-native-sortables', () => {
  const React = jest.requireActual<typeof import('react')>('react')
  return {
    __esModule: true,
    default: {
      Flex: (props: Record<string, unknown> & { children?: React.ReactNode }) => {
        mock줄프롭 = props
        mock묶음프롭.push(props)
        return React.createElement(React.Fragment, null, props.children)
      },
    },
  }
})

// gesture-handler 의 ScrollView 만 `gesture-<testID>` 를 단 View 로 감싼다. 호스트 요소로는 RN ScrollView 와 구별되지 않기 때문이다.
jest.mock('react-native-gesture-handler', () => {
  const actual = jest.requireActual<typeof import('react-native-gesture-handler')>('react-native-gesture-handler')
  const { ScrollView, View } = jest.requireActual<typeof import('react-native')>('react-native')
  const React = jest.requireActual<typeof import('react')>('react')
  return {
    ...actual,
    ScrollView: React.forwardRef<InstanceType<typeof ScrollView>, { testID?: string }>((props, ref) =>
      React.createElement(View, { testID: `gesture-${props.testID}` }, React.createElement(ScrollView, { ...props, ref })),
    ),
  }
})

const 고른보스: PartyAppointmentBoss[] = [
  { bossKey: 'limbo', difficulty: 'hard', ocid: 'ocid-1' },
  { bossKey: 'bardrix', difficulty: 'hard', ocid: 'ocid-1' },
]

function props(picked: PartyAppointmentBoss[]): BossPickerTrayProps {
  return {
    picked,
    grouped: true,
    countLabel: `${picked.length}개 선택됨`,
    confirmLabel: `${picked.length}개 추가`,
    emptyLabel: '보스를 선택해주세요',
    names: new Map([['ocid-1', '낟낟'], ['ocid-2', '낟넘']]),
    faces: new Map(),
    flight: null,
    onFlightDone: jest.fn(),
    onReorder: jest.fn(),
    onPressItem: jest.fn(),
    onConfirm: jest.fn(),
  }
}

/** 목록을 바꿔 다시 그리는 하네스. `rerender` 는 테마 프로바이더를 벗겨 통째로 다시 마운트한다 */
function Harness(): React.JSX.Element {
  const [picked, setPicked] = useState(고른보스)
  return (
    <>
      <Pressable testID="첫 보스 빼기" onPress={() => setPicked((current) => current.slice(1))} />
      <BossPickerTray {...props(picked)} />
    </>
  )
}

describe('BossPickerTray: 칸 자리 움직임', () => {
  beforeEach(() => {
    mock줄프롭 = null
    mock묶음프롭 = []
  })

  // 단계를 바꾸는 동안 줄이 한 번 더 재어져, 자리 움직임을 켜 두면 칸이 넓게 섰다가 왼쪽으로 미끄러진다(사용자 보고).
  it('들고 들어온 목록에서는 칸 자리를 움직이지 않는다', async () => {
    await renderAtom(<BossPickerTray {...props(고른보스)} />)

    expect(mock줄프롭?.itemsLayoutTransitionMode).toBe('reorder')
  })

  // 빼거나 더해 목록이 바뀐 뒤에는 남은 칸이 새 자리로 미끄러진다.
  it('목록이 바뀐 뒤에는 칸 자리를 움직인다', async () => {
    const view = await renderAtom(<Harness />)

    await act(async () => {
      fireEvent.press(view.getByTestId('첫 보스 빼기'))
    })

    expect(mock줄프롭?.itemsLayoutTransitionMode).toBe('all')
  })
})

const { default: nativeMethods } = jest.requireActual<{ default: { measureInWindow: jest.Mock } }>('@react-native/jest-preset/jest/MockNativeMethods')

// 선택 줄도 캐릭터별로 묶인다. 끌어서 바꾸는 순서는 그 캐릭터 묶음 안에서만이다.
describe('BossPickerTray: 캐릭터 묶음', () => {
  beforeEach(() => {
    mock묶음프롭 = []
  })

  const 섞인보스: PartyAppointmentBoss[] = [
    { bossKey: 'limbo', difficulty: 'hard', ocid: 'ocid-1' },
    { bossKey: 'jupiter', difficulty: 'normal', ocid: 'ocid-2' },
    { bossKey: 'kaling', difficulty: 'normal', ocid: 'ocid-1' },
  ]

  it('캐릭터마다 이름 머리와 정렬 줄이 하나씩 선다', async () => {
    const view = await renderAtom(<BossPickerTray {...props(섞인보스)} />)

    expect(within(view.getByTestId('tray-card-ocid-1')).getByText('낟낟')).toBeTruthy()
    expect(within(view.getByTestId('tray-card-ocid-2')).getByText('낟넘')).toBeTruthy()
    expect(flattenStyle(view.getByTestId('tray-card-ocid-1').props.style).backgroundColor).toBe(기본테마.surface)
    expect(mock묶음프롭.slice(-2).map((one) => (one.children as unknown[]).length)).toEqual([2, 1])
  })

  // 회차 카드의 고리와 같은 부품이라 같은 보스가 두 곳에서 다르게 보이지 않는다.
  it('고른 보스는 난이도 고리와 배지를 단 초상으로 선다', async () => {
    const view = await renderAtom(<BossPickerTray {...props(섞인보스)} />)

    const 낟낟카드 = within(view.getByTestId('tray-card-ocid-1'))
    expect(낟낟카드.getAllByTestId('boss-ring-border', { includeHiddenElements: true })).toHaveLength(2)
    expect(낟낟카드.getByText('하드')).toBeTruthy()
    expect(낟낟카드.getByText('노멀')).toBeTruthy()
  })

  it('묶음 안에서 끌어 옮기면 그 묶음만 바뀐 한 줄을 알린다', async () => {
    const onReorder = jest.fn()
    await renderAtom(<BossPickerTray {...props(섞인보스)} onReorder={onReorder} />)

    const 낟낟줄 = mock묶음프롭[mock묶음프롭.length - 2]!
    ;(낟낟줄.onDragEnd as (p: { fromIndex: number; toIndex: number }) => void)({ fromIndex: 0, toIndex: 1 })

    expect(onReorder.mock.calls[0][0].map((boss: PartyAppointmentBoss) => boss.bossKey)).toEqual(['kaling', 'limbo', 'jupiter'])
  })

  // 라이브러리가 칸을 재기 전에도 묶음 폭이 맞아야 한다. 0 이면 묶음이 접혀 둘째 칸이 옆 묶음 자리에 그려졌다가 제자리로 옮겨 갔다(사용자 보고).
  it('묶음마다 정렬 줄의 폭을 칸 수로 미리 정한다', async () => {
    const view = await renderAtom(<BossPickerTray {...props(섞인보스)} />)

    expect(flattenStyle(view.getByTestId('tray-group-ocid-1').props.style).width).toBe(2 * 50 + 6)
    expect(flattenStyle(view.getByTestId('tray-group-ocid-2').props.style).width).toBe(50)
  })
})

// 날아온 초상과 칸의 고리가 어긋나면 내려앉는 순간 그림이 튄다.
describe('BossPickerTray: 날아가는 초상의 도착점', () => {
  const 셋: PartyAppointmentBoss[] = [
    { bossKey: 'limbo', difficulty: 'hard', ocid: 'ocid-1' },
    { bossKey: 'jupiter', difficulty: 'normal', ocid: 'ocid-2' },
    { bossKey: 'kaling', difficulty: 'normal', ocid: 'ocid-2' },
  ]

  beforeEach(() => {
    jest.useFakeTimers()
    // 선택 줄은 창의 (0, 500) 에 폭 390 으로 있다.
    nativeMethods.measureInWindow.mockImplementation((done: (...box: number[]) => void) => done(0, 500, 390, 84))
  })

  afterEach(() => {
    nativeMethods.measureInWindow.mockReset()
    jest.useRealTimers()
  })

  /** 도착한 초상의 창 기준 왼쪽 위와 한 변 */
  async function 도착(over: Partial<BossPickerTrayProps>): Promise<{ left: number; top: number; size: number }> {
    const from = { left: 100, top: 200, width: 48, height: 48 }
    const boss = 셋[2]!
    const view = await renderAtom(
      <BossPickerTray {...props(셋)} {...over} flight={{ id: 1, boss, from, measureFrom: (done) => done(from) }} />,
    )
    // 출발 자리를 잡는 타이머가 먼저 돌고, 그 상태가 그려진 뒤에 날아간다.
    for (let step = 0; step < 2; step += 1) {
      await act(async () => {
        jest.advanceTimersByTime(1000)
      })
    }
    const 움직임 = getAnimatedStyle(view.getByTestId('flying-portrait') as never).transform as unknown as Record<string, number>[]
    const { translateX, translateY, scale } = Object.assign({}, ...움직임) as Record<string, number>
    const size = 48 * scale!
    return { left: from.left + translateX! + (48 - size) / 2, top: from.top + translateY! + (48 - size) / 2, size }
  }

  it('캐릭터 카드의 안쪽 여백과 고리 안쪽 여백만큼 들어간 끝 고리의 초상에 닿는다', async () => {
    const { left, top, size } = await 도착({})

    // 줄 여백 16, 첫 카드(여백 8 · 이름 열 40 · 간격 8 · 고리 50 · 여백 12)와 카드 사이 8, 둘째 카드의 둘째 고리, 고리 안쪽 여백 6.
    expect(left).toBeCloseTo(16 + (8 + 40 + 8 + 50 + 12) + 8 + (8 + 40 + 8) + (50 + 6) + 6)
    expect(top).toBeCloseTo(500 + 12 + 8 + 6)
    expect(size).toBeCloseTo(38)
  })

  it('묶지 않는 줄은 카드 여백 없이 그 줄의 끝 고리에 닿는다', async () => {
    const { left, top } = await 도착({ grouped: false, names: undefined, faces: undefined })

    expect(left).toBeCloseTo(16 + 2 * (50 + 6) + 6)
    expect(top).toBeCloseTo(500 + 12 + 6)
  })
})

describe('BossPickerTray: 줄이 생기고 사라질 때', () => {
  const 첫보스 = 고른보스[0]!

  function 비행(measureFrom: jest.Mock): BossPickerTrayProps['flight'] {
    return { id: 1, boss: 첫보스, from: { left: 0, top: 0, width: 48, height: 48 }, measureFrom }
  }

  // 줄이 생기며 시트가 올라가는 380ms 를 다 기다리면 첫 보스 하나에 1.2초가 걸렸다(사용자 지적).
  // 이동 곡선이 out(cubic) 이라 180ms 면 89% 가 끝나고, 남은 몫은 출발 직전의 다시 재기가 덮는다.
  it('첫 보스는 180ms 뒤에 타일을 다시 재고 출발한다', async () => {
    jest.useFakeTimers()
    try {
      const measureFrom = jest.fn()
      const view = await renderAtom(<BossPickerTray {...props([첫보스])} flight={비행(measureFrom)} />)

      await act(async () => {
        jest.advanceTimersByTime(170)
      })
      expect(measureFrom).not.toHaveBeenCalled()

      await act(async () => {
        jest.advanceTimersByTime(20)
      })
      expect(measureFrom).toHaveBeenCalled()
      view.unmount()
    } finally {
      jest.useRealTimers()
    }
  })

  // 이탈 애니메이션은 줄을 배치에서 빼고 제자리에 그리는데, 바닥 줄이 그 즉시 줄어 그 자리가
  // 저장 버튼 자리가 된다. 마지막 보스를 뺄 때 초상이 버튼 위로 흘러내렸다(사용자 보고).
  it('선택 줄은 이탈 애니메이션 없이 사라진다', async () => {
    const view = await renderAtom(<BossPickerTray {...props(고른보스)} />)

    const 줄 = view.getByTestId('tray-row')
    expect(줄.props.entering).toBeTruthy()
    expect(줄.props.exiting).toBeUndefined()
  })
})

// 주간 보스 수입 계산기는 캐릭터 하나만 고르고, 줄은 출력 순서를 지킨다. 끌어서 바꾸지 않는다.
describe('BossPickerTray: 묶지 않는 줄', () => {
  beforeEach(() => {
    mock묶음프롭 = []
  })

  it('캐릭터 머리와 카드 없이 한 줄이고 끌기를 끈다', async () => {
    const view = await renderAtom(
      <BossPickerTray {...props(고른보스)} grouped={false} names={undefined} faces={undefined} countLabel="2 / 12" />,
    )

    expect(view.queryByTestId('character-group-label')).toBeNull()
    expect(flattenStyle(view.getByTestId('tray-card-all').props.style).backgroundColor).toBeUndefined()
    expect(mock묶음프롭.slice(-1)[0]?.sortEnabled).toBe(false)
    expect(view.getByText('2 / 12')).toBeTruthy()
  })
})

describe('BossPickerTray: 테두리 없는 바닥', () => {
  it('개수 배지와 버튼 글자는 여는 쪽이 준 것이고, 바닥에 구분선이 없다', async () => {
    const view = await renderAtom(<BossPickerTray {...props(고른보스)} confirmLabel="적용" />)

    expect(view.getByText('2개 선택됨')).toBeTruthy()
    expect(view.getByText('적용')).toBeTruthy()
    expect(flattenStyle(view.getByTestId('tray-surface').props.style).borderTopWidth).toBeUndefined()
  })
})

describe('BossPickerTray: 가로 스크롤', () => {
  // 트레이는 시트 footer 에 서고, footer 도 시트의 Pan 제스처 아래에 있다. RN 기본 ScrollView 면 안드로이드에서 가로 스와이프를 뺏긴다.
  it('선택 줄은 gesture-handler 의 ScrollView 다', async () => {
    const { getByTestId } = await renderAtom(<BossPickerTray {...props(고른보스)} />)

    expect(getByTestId('gesture-tray-scroll')).toBeTruthy()
  })
})
