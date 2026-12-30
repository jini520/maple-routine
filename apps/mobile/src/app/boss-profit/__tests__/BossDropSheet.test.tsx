// 드롭 기록 시트. 지키는 계약을 적는다.
//
// **라이브러리를 세워 둔다(`jest.mock`).** 진짜 `@gorhom/bottom-sheet` 은 레이아웃 측정과 UI 스레드
// 애니메이션 위에 서 있어 jest 에서 시트 내용이 아예 마운트되지 않는다(`BottomSheet.test.tsx` 가
// 적어 둔 사실). 껍데기가 값을 제대로 넘기는지는 그 파일이 보고, 여기서는
// **시트 안에서 무엇을 고르게 하는가**만 본다.
//
// 옮기지 않은 것 셋. ① 하단 바의 안전영역 패딩(**껍데기가
// 준다**) ② 입력 카드 **내부**(`organisms/InputCard` 의 테스트가 갖는다. 여기서는 카드가 그
// 아이템을 들고 열리는지와 값이 그 기록 하나에 붙는지만 본다) ③ 난이도 뱃지의 흐림 정도(값이
// 아니라 그림이라 육안 대조 목록).
import type { ReactNode } from 'react'
import { act, fireEvent, within } from '@testing-library/react-native'
import { StyleSheet } from 'react-native'

// **드랍 연출도 세워 둔다.** 그 오버레이는 `requestAnimationFrame` 루프로 스프라이트를 돌리고
// loop 단계가 **설계상 무한**이라, jest 의 `requestAnimationFrame`
// 대역이 `setTimeout` 이라 테스트가 영원히 안 끝난다. 이 파일이 보는 것은 타일 선택과 `onSave` 라
// 연출은 대상이 아니다. 재생 순서는 `drop-effect-player.test.ts` 가 따로 본다.
// 목이 **같은 testID 를 낸다**. 이 파일에는 "연출이 뜨는가" 를 보는 케이스가 있고, 그 계약은
// 여전히 지켜야 한다. 세우는 것은 재생일 뿐 존재가 아니다.
jest.mock('../../../components/organisms/DropEffectOverlay/DropEffectOverlay', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native')
  const React = jest.requireActual<typeof import('react')>('react')
  return {
    __esModule: true,
    // `accessibilityLabel` 은 안 붙인다. 아이템 이름을 그대로 쓰면 같은 이름의 타일과 충돌해
    // `getByLabelText` 가 둘을 찾는다.
    DropEffectOverlay: () => React.createElement(View, { testID: 'drop-effect-overlay-modal' }),
  }
})

// gesture-handler 의 ScrollView 만 `gesture-<testID>` 를 단 View 로 감싼다. 호스트 요소로는 RN ScrollView 와 구별되지 않기 때문이다.
jest.mock('react-native-gesture-handler', () => {
  const actual = jest.requireActual<typeof import('react-native-gesture-handler')>('react-native-gesture-handler')
  const { ScrollView, View } = jest.requireActual<typeof import('react-native')>('react-native')
  const React = jest.requireActual<typeof import('react')>('react')
  return {
    ...actual,
    // 스크롤 자리를 UI 스레드로 받으려고 reanimated 로 감싸므로 ref 를 받는다.
    ScrollView: React.forwardRef((props: { testID?: string }, ref) =>
      React.createElement(View, { testID: `gesture-${props.testID}` }, React.createElement(ScrollView, { ...props, ref } as never)),
    ),
  }
})

jest.mock('@maple-routine/core/features/app-review/request', () => ({ holdReviewRequest: jest.fn() }))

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
    BottomSheetScrollView: (props: Record<string, unknown>) => React.createElement(ReactNative.View, props),
    // 넘긴 것을 그대로 돌려준다. 시트가 무엇을 넘겼는지는 프롭에서 본다.
    useBottomSheetTimingConfigs: (config: unknown) => config,
    useBottomSheetInternal: () =>
      jest.requireActual<typeof import('../../../components/__tests__/bottom-sheet-internal-fake')>(
        '../../../components/__tests__/bottom-sheet-internal-fake',
      ).fakeBottomSheetInternal(),
    BottomSheetModalProvider: (props: { children: ReactNode }) => props.children,
  }
})

import { useDropEffectStore } from '@maple-routine/core/features/drop-effect/store'

import { installMemoryPreferences } from '../../../navigation/__tests__/memory-preferences'

import { renderOverlay } from '../../../components/__tests__/render-atom'
import { BossDropSheet } from '../BossDropSheet'
import { dropPayoutMeso } from '@maple-routine/core/lib/drop/drop-price'
import type { RecordedDrop } from '@maple-routine/core/types/drops'

// 연출 토글은 전역 스토어라 케이스 사이 오염을 막기 위해 매번 기본값(연출 표시)으로 되돌린다.
// 토글은 저장소까지 내려가므로 포트도 함께 주입한다.
beforeEach(() => {
  installMemoryPreferences()
  useDropEffectStore.setState({ enabled: true })
})

const PRICING = { defaultShare: { mode: 'even' as const, partySize: 3, myShare: 1, sharesTotal: 3 }, characterName: '지내우시', ocid: 'ocid-1' }

function renderSheet(overrides: Partial<React.ComponentProps<typeof BossDropSheet>> = {}) {
  const onSave = jest.fn()
  const onClose = jest.fn()
  const result = renderOverlay(
    <BossDropSheet
      bossKey="lotus"
      difficulty="hard"
      isComplete
      // 패치 전 주다. 교환권이 서고 소울 에테르가 안 선다.
      periodKey="2026-09-10"
      initialDrops={[]}
      onSave={onSave}
      onClose={onClose}
      {...overrides}
    />,
  )
  return { result, onSave, onClose }
}

describe('BossDropSheet: 타일 선택', () => {
  it('일반 아이템을 토글하고 추가 완료 시 onSave 에 기록이 담긴다', async () => {
    const { result, onSave, onClose } = renderSheet()
    const { getByLabelText, getByText } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('루즈 컨트롤 머신 마크'))
    })
    await act(async () => {
      fireEvent.press(getByText(/추가 완료/))
    })

    expect(onSave).toHaveBeenCalledWith([
      {
        dropRecordId: null,
        category: 'equipment',
        itemKey: 'loose_control_machine_mark',
        itemName: '루즈 컨트롤 머신 마크',
        quantity: 1,
      },
    ])
    expect(onClose).toHaveBeenCalled()
  })

  it('다시 누르면 선택이 풀린다', async () => {
    const { result, onSave } = renderSheet()
    const { getByLabelText, getByText } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('루즈 컨트롤 머신 마크'))
    })
    await act(async () => {
      fireEvent.press(getByLabelText('루즈 컨트롤 머신 마크'))
    })
    await act(async () => {
      fireEvent.press(getByText('추가 완료'))
    })

    expect(onSave).toHaveBeenCalledWith([])
  })

  it('고정 드롭은 읽기 전용이라 기록에 담기지 않는다', async () => {
    const { result, onSave } = renderSheet()
    const { getByText } = await result

    await act(async () => {
      fireEvent.press(getByText('추가 완료'))
    })

    expect(getByText('고정')).toBeTruthy()
    expect(onSave).toHaveBeenCalledWith([])
  })

  // 안드로이드에서만 보이는 결함이라 jest 에서는 스와이프를 재현할 수 없다. 대신 줄이 어느 ScrollView 인지를 본다.
  it('타일 줄은 gesture-handler 의 ScrollView 라서 시트 제스처에 가로 스와이프를 뺏기지 않는다', async () => {
    const { result } = renderSheet()
    const { getByTestId } = await result

    expect(getByTestId('gesture-drop-tile-row-equipment')).toBeTruthy()
    expect(getByTestId('gesture-drop-tile-row-consumable')).toBeTruthy()
  })
})

// jest 는 글자 폭을 재지 않으므로 배지가 실제로 몇 줄인지 대신 그 폭을 무엇이 정하는지 본다.
describe('BossDropSheet: 배지 자리', () => {
  const HIDDEN = { includeHiddenElements: true }

  // 왼쪽이나 오른쪽 하나만 정한 absolute 배지는 Yoga 가 그림 폭(32)까지로 묶어 `240개` 가 두 줄로 나뉘었다.
  it('고정 보상의 수량 배지는 그림 아래 가운데에 걸치고, 폭이 그림 폭에 묶이지 않는다', async () => {
    const { result } = renderSheet()
    const { getAllByTestId } = await result
    const slots = getAllByTestId('fixed-drop-count', HIDDEN)

    expect(slots.length).toBeGreaterThan(0)
    for (const slot of slots) {
      const { left, right } = StyleSheet.flatten(slot.props.style) as { left: number; right: number }
      expect(left).toBe(right)
      expect(left).toBeLessThan(0)
      expect(slot).toHaveStyle({ position: 'absolute', alignItems: 'center' })
      expect(within(slot).getByText(/^\d+개$/, HIDDEN).props.numberOfLines).toBe(1)
    }
  })

  it('고정 보상의 난이도 배지는 칸 위에 떠서 아이템 목록 폭을 차지하지 않는다', async () => {
    const { result } = renderSheet()
    const { getByTestId } = await result

    expect(getByTestId('fixed-drop-badge-hard', HIDDEN)).toHaveStyle({ position: 'absolute' })
  })

  // 아래쪽은 값을 매기면 금액 알약이 덮는다.
  it('반지 레벨 배지는 그림 위쪽에 붙는다', async () => {
    const { result } = renderSheet({
      bossKey: 'gloom',
      difficulty: 'chaos',
      initialDrops: [
        { dropRecordId: null,
          category: 'consumable',
          itemKey: 'restraint_ring',
          itemName: '리스트레인트 링',
          boxOriginKey: 'black_boss_ring_box',
          boxOrigin: '흑옥의 보스 반지 상자',
          ringLevel: 4,
          quantity: 1,
        },
      ],
    })
    const { getByTestId } = await result
    const badge = getByTestId('drop-tile-ring-level', HIDDEN)

    expect(within(badge).getByText('lv4', HIDDEN)).toBeTruthy()
    expect(StyleSheet.flatten(badge.props.style)).toEqual(expect.objectContaining({ position: 'absolute', top: expect.any(Number) }))
    expect(StyleSheet.flatten(badge.props.style)).not.toHaveProperty('bottom')
  })
})

describe('BossDropSheet: 난이도 표시', () => {
  it('완료면 난이도를 고를 수 없고 완료 난이도만 보여준다', async () => {
    const { result } = renderSheet()
    const { getAllByText, queryByLabelText } = await result

    // 고정 드롭 카드에도 난이도 뱃지가 있어 글자는 여럿이다. 여기서 보는 것은 **누를 수 있는가**다.
    expect(getAllByText('하드').length).toBeGreaterThan(0)
    expect(queryByLabelText(/난이도 하드, 눌러서 바꾸기/)).toBeNull()
  })

  it('미완료면 난이도 고르개를 펼쳐 드롭 표의 난이도를 고른다', async () => {
    const { result } = renderSheet({ isComplete: false })
    const { getByLabelText } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('스우 난이도 하드, 눌러서 바꾸기'))
    })

    expect(getByLabelText('스우 하드').props.accessibilityState.checked).toBe(true)
    expect(getByLabelText('스우 노멀').props.accessibilityState.checked).toBe(false)
  })

  it('난이도를 바꾸면 그 난이도에 없는 선택은 초기화된다', async () => {
    const { result, onSave } = renderSheet({ isComplete: false })
    const { getByLabelText, getByText } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('루즈 컨트롤 머신 마크'))
    })
    await act(async () => {
      fireEvent.press(getByLabelText('스우 난이도 하드, 눌러서 바꾸기'))
    })
    await act(async () => {
      fireEvent.press(getByLabelText('스우 노멀'))
    })
    await act(async () => {
      fireEvent.press(getByText('추가 완료'))
    })

    expect(onSave).toHaveBeenCalledWith([])
  })
})

// 2026-09-17 패치. 시트는 그 행의 기간에 나오는 아이템과 고정 보상만 세운다.
describe('BossDropSheet: 기간', () => {
  // 패치는 09-17 오전 10시인데 그 주는 00:00 에 열린다. 시트는 시계까지 보므로 시계를 고정하지
  // 않으면 이 스위트가 하루의 어느 때에 도느냐로 답이 갈린다.
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(new Date('2026-09-17T10:00:00+09:00'))
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  it('패치 뒤의 주에는 교환권 대신 소울 에테르가 선다', async () => {
    const { result } = renderSheet({ bossKey: 'kaling', difficulty: 'normal', periodKey: '2026-09-17' })
    const { getByLabelText, queryByLabelText } = await result

    expect(getByLabelText('1단계 소울 에테르')).toBeTruthy()
    expect(queryByLabelText('매지컬 무기 주문서 교환권')).toBeNull()
  })

  it('패치 전의 주는 그대로다', async () => {
    const { result } = renderSheet({ bossKey: 'kaling', difficulty: 'normal', periodKey: '2026-09-10' })
    const { getByLabelText, queryByLabelText } = await result

    expect(getByLabelText('매지컬 무기 주문서 교환권')).toBeTruthy()
    expect(queryByLabelText('1단계 소울 에테르')).toBeNull()
  })

  it('고정 보상도 그 주의 것을 보여 준다 (데미안 하드 메멘토 실버 큐브)', async () => {
    const 전 = await renderSheet({ bossKey: 'damien', difficulty: 'hard', periodKey: '2026-09-10' }).result
    expect(전.queryByLabelText('메멘토 실버 큐브')).not.toBeNull()

    const 후 = await renderSheet({ bossKey: 'damien', difficulty: 'hard', periodKey: '2026-09-17' }).result
    expect(후.queryByLabelText('메멘토 실버 큐브')).toBeNull()
  })
})

describe('BossDropSheet: 드롭 연출', () => {
  it('토글은 연출이 켜져 있을 때 켜짐이다(반전 회귀 방지)', async () => {
    const { result } = renderSheet()
    const { getByLabelText } = await result

    expect(getByLabelText('드롭 연출').props.accessibilityState.checked).toBe(true)
  })

  it('누르면 스토어 값이 뒤집힌다', async () => {
    const { result } = renderSheet()
    const { getByLabelText } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('드롭 연출'))
    })

    expect(useDropEffectStore.getState().enabled).toBe(false)
  })

  it('연출이 꺼져 있으면 고가 아이템을 추가해도 오버레이가 뜨지 않는다', async () => {
    useDropEffectStore.setState({ enabled: false })
    const { result } = renderSheet()
    const { getByLabelText, queryByTestId } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('루즈 컨트롤 머신 마크'))
    })

    expect(queryByTestId('drop-effect-overlay-modal')).toBeNull()
  })

  it('연출이 켜져 있으면 고가 아이템 추가에 오버레이가 뜬다', async () => {
    const { result } = renderSheet()
    const { getByLabelText, getByTestId } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('루즈 컨트롤 머신 마크'))
    })

    expect(getByTestId('drop-effect-overlay-modal')).toBeTruthy()
  })

  // 연출 위에 리뷰 팝업이 뜨면 연출을 가린다. 연출이 서 있는 동안만 미루고, 시트가 닫히면 풀어 준다.
  it('연출이 서 있는 동안 리뷰 요청을 미루고, 시트가 닫히면 푼다', async () => {
    const { holdReviewRequest } = jest.requireMock('@maple-routine/core/features/app-review/request') as { holdReviewRequest: jest.Mock }
    const release = jest.fn()
    holdReviewRequest.mockReset().mockReturnValue(release)
    const { result } = renderSheet()
    const { getByLabelText, unmount } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('루즈 컨트롤 머신 마크'))
    })
    expect(holdReviewRequest).toHaveBeenCalledTimes(1)
    expect(release).not.toHaveBeenCalled()

    await unmount()
    expect(release).toHaveBeenCalledTimes(1)
  })
})

describe('BossDropSheet: 상자 드릴다운', () => {
  it('반지 상자를 탭하면 반지와 등급을 골라 기록한다', async () => {
    const { result, onSave } = renderSheet({ bossKey: 'gloom', difficulty: 'chaos' })
    const { getByLabelText, getByText } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('흑옥의 보스 반지 상자'))
    })
    // 드릴다운. 시트는 살아 있고 내용만 갈렸다.
    expect(getByText('흑옥의 보스 반지 상자')).toBeTruthy()

    await act(async () => {
      fireEvent.press(getByLabelText('리스트레인트 링'))
    })
    await act(async () => {
      fireEvent.press(getByLabelText('4레벨'))
    })
    await act(async () => {
      fireEvent.press(getByText('이 결과로 기록'))
    })
    await act(async () => {
      fireEvent.press(getByText(/추가 완료/))
    })

    expect(onSave).toHaveBeenCalledWith([
      expect.objectContaining({
        itemKey: 'restraint_ring',
        itemName: '리스트레인트 링',
        boxOriginKey: 'black_boss_ring_box',
        boxOrigin: '흑옥의 보스 반지 상자',
        ringLevel: 4,
      }),
    ])
  })

  it('결과가 지정된 상자를 다시 탭하면 드릴다운 없이 선택을 제거한다', async () => {
    const { result, onSave } = renderSheet({ bossKey: 'gloom', difficulty: 'chaos' })
    const { getByLabelText, getByText, queryByText } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('흑옥의 보스 반지 상자'))
    })
    await act(async () => {
      fireEvent.press(getByLabelText('리스트레인트 링'))
    })
    await act(async () => {
      fireEvent.press(getByLabelText('4레벨'))
    })
    await act(async () => {
      fireEvent.press(getByText('이 결과로 기록'))
    })

    // 타일이 결과 아이템 이름으로 바뀌어 있다. 그걸 다시 누르면 제거다.
    await act(async () => {
      fireEvent.press(getByLabelText('리스트레인트 링'))
    })
    await act(async () => {
      fireEvent.press(getByText('추가 완료'))
    })

    expect(queryByText('이 결과로 기록')).toBeNull()
    expect(onSave).toHaveBeenCalledWith([])
  })

  // 버튼이 바닥 줄에 서야 시트 아래 모서리와 같은 간격으로 선다. 고르기 전에는 누를 수 없다.
  it('이 결과로 기록 은 바닥 줄의 버튼이고, 반지를 고르기 전에는 꺼져 있다', async () => {
    const { result } = renderSheet({ bossKey: 'gloom', difficulty: 'chaos' })
    const { getByLabelText, getByTestId } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('흑옥의 보스 반지 상자'))
    })

    const 버튼 = within(getByTestId('bottom-sheet-footer')).getByLabelText('이 결과로 기록')
    expect(버튼.props.accessibilityState.disabled).toBe(true)

    await act(async () => {
      fireEvent.press(getByLabelText('리스트레인트 링'))
    })
    await act(async () => {
      fireEvent.press(getByLabelText('4레벨'))
    })

    expect(
      within(getByTestId('bottom-sheet-footer')).getByLabelText('이 결과로 기록').props.accessibilityState.disabled,
    ).toBe(false)
  })

  // 레벨은 고르기 전까지 아무것도 골라져 있지 않다. 늘 하나가 골라져 있는 세그먼트를 쓰지 않는 이유다.
  it('레벨은 처음에 아무것도 골라져 있지 않고, 누르면 그것 하나만 골라진다', async () => {
    const { result } = renderSheet({ bossKey: 'gloom', difficulty: 'chaos' })
    const { getByLabelText } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('흑옥의 보스 반지 상자'))
    })
    expect(getByLabelText('3레벨').props.accessibilityState.selected).toBe(false)
    expect(getByLabelText('4레벨').props.accessibilityState.selected).toBe(false)

    await act(async () => {
      fireEvent.press(getByLabelText('4레벨'))
    })
    expect(getByLabelText('3레벨').props.accessibilityState.selected).toBe(false)
    expect(getByLabelText('4레벨').props.accessibilityState.selected).toBe(true)
  })

  // 연마석은 반지가 아니라 레벨이 없다. 레벨을 고르게 두면 없는 값을 적게 된다.
  it('연마석을 고르면 레벨을 고를 수 없고 레벨 없이 기록한다', async () => {
    const { result } = renderSheet({ bossKey: 'first_adversary', difficulty: 'hard' })
    const { getByLabelText, getByTestId } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('생명의 보스 반지 상자'))
    })
    await act(async () => {
      fireEvent.press(getByLabelText('생명의 연마석'))
    })

    expect(getByLabelText('3레벨').props.accessibilityState.disabled).toBe(true)
    expect(
      within(getByTestId('bottom-sheet-footer')).getByLabelText('이 결과로 기록').props.accessibilityState.disabled,
    ).toBe(false)
  })

  // 표시는 그림이라 스크린리더에서 숨긴다. 그래서 숨은 요소까지 찾는다.
  it('결과를 고르기 전의 상자 타일에만 `?` 배지가 붙는다', async () => {
    const { result } = renderSheet({ bossKey: 'gloom', difficulty: 'chaos' })
    const { getByLabelText, getByText, queryByTestId } = await result

    expect(queryByTestId('drop-tile-box-mark-black_boss_ring_box', { includeHiddenElements: true })).toBeTruthy()

    await act(async () => {
      fireEvent.press(getByLabelText('흑옥의 보스 반지 상자'))
    })
    await act(async () => {
      fireEvent.press(getByLabelText('리스트레인트 링'))
    })
    await act(async () => {
      fireEvent.press(getByLabelText('4레벨'))
    })
    await act(async () => {
      fireEvent.press(getByText('이 결과로 기록'))
    })

    expect(queryByTestId('drop-tile-box-mark-black_boss_ring_box', { includeHiddenElements: true })).toBeNull()
  })

  // 타일은 기록의 key 로 찾은 지금 이름을 보인다. 적을 때의 이름이 달라도 따라온다.
  it('기록된 상자 결과는 적어 둔 이름이 아니라 key 로 찾은 이름으로 선다', async () => {
    const { result } = renderSheet({
      bossKey: 'gloom',
      difficulty: 'chaos',
      initialDrops: [
        { dropRecordId: null,
          category: 'consumable',
          itemKey: 'restraint_ring',
          itemName: '옛 반지 이름',
          boxOriginKey: 'black_boss_ring_box',
          boxOrigin: '옛 상자 이름',
          ringLevel: 4,
          quantity: 1,
        },
      ],
    })
    const { getByLabelText, queryByLabelText } = await result

    expect(getByLabelText('리스트레인트 링').props.accessibilityState.selected).toBe(true)
    expect(queryByLabelText('옛 반지 이름')).toBeNull()
  })
})

// 이관이 이름을 못 찾아 key 가 빈 옛 기록. 판정할 key 가 없으므로 지우지 않는다(사용자 결정 2026-09-15).
describe('BossDropSheet: key 가 없는 옛 기록', () => {
  const 옛기록 = { dropRecordId: null, category: 'consumable' as const, itemKey: null, itemName: '익셉셔널 해머', quantity: 1 }

  it('난이도를 바꿔도 남고 저장에 그대로 실린다', async () => {
    const { result, onSave } = renderSheet({ isComplete: false, initialDrops: [옛기록] })
    const { getByLabelText, getByText } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('스우 난이도 하드, 눌러서 바꾸기'))
    })
    await act(async () => {
      fireEvent.press(getByLabelText('스우 노멀'))
    })
    await act(async () => {
      fireEvent.press(getByText('추가 완료 · 1개'))
    })

    expect(onSave).toHaveBeenCalledWith([옛기록])
  })

  it('다른 타일을 골라도 옛 기록이 풀리지 않는다', async () => {
    const { result, onSave } = renderSheet({ initialDrops: [옛기록] })
    const { getByLabelText, getByText } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('루즈 컨트롤 머신 마크'))
    })
    await act(async () => {
      fireEvent.press(getByText('추가 완료 · 2개'))
    })

    expect(onSave).toHaveBeenCalledWith([옛기록, expect.objectContaining({ itemKey: 'loose_control_machine_mark' })])
  })
})

describe('BossDropSheet: 시트 안 가격 입력', () => {
  it('아이템을 기록하면 가격을 물어본다. 기록 자체는 막지 않는다', async () => {
    const { result } = renderSheet({ pricing: PRICING })
    const { getByLabelText, getByTestId, getByText } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('루즈 컨트롤 머신 마크'))
    })

    expect(getByTestId('drop-price-prompt')).toBeTruthy()
    // 기록은 이미 끝났다. 물음이 그것을 막지 않는다(탭 즉시 기록).
    expect(getByText('추가 완료 · 1개')).toBeTruthy()
  })

  it('이름은 **가장 먼저 고른** 미입력 건으로 고정된다. 이어 찍어도 안 갈아탄다', async () => {
    // 한 난이도에 선택 가능한 장비가 둘인 보스라야 이 경우를 만들 수 있다.
    const { result } = renderSheet({ bossKey: 'gloom', difficulty: 'chaos', pricing: PRICING })
    const { getByLabelText, getByText } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('거대한 공포'))
    })
    expect(getByText('거대한 공포가 선택되었습니다')).toBeTruthy()

    await act(async () => {
      fireEvent.press(getByLabelText('에스텔라 이어링'))
    })
    expect(getByText('거대한 공포 외 1건이 선택되었습니다')).toBeTruthy()
  })

  it('받침에 따라 이/가 를 고른다', async () => {
    const { result } = renderSheet({ pricing: PRICING })
    const { getByLabelText, getByText } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('루즈 컨트롤 머신 마크'))
    })

    expect(getByText('루즈 컨트롤 머신 마크가 선택되었습니다')).toBeTruthy()
  })

  /** 줄은 고른 것이 있는 한 선다. 치우는 방법은 없다(사용자 지정 · `나중에` 를 없앴다). */
  it('가격 입력을 눌러도 줄이 안 사라진다. 나중에 버튼은 없다', async () => {
    const { result } = renderSheet({ pricing: PRICING })
    const { getByLabelText, getByTestId, getByText, queryByText } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('루즈 컨트롤 머신 마크'))
    })
    expect(queryByText('나중에')).toBeNull()

    await act(async () => {
      fireEvent.press(getByText('가격 입력'))
    })
    await act(async () => {
      fireEvent.press(getByTestId('input-card-close'))
    })

    expect(getByTestId('drop-price-prompt')).toBeTruthy()
  })

  describe('다 정하면 줄이 그것을 말한다', () => {
    it('미입력이 없으면 문구와 버튼이 바뀐다. 기록 안함도 정한 것이다', async () => {
      const { result } = renderSheet({ bossKey: 'gloom', difficulty: 'chaos', pricing: PRICING })
      const view = await result

      await act(async () => {
        fireEvent.press(view.getByLabelText('거대한 공포'))
      })
      await act(async () => {
        fireEvent.press(view.getByLabelText('에스텔라 이어링'))
      })
      await act(async () => {
        fireEvent.press(view.getByText('가격 입력'))
      })
      await act(async () => {
        fireEvent.changeText(view.getByTestId('input-card-value'), '100')
      })
      await act(async () => {
        fireEvent.press(view.getByTestId('input-card-confirm'))
      })
      // 둘째는 기록 안함으로 끝낸다. 그래도 정한 것이다.
      await act(async () => {
        fireEvent.press(view.getByTestId('input-card-exclude'))
      })

      expect(view.getByText('모든 아이템의 가격을 입력했습니다')).toBeTruthy()
      // 딸린 줄이 셈 둘을 나란히 적는다.
      expect(view.getByText('가격 입력 1건 · 기록 안함 1건')).toBeTruthy()
      expect(view.getByText('가격 수정')).toBeTruthy()
      expect(view.queryByText('가격 입력')).toBeNull()
    })

    it('가격 수정은 고른 것 전체를 처음부터 다시 돈다', async () => {
      const { result } = renderSheet({
        pricing: PRICING,
        initialDrops: [
          { dropRecordId: null,
            category: 'equipment',
            itemKey: 'loose_control_machine_mark',
            itemName: '루즈 컨트롤 머신 마크',
            quantity: 1,
            priceState: 'entered',
            priceMeso: 100,
            priceShare: 1,
          },
        ],
      })
      const view = await result

      await act(async () => {
        fireEvent.press(view.getByText('가격 수정'))
      })

      // 이미 매긴 값을 씨앗으로 들고 연다. 내 비율이 1 이라 `기본` 으로 열린다.
      expect(view.getByTestId('input-card-value').props.value).toBe('100')
      expect(view.getByText('파티 인원')).toBeTruthy()
    })
  })

  // 가운데 있던 가격 입력 시트를 걷었다. 누르기가 넷에서 둘이 된다.
  it('"가격 입력" 은 시트를 안 닫고 카드를 곧장 연다', async () => {
    const { result, onClose } = renderSheet({ pricing: PRICING })
    const { getByLabelText, getByTestId, getByText } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('루즈 컨트롤 머신 마크'))
    })
    await act(async () => {
      fireEvent.press(getByText('가격 입력'))
    })

    expect(getByTestId('input-card-value')).toBeTruthy()
    expect(getByTestId('input-card-label').props.children[0]).toBe('루즈 컨트롤 머신 마크')
    expect(onClose).not.toHaveBeenCalled()
    // 시트는 살아 있다. 카드를 닫으면 고르던 자리로 돌아온다.
    expect(getByText('추가 완료 · 1개')).toBeTruthy()
  })

  it('카드가 분배를 함께 받는다. 기본으로 열리고 인원이 그 보스의 기본 인원이다', async () => {
    const { result } = renderSheet({ pricing: PRICING })
    const { getByLabelText, getByText, queryByTestId } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('루즈 컨트롤 머신 마크'))
    })
    await act(async () => {
      fireEvent.press(getByText('가격 입력'))
    })

    expect(getByText('분배 방식')).toBeTruthy()
    expect(getByText('파티 인원')).toBeTruthy()
    expect(queryByTestId('input-card-share-percent')).toBeNull()
  })

  /** 머리가 그 아이템을 말한다. 판매 가격 이라는 말은 이미 누른 버튼이 했다. */
  it('카드 머리는 아이템 이름이고 맥락 줄은 캐릭터 · 보스다', async () => {
    const { result } = renderSheet({ pricing: PRICING })
    const { getByLabelText, getByTestId, getByText } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('루즈 컨트롤 머신 마크'))
    })
    await act(async () => {
      fireEvent.press(getByText('가격 입력'))
    })

    expect(getByTestId('input-card-label').props.children[0]).toBe('루즈 컨트롤 머신 마크')
    expect(getByTestId('input-card-context').props.children).toBe('지내우시 · 스우')
  })

  it('카드에서 값을 매기면 그 기록에만 붙는다. 배지가 그 사실을 말한다', async () => {
    const { result, onSave } = renderSheet({ pricing: PRICING })
    const { getByLabelText, getAllByLabelText, getByTestId, getByText } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('루즈 컨트롤 머신 마크'))
    })
    await act(async () => {
      fireEvent.press(getByText('가격 입력'))
    })
    await act(async () => {
      fireEvent.changeText(getByTestId('input-card-value'), '100')
    })
    await act(async () => {
      // `비율` 의 씨앗은 2 / 3 이다. % 칸을 안 건드리면 그 비율 그대로 저장된다.
      fireEvent.press(getByText('비율'))
    })
    await act(async () => {
      fireEvent.press(getByTestId('input-card-confirm'))
    })

    expect(getAllByLabelText('가격 입력됨')).toHaveLength(1)

    await act(async () => {
      fireEvent.press(getByText('추가 완료 · 1개'))
    })
    expect(onSave).toHaveBeenCalledWith([
      expect.objectContaining({
        itemKey: 'loose_control_machine_mark',
        itemName: '루즈 컨트롤 머신 마크',
        priceState: 'entered',
        priceMeso: 100,
        priceShare: 3,
        priceMyShare: 2,
      }),
    ])
  })

  // 균등 기록에 비율 칸 값이 남으면 수수료가 있을 때 계산기와 다른 몫이 나온다.
  it('기본으로 매기면 내 비율 칸을 비워 저장한다', async () => {
    const { result, onSave } = renderSheet({ pricing: PRICING })
    const { getByLabelText, getByTestId, getByText } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('루즈 컨트롤 머신 마크'))
    })
    await act(async () => {
      fireEvent.press(getByText('가격 입력'))
    })
    await act(async () => {
      fireEvent.changeText(getByTestId('input-card-value'), '100')
    })
    await act(async () => {
      fireEvent.press(getByTestId('input-card-confirm'))
    })
    await act(async () => {
      fireEvent.press(getByText('추가 완료 · 1개'))
    })

    const [saved] = onSave.mock.calls[0][0]
    expect(saved).toEqual(expect.objectContaining({ priceSplitMode: 'even', pricePartySize: 3 }))
    expect(saved.priceMyShare).toBeUndefined()
  })

  // DB 를 열 때마다 도는 백필이 가격 없는 드롭의 방식 칸도 `even` 으로 채운다. 그 값을 믿으면
  // 결정석 비율을 정해 둔 보스도 기본으로 열린다.
  it('값을 안 매긴 드롭은 분배 처음 값으로 연다', async () => {
    const { result, onSave } = renderSheet({
      pricing: { ...PRICING, defaultShare: { mode: 'ratio', partySize: 2, myShare: 3, sharesTotal: 4 } },
      initialDrops: [
        {
          dropRecordId: null,
          category: 'equipment',
          itemKey: 'loose_control_machine_mark',
          itemName: '루즈 컨트롤 머신 마크',
          quantity: 1,
        },
      ],
    })
    const { getByTestId, getByText } = await result

    await act(async () => {
      fireEvent.press(getByText('가격 입력'))
    })
    expect(getByTestId('input-card-share-percent')).toBeTruthy()
    await act(async () => {
      fireEvent.changeText(getByTestId('input-card-value'), '100')
    })
    await act(async () => {
      fireEvent.press(getByTestId('input-card-confirm'))
    })
    await act(async () => {
      fireEvent.press(getByText(/추가 완료/))
    })

    const [saved] = onSave.mock.calls[0][0]
    expect(saved).toEqual(
      expect.objectContaining({ priceSplitMode: 'ratio', priceShare: 4, priceMyShare: 3, pricePartySize: 2 }),
    )
  })

  // 친 % 는 비율 합 100000 으로 저장한다. 카드의 받는 금액은 저장 뒤 타일 알약에 적힐 금액과 같아야 한다.
  it('비율에서 친 % 를 저장하고, 카드의 받는 금액이 저장한 기록의 금액과 같다', async () => {
    const { result, onSave } = renderSheet({
      pricing: { ...PRICING, defaultShare: { mode: 'ratio', partySize: 2, myShare: 3, sharesTotal: 4 } },
      initialDrops: [
        { dropRecordId: null, category: 'equipment', itemKey: 'loose_control_machine_mark', itemName: '루즈 컨트롤 머신 마크', quantity: 1 },
      ],
    })
    const { getByTestId, getByText } = await result

    await act(async () => {
      fireEvent.press(getByText('가격 입력'))
    })
    await act(async () => {
      fireEvent.changeText(getByTestId('input-card-share-percent'), '85')
    })
    await act(async () => {
      fireEvent.changeText(getByTestId('input-card-value'), '3000000000')
    })
    const 카드금액 = getByTestId('input-card-payout').props.children[0] as string
    await act(async () => {
      fireEvent.press(getByTestId('input-card-confirm'))
    })
    await act(async () => {
      fireEvent.press(getByText(/추가 완료/))
    })

    const [saved] = onSave.mock.calls[0][0]
    expect(saved).toEqual(expect.objectContaining({ priceSplitMode: 'ratio', priceShare: 100_000, priceMyShare: 85_000 }))
    expect(카드금액).toBe(dropPayoutMeso(saved).toLocaleString())
  })

  // 0메소는 매긴 것이 아니다. 저장하면 앱은 매긴 것, 서버는 미입력으로 봐서 상태가 갈렸다.
  it('0 을 넣고 넘기면 값을 매기지 않는다', async () => {
    const { result, onSave } = renderSheet({
      pricing: PRICING,
      initialDrops: [
        { dropRecordId: null, category: 'equipment', itemKey: 'loose_control_machine_mark', itemName: '루즈 컨트롤 머신 마크', quantity: 1 },
      ],
    })
    const { getByTestId, getByText } = await result

    await act(async () => {
      fireEvent.press(getByText('가격 입력'))
    })
    await act(async () => {
      fireEvent.changeText(getByTestId('input-card-value'), '0')
    })
    await act(async () => {
      fireEvent.press(getByTestId('input-card-confirm'))
    })
    await act(async () => {
      fireEvent.press(getByText(/추가 완료/))
    })

    const [saved] = onSave.mock.calls[0][0]
    expect(saved.priceState).toBeUndefined()
    expect(saved.priceMeso).toBeUndefined()
  })

  it('카드의 기록 안함은 값 없이 그 결정만 쓴다', async () => {
    const { result, onSave } = renderSheet({ pricing: PRICING })
    const { getByLabelText, getByTestId, getByText, queryByLabelText } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('루즈 컨트롤 머신 마크'))
    })
    await act(async () => {
      fireEvent.press(getByText('가격 입력'))
    })
    await act(async () => {
      fireEvent.press(getByTestId('input-card-exclude'))
    })

    // 기록된 가격이 아니라 표식이 없다.
    expect(queryByLabelText('가격 입력됨')).toBeNull()

    await act(async () => {
      fireEvent.press(getByText('추가 완료 · 1개'))
    })
    expect(onSave).toHaveBeenCalledWith([
      expect.objectContaining({ itemKey: 'loose_control_machine_mark', priceState: 'excluded' }),
    ])
  })

  describe('여러 건을 이어 받는다', () => {
    /** 장비 둘이 서는 보스. 둘을 찍어 놓고 연쇄를 본다. */
    async function 둘찍기() {
      const { result, onSave } = renderSheet({ bossKey: 'gloom', difficulty: 'chaos', pricing: PRICING })
      const view = await result
      await act(async () => {
        fireEvent.press(view.getByLabelText('거대한 공포'))
      })
      await act(async () => {
        fireEvent.press(view.getByLabelText('에스텔라 이어링'))
      })
      return { view, onSave }
    }

    it('둘 이상이면 확인 줄이 `외 n건` 으로 센다', async () => {
      const { view } = await 둘찍기()

      expect(view.getByText('거대한 공포 외 1건이 선택되었습니다')).toBeTruthy()
    })

    /** 버튼 글자가 **지금 누르면 무슨 일이 나는가**를 말한다. 저장과 다음을 가르지 않는다. */
    it('빈 칸이면 다음, 값을 치면 저장 후 다음이다', async () => {
      const { view } = await 둘찍기()

      await act(async () => {
        fireEvent.press(view.getByText('가격 입력'))
      })
      // 값을 안 매긴 첫 건이 먼저다. 찍은 차례가 곧 그 차례다.
      expect(view.getByTestId('input-card-label').props.children[0]).toBe('거대한 공포')
      expect(view.getByText('다음(2/2)')).toBeTruthy()

      await act(async () => {
        fireEvent.changeText(view.getByTestId('input-card-value'), '100')
      })
      expect(view.getByText('저장 후 다음(2/2)')).toBeTruthy()

      await act(async () => {
        fireEvent.press(view.getByTestId('input-card-confirm'))
      })
      expect(view.getByTestId('input-card-label').props.children[0]).toBe('에스텔라 이어링')
    })

    /** 마지막 자리는 갈 곳이 없다. 버튼이 세는 것은 **정해질 가격의 개수**다. */
    it('마지막 자리에서는 t개 입력 완료다. 누르면 닫힌다', async () => {
      const { view, onSave } = await 둘찍기()

      await act(async () => {
        fireEvent.press(view.getByText('가격 입력'))
      })
      await act(async () => {
        fireEvent.changeText(view.getByTestId('input-card-value'), '100')
      })
      await act(async () => {
        fireEvent.press(view.getByTestId('input-card-confirm'))
      })

      // 한 건이 이미 들었고 지금 칸은 비었다.
      expect(view.getByText('1개 입력 완료')).toBeTruthy()
      await act(async () => {
        fireEvent.changeText(view.getByTestId('input-card-value'), '200')
      })
      expect(view.getByText('2개 입력 완료')).toBeTruthy()

      await act(async () => {
        fireEvent.press(view.getByTestId('input-card-confirm'))
      })
      expect(view.queryByTestId('input-card-value')).toBeNull()

      await act(async () => {
        fireEvent.press(view.getByText('추가 완료 · 2개'))
      })
      expect(onSave).toHaveBeenCalledWith([
        expect.objectContaining({ itemName: '거대한 공포', priceMeso: 100 }),
        expect.objectContaining({ itemName: '에스텔라 이어링', priceMeso: 200 }),
      ])
    })

    it('빈 칸으로 넘기면 아무것도 안 쓴다', async () => {
      const { view, onSave } = await 둘찍기()

      await act(async () => {
        fireEvent.press(view.getByText('가격 입력'))
      })
      await act(async () => {
        fireEvent.press(view.getByTestId('input-card-confirm'))
      })
      await act(async () => {
        fireEvent.press(view.getByTestId('input-card-close'))
      })
      await act(async () => {
        fireEvent.press(view.getByText('추가 완료 · 2개'))
      })

      const saved = onSave.mock.calls[0]?.[0] as { itemName: string; priceState?: string }[]
      expect(saved.map((drop) => [drop.itemName, drop.priceState])).toEqual([
        ['거대한 공포', undefined],
        ['에스텔라 이어링', undefined],
      ])
    })

    describe('이전으로 돌아간다', () => {
      it('첫 자리에는 이전이 안 선다', async () => {
        const { view } = await 둘찍기()

        await act(async () => {
          fireEvent.press(view.getByText('가격 입력'))
        })

        expect(view.queryByTestId('input-card-prev')).toBeNull()
      })

      it('둘째 자리의 이전은 첫 자리를 가리킨다', async () => {
        const { view } = await 둘찍기()

        await act(async () => {
          fireEvent.press(view.getByText('가격 입력'))
        })
        await act(async () => {
          fireEvent.press(view.getByTestId('input-card-confirm'))
        })

        expect(view.getByText('이전(1/2)')).toBeTruthy()
        await act(async () => {
          fireEvent.press(view.getByTestId('input-card-prev'))
        })
        expect(view.getByTestId('input-card-label').props.children[0]).toBe('거대한 공포')
      })

      /** 앞뒤로 오가는 동안 친 값이 안 날아간다(사용자 지정). */
      it('값을 치고 이전을 누르면 그 값이 저장된다', async () => {
        const { view } = await 둘찍기()

        await act(async () => {
          fireEvent.press(view.getByText('가격 입력'))
        })
        await act(async () => {
          fireEvent.press(view.getByTestId('input-card-confirm'))
        })
        await act(async () => {
          fireEvent.changeText(view.getByTestId('input-card-value'), '200')
        })
        await act(async () => {
          fireEvent.press(view.getByTestId('input-card-prev'))
        })
        // 첫 자리로 왔다. 다시 다음으로 가면 친 200 이 그대로 서 있다.
        await act(async () => {
          fireEvent.press(view.getByTestId('input-card-confirm'))
        })

        expect(view.getByTestId('input-card-value').props.value).toBe('200')
      })

      /** 저장한 자리로 돌아와 고친 값도 기록에 닿는다. 첫 저장이 기록을 새 객체로 갈아 끼운 뒤에도 그 자리를 찾아야 한다. */
      it('값을 매긴 자리로 돌아와 고치면 고친 값이 저장된다', async () => {
        const { view, onSave } = await 둘찍기()

        await act(async () => {
          fireEvent.press(view.getByText('가격 입력'))
        })
        await act(async () => {
          fireEvent.changeText(view.getByTestId('input-card-value'), '100')
        })
        await act(async () => {
          fireEvent.press(view.getByTestId('input-card-confirm'))
        })
        await act(async () => {
          fireEvent.press(view.getByTestId('input-card-prev'))
        })
        await act(async () => {
          fireEvent.changeText(view.getByTestId('input-card-value'), '300')
        })
        await act(async () => {
          fireEvent.press(view.getByTestId('input-card-confirm'))
        })
        await act(async () => {
          fireEvent.press(view.getByTestId('input-card-close'))
        })
        await act(async () => {
          fireEvent.press(view.getByText('추가 완료 · 2개'))
        })

        const saved = onSave.mock.calls[0]?.[0] as { itemName: string; priceMeso?: number }[]
        expect(saved.map((drop) => [drop.itemName, drop.priceMeso])).toEqual([
          ['거대한 공포', 300],
          ['에스텔라 이어링', undefined],
        ])
      })
    })

    it('하나뿐이면 이전이 없고 버튼이 닫기다', async () => {
      const { result } = renderSheet({ pricing: PRICING })
      const view = await result

      await act(async () => {
        fireEvent.press(view.getByLabelText('루즈 컨트롤 머신 마크'))
      })
      await act(async () => {
        fireEvent.press(view.getByText('가격 입력'))
      })

      expect(view.queryByTestId('input-card-prev')).toBeNull()
      expect(view.getByText('닫기')).toBeTruthy()

      await act(async () => {
        fireEvent.changeText(view.getByTestId('input-card-value'), '100')
      })
      expect(view.getByText('완료')).toBeTruthy()
    })
  })

  it('pricing 을 넘기지 않으면 물음도 배지도 뜨지 않는다. 가격 개념이 없는 호출부 보호', async () => {
    const { result } = renderSheet()
    const { getByLabelText, queryByTestId } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('루즈 컨트롤 머신 마크'))
    })

    expect(queryByTestId('drop-price-prompt')).toBeNull()
  })

  it('이미 값을 매긴 기록에는 타일 좌상단에 수익 배지가 붙는다', async () => {
    const { result } = renderSheet({
      pricing: PRICING,
      initialDrops: [
        { dropRecordId: null,
          category: 'equipment',
          itemKey: 'loose_control_machine_mark',
          itemName: '루즈 컨트롤 머신 마크',
          quantity: 1,
          priceState: 'entered',
          priceMeso: 100_000_000,
          priceShare: 3,
        },
      ],
    })
    const { getByLabelText } = await result

    expect(getByLabelText('가격 입력됨')).toBeTruthy()
  })

  // 스킵은 "기록된 가격"이 아니므로 표식이 없다(= 미입력과 같은 얼굴). 가격의 세 상태 중
  // 이 화면이 가르는 것은 `entered` 하나뿐이고, 나머지 구분은 가격 기록 화면이 맡는다.
  it('스킵한 기록에는 수익 배지가 붙지 않는다', async () => {
    const { result } = renderSheet({
      pricing: PRICING,
      initialDrops: [
        { dropRecordId: null,
          category: 'equipment',
          itemKey: 'loose_control_machine_mark',
          itemName: '루즈 컨트롤 머신 마크',
          quantity: 1,
          priceState: 'excluded',
        },
      ],
    })
    const { queryByLabelText } = await result

    expect(queryByLabelText('가격 입력됨')).toBeNull()
  })
})

/** 값이 매겨진 기록 한 건. 케이스마다 가격만 바꾼다. */
function 드롭기록(patch: Partial<RecordedDrop> = {}): RecordedDrop {
  return {
    dropRecordId: null,
    category: 'equipment',
    itemKey: 'loose_control_machine_mark',
    itemName: '루즈 컨트롤 머신 마크',
    quantity: 1,
    priceState: 'entered',
    priceMeso: 100,
    priceShare: 1,
    ...patch,
  }
}

describe('BossDropSheet: 타일의 표식', () => {
  /**
   * **고른 것에 체크를 안 단다**(사용자 지정). 테두리와 바탕이 이미 그 말을 한다. 표식이 둘이면
   * 우상단이 늘 차 있어, 값을 매겼다는 표식이 설 자리가 안 보인다.
   */
  it('고르기만 하면 표식이 안 붙는다', async () => {
    const { result } = renderSheet({ pricing: PRICING })
    const { getByLabelText, queryByText, queryByLabelText } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('루즈 컨트롤 머신 마크'))
    })

    expect(queryByText('✓')).toBeNull()
    expect(queryByLabelText('가격 입력됨')).toBeNull()
  })

  /**
   * **값을 매긴 타일은 얼마인지를 말한다**(사용자 지정). 그림 아래를 덮는 띠에 금액이 선다.
   * 표식만 달면 카드를 열어야 얼마인지를 알 수 있었다.
   */
  it('값을 매긴 타일은 그림 위 띠에 금액을 적는다', async () => {
    const { result } = renderSheet({
      pricing: PRICING,
      initialDrops: [드롭기록({ priceMeso: 3_250_000_000 })],
    })
    const { getByLabelText, getByText } = await result

    expect(getByLabelText('가격 입력됨')).toBeTruthy()
    // 단위를 이어 붙인 `32억 5천만` 은 72 폭에 안 들어간다.
    expect(getByText('32.5억')).toBeTruthy()
  })

  /**
   * **적는 수는 내 몫이다**(사용자 지정 2026-09-23). 판매 총액을 적으면 같은 드롭이 보스 수익
   * 화면과 다른 수를 말한다. 그 화면은 `dropPayoutMeso` 로 센다.
   */
  it('나눈 드롭은 판매 총액이 아니라 내 몫을 적는다', async () => {
    const { result } = renderSheet({
      pricing: PRICING,
      initialDrops: [드롭기록({ priceMeso: 10_000_000_000, priceShare: 4, priceMyShare: 1 })],
    })
    const { getByText, queryByText } = await result

    expect(getByText('25억')).toBeTruthy()
    expect(queryByText('100억')).toBeNull()
  })

  // 내 몫이 0 이면 받은 돈이 없다. 총액을 적으면 안 받은 돈이 타일에 선다.
  it('내 몫이 0 이면 0 으로 적는다', async () => {
    const { result } = renderSheet({
      pricing: PRICING,
      initialDrops: [드롭기록({ priceMeso: 10_000_000_000, priceShare: 10, priceMyShare: 0 })],
    })
    const { getByText, queryByText } = await result

    expect(getByText('0')).toBeTruthy()
    expect(queryByText('100억')).toBeNull()
  })

  /** 기록 안함도 정한 것이다. 타일이 그 결정을 말한다(사용자 지정). */
  it('기록 안함인 타일은 그렇게 적는다', async () => {
    const { result } = renderSheet({
      pricing: PRICING,
      initialDrops: [드롭기록({ priceState: 'excluded', priceMeso: undefined, priceShare: undefined })],
    })
    const { getByLabelText, getByText } = await result

    expect(getByLabelText('기록 안함')).toBeTruthy()
    expect(getByText('기록 안함')).toBeTruthy()
  })

  it('값을 안 매긴 타일에는 띠가 없다', async () => {
    const { result } = renderSheet({ pricing: PRICING })
    const { getByLabelText, queryByLabelText } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('루즈 컨트롤 머신 마크'))
    })

    expect(queryByLabelText('가격 입력됨')).toBeNull()
    expect(queryByLabelText('기록 안함')).toBeNull()
  })
})

describe('BossDropSheet: 서버 답을 기다리는 저장', () => {
  /** 풀 때까지 끝나지 않는 저장 */
  function held(): { onSave: jest.Mock; release: () => Promise<void>; fail: () => Promise<void> } {
    let release: () => void = () => undefined
    let fail: (error: Error) => void = () => undefined
    const onSave = jest.fn(
      () =>
        new Promise<void>((resolve, reject) => {
          release = resolve
          fail = reject
        }),
    )
    return { onSave, release: () => act(async () => release()), fail: () => act(async () => fail(new Error('서버가 받지 않았다'))) }
  }

  // 먼저 닫으면 실패했을 때 고른 드롭이 사라지고, 실패 문구가 무엇에 대한 것인지 알 수 없다.
  it('추가 완료는 답이 올 때까지 스피너를 그리고, 서버가 받은 뒤에 시트를 닫는다', async () => {
    const save = held()
    const { result, onClose } = renderSheet({ onSave: save.onSave })
    const { getByLabelText } = await result

    await act(async () => {
      fireEvent.press(getByLabelText('추가 완료'))
    })

    expect(getByLabelText('추가 완료').props.accessibilityState).toMatchObject({ busy: true, disabled: true })
    expect(onClose).not.toHaveBeenCalled()
    // 기다리는 동안에는 끌어 내려도 닫히지 않는다. 닫히면 늦게 끝난 저장의 닫기가 그사이 새로 연 시트를 닫는다.
    expect(getByLabelText('드롭 아이템 기록').props.enablePanDownToClose).toBe(false)

    await save.release()

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  it('저장이 던지면 시트를 연 채로 두고, 추가 완료를 다시 누를 수 있다', async () => {
    const save = held()
    const { result, onClose } = renderSheet({ onSave: save.onSave })
    const { getByLabelText } = await result
    await act(async () => {
      fireEvent.press(getByLabelText('추가 완료'))
    })

    await save.fail()

    expect(onClose).not.toHaveBeenCalled()
    expect(getByLabelText('추가 완료').props.accessibilityState).toMatchObject({ busy: false, disabled: false })
    expect(getByLabelText('드롭 아이템 기록').props.enablePanDownToClose).toBe(true)
  })
})
