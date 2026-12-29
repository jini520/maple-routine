// 바텀시트.
//
// 이 파일은 라이브러리를 세워 둔다(`jest.mock`). 진짜 `@gorhom/bottom-sheet` 은 레이아웃 측정과
// UI 스레드 애니메이션 위에 서 있어 jest 에서 시트 내용이 아예 마운트되지 않는다(`waitFor` 로
// 1초를 기다려도 안 나온다). 그래서 여기서 보는 것은 우리가 무엇을 넘겼는가 이고, 그 값들이
// 라이브러리가 실제로 받는 프롭인지는 타입 검사가 지킨다.
//
// 라이브러리를 진짜로 세워 마운트되는지는 옆 파일(`BottomSheet.wiring.test.tsx`)이 본다.
import { useState, type ReactNode } from 'react'
import { BackHandler, Dimensions, Platform, Pressable, Text, View } from 'react-native'
import { act, fireEvent, renderHook, within } from '@testing-library/react-native'
import { GESTURE_SOURCE, type GestureEventsHandlersHookType } from '@gorhom/bottom-sheet'
import type { Metrics } from 'react-native-safe-area-context'

// `jest.mock` 팩토리는 호이스팅돼 스코프 밖 변수를 못 읽는다. **`mock` 접두 이름만** 예외다.
const mockPresent = jest.fn()
/** 스크롤 손잡이. 라이브러리는 ref 로 `scrollTo` 를 내준다. */
const mockScrollTo = jest.fn()
/** 시트를 닫는 손잡이. 이탈 애니메이션을 돌린 뒤 `onDismiss` 를 부른다. */
const mockDismiss = jest.fn()
/** 라이브러리 기본 끌기 처리기가 받은 출처. 시트의 처리기가 무엇으로 넘겼는지를 여기서 본다. */
const mockDragSources: number[] = []

jest.mock('@gorhom/bottom-sheet', () => {
  const ReactNative = jest.requireActual<typeof import('react-native')>('react-native')
  const React = jest.requireActual<typeof import('react')>('react')

  return {
    BottomSheetBackdrop: (props: Record<string, unknown>) =>
      React.createElement(ReactNative.View, { testID: 'sheet-backdrop', ...props }),
    BottomSheetModal: React.forwardRef((props: Record<string, unknown>, ref: unknown) => {
      React.useImperativeHandle(ref as never, () => ({ present: mockPresent, dismiss: mockDismiss }))
      return React.createElement(ReactNative.View, { testID: 'sheet', ...props })
    }),
    BottomSheetScrollView: React.forwardRef((props: Record<string, unknown>, ref: unknown) => {
      React.useImperativeHandle(ref as never, () => ({ scrollTo: mockScrollTo }))
      return React.createElement(ReactNative.View, props)
    }),
    // 넘긴 것을 그대로 돌려준다. 시트가 무엇을 넘겼는지는 프롭에서 본다.
    useBottomSheetTimingConfigs: (config: unknown) => config,
    GESTURE_SOURCE: jest.requireActual<typeof import('@gorhom/bottom-sheet')>('@gorhom/bottom-sheet').GESTURE_SOURCE,
    useGestureEventsHandlersDefault: () => ({
      handleOnStart: (source: number) => mockDragSources.push(source),
      handleOnChange: () => {},
      handleOnEnd: () => {},
      handleOnFinalize: () => {},
    }),
    useBottomSheetInternal: () =>
      jest.requireActual<typeof import('../../../__tests__/bottom-sheet-internal-fake')>(
        '../../../__tests__/bottom-sheet-internal-fake',
      ).fakeBottomSheetInternal(),
    BottomSheetModalProvider: (props: { children: ReactNode }) => props.children,
  }
})

import { flattenStyle, renderOverlay, 기본테마 } from '../../../__tests__/render-atom'
import { getThemeDefinition } from '../../../../lib/theme/theme-registry'
import {
  __resetThemeAppearanceForTest,
  setThemeAppearance,
} from '../../../../theme/appearance-store'
import { buildSheetScopeVariables } from '../../../../theme/theme-vars'
import { BottomSheet } from '../BottomSheet'
import { setScreenCornersPort } from '@maple-routine/core/native/ports'
import { installNoopNativePorts } from '@maple-routine/core/native/__tests__/fake-native-ports'
import { openInputCard } from '@maple-routine/core/features/input-card/store'

// 동심원 경우가 꽂은 반경을 다음 케이스가 물려받지 않게 기본값(모름)으로 되돌린다.
afterEach(() => {
  installNoopNativePorts()
  jest.restoreAllMocks()
})

const noop = (): void => {}

type 요소 = ReturnType<Awaited<ReturnType<typeof renderOverlay>>['getByTestId']>

beforeEach(() => {
  mockPresent.mockClear()
  mockScrollTo.mockClear()
  mockDismiss.mockClear()
})

describe('BottomSheet: 가 정한 값을 넘긴다', () => {
  async function open(metrics?: Metrics): Promise<ReturnType<typeof renderOverlay>> {
    const ui = (
      <BottomSheet onClose={noop} testId="boss-drop-sheet" label="드롭 아이템 기록">
        <Text>시트 내용</Text>
      </BottomSheet>
    )
    return metrics === undefined ? renderOverlay(ui) : renderOverlay(ui, metrics)
  }

  // 라이브러리 기본 핸들 색·라운딩이 아니라 이 값들이어야 한다.
  // 껍데기가 이름을 하나로 갖고 있으면 시트 넷이 전부 그 이름으로 읽힌다. 실제로 그랬다:
  // 수입·지출·판매가 키패드까지 `드롭 아이템 기록` 이었다. 프롭이고, 기본값이 없다.
  it('스크린리더가 읽는 이름은 호출부가 준다', async () => {
    const { getByTestId } = await renderOverlay(
      <BottomSheet onClose={noop} testId="income-sheet" label="수입 기록">
        <Text>시트 내용</Text>
      </BottomSheet>,
    )

    expect(getByTestId('sheet').props.accessibilityLabel).toBe('수입 기록')
  })

  // `max-h-[82vh]` 는 **상한**이지 높이가 아니다. 고정 스냅 포인트(라이브러리의 흔한 사용법)로
  // 옮기면 내용이 짧아도 시트가 항상 82%까지 올라온다.
  it('높이는 내용이 정하고 상단 안전영역이 상한이다. 고정 스냅 포인트가 아니다', async () => {
    const { getByTestId } = await open()
    const sheet = getByTestId('sheet')

    expect(sheet.props.snapPoints).toBeUndefined()
    expect(sheet.props.enableDynamicSizing).toBe(true)
    // 테스트 프레임 높이 844 − 상단 인셋 59 − 아래 간격 34. 화면의 몇 퍼센트가 아니라 **노치와 홈 막대를 피한 만큼**이다.
    expect(sheet.props.maxDynamicContentSize).toBeCloseTo(844 - 59 - 34)
  })

  it('최소 높이 비율을 주면 스크롤 내용이 화면 높이의 그 비율보다 작아지지 않는다', async () => {
    const view = await renderOverlay(
      <BottomSheet onClose={noop} testId="boss-drop-sheet" label="보스 추가" minHeightRatio={0.65}>
        <Text>시트 내용</Text>
      </BottomSheet>,
    )

    const style = view.getByTestId('boss-drop-sheet').props.contentContainerStyle as { minHeight?: number }
    // 테스트 프레임 높이 844. 스크롤 내용이 머리 · 바닥 몫을 여백으로 품으므로 이것이 시트 높이의 하한이다.
    expect(style.minHeight).toBeCloseTo(844 * 0.65)
  })

  it('최소 높이 비율을 안 주면 내용 높이 그대로다', async () => {
    const { getByTestId } = await open()

    expect((getByTestId('boss-drop-sheet').props.contentContainerStyle as { minHeight?: number }).minHeight).toBeUndefined()
  })

  it('상한이 상단 인셋을 따라간다. 하단 인셋이 0 이면 아래 간격은 10 이다', async () => {
    const { getByTestId } = await open({
      frame: { x: 0, y: 0, width: 390, height: 844 },
      insets: { top: 24, left: 0, right: 0, bottom: 0 },
    })

    expect(getByTestId('sheet').props.bottomInset).toBe(10)
    expect(getByTestId('sheet').props.maxDynamicContentSize).toBeCloseTo(844 - 24 - 10)
  })

  /**
   * 화면 모서리가 둥근 기기. 옆 · 아래 간격이 같고 아래 모서리가 화면 곡률과 동심원이다. 홈 막대가 시트 위에 겹치므로
   * 바닥 여백이 그만큼을 비운다.
   */
  it('화면 반경을 알면 아래 모서리를 화면 곡률과 동심원으로 맞춘다', async () => {
    setScreenCornersPort({ radius: () => 62 })
    const view = await renderOverlay(
      <BottomSheet onClose={noop} testId="boss-drop-sheet" label="드롭 아이템 기록">
        <Text>시트 내용</Text>
      </BottomSheet>,
    )
    const sheet = view.getByTestId('sheet')
    const 바탕 = flattenStyle(sheet.props.backgroundStyle)

    expect(sheet.props.bottomInset).toBe(10)
    expect(바탕.borderTopLeftRadius).toBe(28)
    expect(바탕.borderBottomLeftRadius).toBe(52)
    // 바닥 줄 없이 내용만 있는 시트라 곡선 위로 내용을 올린다(아래 모서리 반경).
    expect((view.getByTestId('boss-drop-sheet').props.contentContainerStyle as { paddingBottom: number }).paddingBottom).toBe(52)
  })

  /** 화면 반경을 모르는 기기. 상단 시트를 뒤집은 모양이다. 옆 · 바닥에 붙지 않고, 네 모서리가 같다. */
  it('시트는 화면 옆과 하단 안전영역에서 떨어져 떠 있고 네 모서리가 모두 둥글다', async () => {
    const { getByTestId } = await open()
    const sheet = getByTestId('sheet')
    const 바탕 = flattenStyle(sheet.props.backgroundStyle)

    expect(sheet.props.detached).toBe(true)
    expect(sheet.props.bottomInset).toBe(34)
    // 라이브러리 몸통이 아니라 우리 내용 층이 옆 간격을 진다. 몸통에 준 정적 스타일은 실기기에서 버려졌다.
    const 몸통 = flattenStyle(getByTestId('bottom-sheet-body').props.style)
    expect(몸통.marginLeft).toBe(10)
    expect(몸통.marginRight).toBe(10)
    expect(바탕.borderBottomLeftRadius).toBe(바탕.borderTopLeftRadius)
    expect(바탕.borderBottomRightRadius).toBe(바탕.borderTopRightRadius)
  })

  // 오른쪽 레일 화면. 몸통이 레일로 넘어가면 높은 시트의 오른쪽 위가 OS 막대에 가린다. 스크림은 레일까지 덮는다.
  it('오른쪽 레일 화면에서는 몸통이 레일을 비우고 콘텐츠 폭 안에 선다', async () => {
    jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 466, height: 678, scale: 3, fontScale: 1 })
    const { getByTestId } = await open({
      frame: { x: 0, y: 0, width: 466, height: 678 },
      insets: { top: 0, left: 0, right: 84, bottom: 34 },
    })
    const 몸통 = flattenStyle(getByTestId('bottom-sheet-body').props.style)

    expect(몸통.marginLeft).toBe(10)
    expect(몸통.marginRight).toBe(10 + 84)
  })

  // 448 에서 멈추면 세로 태블릿에서 화면 폭의 55% 라 폰 시트가 작게 떠 보인다.
  it('태블릿에서는 몸통이 폭 640 에서 멈추고 가운데에 선다', async () => {
    jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 820, height: 1180, scale: 2, fontScale: 1 })
    const { getByTestId } = await open({
      frame: { x: 0, y: 0, width: 820, height: 1180 },
      insets: { top: 24, left: 0, right: 0, bottom: 20 },
    })
    const 몸통 = flattenStyle(getByTestId('bottom-sheet-body').props.style)

    expect(몸통.marginLeft).toBe((820 - 640) / 2)
    expect(몸통.marginRight).toBe((820 - 640) / 2)
  })

  // 위쪽 안전영역이 0 이라 인셋만 빼면 시트 핸들이 화면 위 끝에 붙는다. 헤더와 같은 위 여백 24 를 남긴다.
  it('오른쪽 레일 화면에서는 시트 높이 상한이 위 여백 24 를 남긴다', async () => {
    jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 466, height: 678, scale: 3, fontScale: 1 })
    const { getByTestId } = await open({
      frame: { x: 0, y: 0, width: 466, height: 678 },
      insets: { top: 0, left: 0, right: 84, bottom: 34 },
    })
    const sheet = getByTestId('sheet')

    expect(sheet.props.maxDynamicContentSize).toBe(678 - 24 - sheet.props.bottomInset)
  })

  /**
   * 이 앱은 edge-to-edge 라 키보드가 떠도 **창이 안 줄어든다**. 시트를 올리는 것은 OS 가 아니라
   * 라이브러리이고, 올리는 방식이 시트를 통째로 키보드 높이만큼 미는 것이다. 그래서 상한을
   * 그대로 두면 윗변이 82% 선보다 **키보드 높이만큼 더** 올라간다.
   *
   * 상한에서 그만큼을 빼면 윗변이 키보드가 있든 없든 같은 선에 선다.
   */

  // 바깥을 눌러 닫는다. 예전엔 라이브러리의 `pressBehavior="close"` 가 하던 일이라
  // 그 프롭 값만 검사했는데, 이제 우리 `onPress` 가 하므로 **실제로 눌러 본다.**
  it('스크림을 누르면 시트를 닫는다', async () => {
    const { getByTestId } = await open()
    const 자리 = { get: () => 0 }
    const backdrop = (getByTestId('sheet').props.backdropComponent as (p: object) => React.JSX.Element)({
      animatedIndex: 자리,
      animatedPosition: 자리,
      style: {},
    })
    const scrim = await renderOverlay(backdrop)

    await fireEvent.press(scrim.getByLabelText('닫기'))

    expect(mockDismiss).toHaveBeenCalledTimes(1)
  })

  // 저장이 서버 답을 기다리는 동안이다. 그사이 닫히면 실패했을 때 입력이 사라지고, 늦게 끝난 저장의 닫기가 그사이 새로 연
  // 시트를 닫는다.
  it('닫기를 막은 동안에는 스크림을 눌러도, 끌어 내려도 닫히지 않는다', async () => {
    const { getByTestId } = await renderOverlay(
      <BottomSheet onClose={noop} label="수입 기록" closeDisabled>
        <Text>시트 내용</Text>
      </BottomSheet>,
    )
    const 자리 = { get: () => 0 }
    const backdrop = (getByTestId('sheet').props.backdropComponent as (p: object) => React.JSX.Element)({
      animatedIndex: 자리,
      animatedPosition: 자리,
      style: {},
    })
    const scrim = await renderOverlay(backdrop)

    await fireEvent.press(scrim.getByLabelText('닫기'))

    expect(mockDismiss).not.toHaveBeenCalled()
    expect(getByTestId('sheet').props.enablePanDownToClose).toBe(false)
  })

  // 마운트가 곧 열림이고, 닫힘은 이탈 애니메이션이 끝난 뒤
  // (`onDismiss`) 부모에 알려 언마운트를 맡긴다.
  it('마운트하면 열고, 닫힘은 이탈 애니메이션이 끝난 뒤 부모에 통보한다', async () => {
    const onClose = jest.fn()
    const { getByTestId } = await renderOverlay(
      <BottomSheet onClose={onClose} label="드롭 아이템 기록">
        <Text>시트 내용</Text>
      </BottomSheet>,
    )

    expect(mockPresent).toHaveBeenCalledTimes(1)
    expect(getByTestId('sheet').props.onDismiss).toBe(onClose)
    expect(getByTestId('sheet').props.enablePanDownToClose).toBe(true)
    expect(onClose).not.toHaveBeenCalled()
  })
})

/**
 * 안드로이드 뒤로 가기.
 *
 * jest 의 `BackHandler` 는 iOS 판이라 처리기를 받기만 하고 부르지 않는다. 그래서 안드로이드가 처리기를 부르는 순서를
 * 가짜로 세운다. 나중에 등록한 처리기부터 부르고, `true` 를 돌려준 처리기에서 멈춘다. 페이지를 닫는 처리기
 * (react-navigation)는 앱이 뜰 때 등록되므로 시트보다 먼저 등록해 둔다.
 */
describe('BottomSheet: 안드로이드 뒤로 가기', () => {
  let handlers: (() => boolean)[] = []
  /** 시트가 뒤로 가기를 끊지 않으면 불리는 페이지 닫기. */
  const closePage = jest.fn(() => true)

  beforeEach(() => {
    handlers = []
    closePage.mockClear()
    jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_event, handler) => {
      const added = handler as () => boolean
      handlers.push(added)
      return {
        remove: () => {
          handlers = handlers.filter((h) => h !== added)
        },
      }
    })
    BackHandler.addEventListener('hardwareBackPress', closePage)
  })

  async function pressBack(): Promise<void> {
    await act(async () => {
      for (const handler of [...handlers].reverse()) {
        if (handler()) return
      }
    })
  }

  /** 시트를 연 페이지. 시트가 `onClose` 를 부르면 시트를 내린다. */
  function SheetPage(): React.JSX.Element | null {
    const [open, setOpen] = useState(true)
    return open ? (
      <BottomSheet onClose={() => setOpen(false)} label="수입 기록">
        <Text>시트 내용</Text>
      </BottomSheet>
    ) : null
  }

  it('스크림 탭처럼 시트를 닫고, 뒤로 가기를 시트에서 끊어 페이지는 닫지 않는다', async () => {
    await renderOverlay(<SheetPage />)

    await pressBack()

    expect(mockDismiss).toHaveBeenCalledTimes(1)
    expect(closePage).not.toHaveBeenCalled()
  })

  it('닫기를 막은 동안의 뒤로 가기는 시트에서 끊고, 시트도 페이지도 닫지 않는다', async () => {
    await renderOverlay(
      <BottomSheet onClose={noop} label="수입 기록" closeDisabled>
        <Text>시트 내용</Text>
      </BottomSheet>,
    )

    await pressBack()

    expect(mockDismiss).not.toHaveBeenCalled()
    expect(closePage).not.toHaveBeenCalled()
  })

  it('시트가 닫혀 내려가면 다음 뒤로 가기는 페이지가 받는다', async () => {
    const { getByTestId } = await renderOverlay(<SheetPage />)
    await pressBack()
    // 라이브러리는 이탈 애니메이션을 마치고 `onDismiss` 를 부른다. 목은 그 일을 안 하므로 직접 부른다.
    const onDismiss = getByTestId('sheet').props.onDismiss as () => void
    await act(async () => {
      onDismiss()
    })

    await pressBack()

    expect(mockDismiss).toHaveBeenCalledTimes(1)
    expect(closePage).toHaveBeenCalledTimes(1)
  })

  it('시트 위에 입력 카드가 떠 있으면 카드만 닫고, 그다음 뒤로 가기가 시트를 닫는다', async () => {
    const view = await renderOverlay(<SheetPage />)
    await act(async () => {
      openInputCard({ label: '판매가', value: '', onConfirm: jest.fn() })
    })

    await pressBack()

    expect(view.queryByTestId('input-card')).toBeNull()
    expect(mockDismiss).not.toHaveBeenCalled()

    await pressBack()

    expect(mockDismiss).toHaveBeenCalledTimes(1)
    expect(closePage).not.toHaveBeenCalled()
  })
})

/**
 * 고정되는 두 줄.
 *
 * 사냥 시트가 키보드를 부르면 남는 자리가 426 인데 폼은 그보다 길다. 그때 제목과 저장이 함께
 * 밀려 사라지면 안 되므로 둘을 스크롤 밖에 세운다.
 *
 * ⚠️ 여기서 잴 수 있는 것은 **무엇을 어디에 넘겼는가** 뿐이다. 저장이 실제로 키보드 위에
 * 서는지는 라이브러리가 컨테이너 좌표로 계산하는 일이라 이 목 위에서는 안 보인다. 그건 기기가
 * 답한다.
 */
describe('BottomSheet: 머리를 스크롤 밖에 고정한다', () => {
  async function 고정시트(): Promise<ReturnType<typeof renderOverlay>> {
    return renderOverlay(
      <BottomSheet
        onClose={noop}
        testId="income-sheet"
        label="수입 기록"
        header={<Text>사냥</Text>}
        footer={<Text>저장</Text>}
      >
        <Text>시트 내용</Text>
      </BottomSheet>,
    )
  }

  it('머리 모서리가 시트 모서리와 같다. 다르면 덧댄 판으로 보인다', async () => {
    const { getByTestId } = await 고정시트()
    const 껍데기 = flattenStyle(getByTestId('sheet').props.backgroundStyle)
    const 머리 = flattenStyle(getByTestId('bottom-sheet-header').props.style)

    expect(머리.borderTopLeftRadius).toBe(껍데기.borderTopLeftRadius)
    expect(머리.borderTopRightRadius).toBe(껍데기.borderTopRightRadius)
    // 흐름 밖이라야 라이브러리가 재는 내용 높이에 안 얹힌다.
    expect(머리.position).toBe('absolute')
  })

  /**
   * 머리가 핸들 자리를 덮는다. 둘 다 절대 배치이고 머리가 뒤에 그려지므로, 층이 같으면 핸들이
   * 머리 밑에 깔려 화면에서 사라진다(사용자 보고).
   */
  it('핸들이 머리 위에 선다. 안 그러면 핸들이 안 보인다', async () => {
    const { getByTestId } = await 고정시트()
    const 핸들층 = flattenStyle(getByTestId('bottom-sheet-handle').parent!.props.style).zIndex
    const 머리층 = flattenStyle(getByTestId('bottom-sheet-header').props.style).zIndex

    expect(핸들층).toBeGreaterThan(머리층 as number)
  })

  // 머리가 흐름 밖이므로 그 몫을 스크롤 내용이 스스로 비워야 첫 줄이 안 가린다.
  it('머리가 먹은 높이를 스크롤 내용의 위 여백이 되돌려 준다', async () => {
    const { getByTestId } = await 고정시트()
    const 위여백 = (): number =>
      (getByTestId('income-sheet').props.contentContainerStyle as { paddingTop: number }).paddingTop

    await fireEvent(getByTestId('bottom-sheet-header'), 'layout', {
      nativeEvent: { layout: { height: 67 } },
    })

    expect(위여백()).toBe(67)
  })

  // 재기 전 추정값에 머물면, 추정보다 큰 머리의 아래쪽을 잡았을 때 스크롤된 만큼 더 당겨야 닫히는 결함이 그대로 남는다.
  it('잰 머리 · 바닥 줄 높이로 끌기가 스크롤 밖에서 시작했는지 가른다', async () => {
    const { getByTestId } = await 고정시트()
    await fireEvent(getByTestId('bottom-sheet-header'), 'layout', { nativeEvent: { layout: { height: 90 } } })
    await fireEvent(getByTestId('bottom-sheet-footer'), 'layout', { nativeEvent: { layout: { height: 100 } } })
    const hook = getByTestId('sheet').props.gestureEventsHandlersHook as GestureEventsHandlersHookType
    const { result } = await renderHook(() => hook())
    /** 시트 윗변에서 `y` 만큼 아래에 손가락을 대고 끌었을 때 라이브러리가 받은 출처. */
    const 출처 = (y: number): number | undefined => {
      mockDragSources.length = 0
      result.current.handleOnStart(GESTURE_SOURCE.CONTENT, { y, translationY: 0 } as never)
      return mockDragSources[0]
    }

    // 가짜 시트 상태는 컨테이너 844 · 윗변 0 이라 시트 높이가 844 다. 머리 추정은 60, 바닥 줄 추정은 72 다.
    expect(출처(85)).toBe(GESTURE_SOURCE.HANDLE)
    expect(출처(95)).toBe(GESTURE_SOURCE.CONTENT)
    expect(출처(844 - 95)).toBe(GESTURE_SOURCE.HANDLE)
  })

  /**
   * 라이브러리는 시트 키를 **스크롤 내용** 높이로 정한다. 바닥 줄은 그 계산 밖이라, 이 여백이
   * 없으면 설 자리가 시트에 없어 잘린다. 여백만큼 시트가 자라고, 상한에 닿아 있으면 대신
   * 스크롤이 그만큼 줄어든다. 바닥 줄은 그 여백 위에 겹쳐 서므로 빈 칸이 남지 않는다.
   */
  /**
   * **이것이 고친 결함이다**(사용자 보고). 단계가 갈릴 때마다 층을 새로 심으면, 자리를 아직
   * 못 잰 첫 프레임에 줄이 시트 **맨 위**에 그려진다(`translateY` 가 0 이다). 화면에서는
   * 저장이 머리 위를 덮고 내용이 통째로 아래로 밀렸다가 제자리를 찾는 것으로 보인다.
   *
   * 그래서 층은 시트가 사는 동안 **늘 서 있고** 안이 비었다 찼다 한다. 자리는 이미 잡혀 있다.
   */
  /**
   * 단계를 오가는 시트. 바닥 줄이 있다 없다 하는 것이 곧 단계 이동이다(지출 시트의 항목 격자
   * ↔ 폼). 껍데기를 통째로 다시 그리면 안전영역 문맥까지 날아가므로 상태로 갈아 끼운다.
   */
  function StepSheet(): React.JSX.Element {
    const [바닥있음, set바닥있음] = useState(true)
    return (
      <>
        <Pressable role="button" aria-label="단계 바꾸기" onPress={() => set바닥있음(false)} />
        <BottomSheet
          onClose={noop}
          testId="income-sheet"
          label="수입 기록"
          header={<Text>사냥</Text>}
          footer={바닥있음 ? <Text>저장</Text> : undefined}
        >
          <Text>시트 내용</Text>
        </BottomSheet>
      </>
    )
  }

  /**
   * 줄은 **스크롤 밖**이다. 내용이 길어도 줄은 제자리에 남는다.
   *
   * 스크롤 내용은 그만큼을 `paddingBottom` 으로 비운다. 라이브러리가 시트 키를 스크롤 내용
   * 하나로 재므로 그 몫이 곧 줄이 설 자리다. 재기 전에는 `FOOTER_GUESS`(72)를 쓴다.
   */
  it('바닥 줄은 스크롤 밖에 선다. 스크롤은 그 자리를 비워 둔다', async () => {
    const view = await renderOverlay(<StepSheet />)

    expect(view.getByTestId('bottom-sheet-footer')).toBeTruthy()
    // 줄이 스크롤 안에 없다. 있으면 내용과 함께 굴러간다.
    expect(within(view.getByTestId('income-sheet')).queryByText('저장')).toBeNull()
    expect(
      (view.getByTestId('income-sheet').props.contentContainerStyle as { paddingBottom: number })
        .paddingBottom,
    ).toBe(44 + 12 + 16)
  })

  // 단계가 갈려 줄이 사라지면 비워 둘 것도 없다. 남는 것은 내용을 아래 모서리 곡선 위로 올리는 여백(28)뿐이다.
  /**
   * 페이드는 **가릴 것이 있을 때만** 뜬다.
   *
   * 늘 그려 두면 안 구르는 시트에서도 위아래 끝의 내용이 옅어져, 가릴 것이 없는데 가린 것처럼
   * 보인다. 처음 그려질 때는 구른 적이 없으므로 위쪽은 언제나 없다.
   */
  it('구르기 전에는 위 페이드가 없다', async () => {
    const view = await renderOverlay(<StepSheet />)

    expect(view.queryByTestId('bottom-sheet-fade-top')).toBeNull()
  })

  it('내용이 뷰포트를 넘으면 아래 페이드가 선다', async () => {
    const view = await renderOverlay(<StepSheet />)
    const scroller = view.getByTestId('income-sheet')

    await fireEvent(scroller, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 400 } } })
    await fireEvent(scroller, 'contentSizeChange', 360, 900)

    expect(view.getByTestId('bottom-sheet-fade-bottom')).toBeTruthy()
  })

  it('내용이 다 보이면 아래 페이드도 없다', async () => {
    const view = await renderOverlay(<StepSheet />)
    const scroller = view.getByTestId('income-sheet')

    await fireEvent(scroller, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 360, height: 400 } } })
    await fireEvent(scroller, 'contentSizeChange', 360, 300)

    expect(view.queryByTestId('bottom-sheet-fade-bottom')).toBeNull()
  })

  it('구르면 위 페이드가 서고, 끝까지 내리면 아래 페이드가 사라진다', async () => {
    const view = await renderOverlay(<StepSheet />)
    const scroller = view.getByTestId('income-sheet')

    await fireEvent.scroll(scroller, {
      nativeEvent: {
        contentOffset: { x: 0, y: 500 },
        contentSize: { width: 360, height: 900 },
        layoutMeasurement: { width: 360, height: 400 },
      },
    })

    expect(view.getByTestId('bottom-sheet-fade-top')).toBeTruthy()
    expect(view.queryByTestId('bottom-sheet-fade-bottom')).toBeNull()
  })

  it('줄이 없는 단계에서는 비워 둔 자리도 없어진다', async () => {
    const view = await renderOverlay(<StepSheet />)

    await fireEvent.press(view.getByLabelText('단계 바꾸기'))

    expect(view.queryByTestId('bottom-sheet-footer')).toBeNull()
    expect(
      (view.getByTestId('income-sheet').props.contentContainerStyle as { paddingBottom: number })
        .paddingBottom,
    ).toBe(28)
  })

  /**
   * **재기 전에도 자리를 잡아 둔다.** 라이브러리는 시트의 키를 스크롤 **내용**에서 재는데 그
   * 내용의 여백이 이 값에서 나온다. 0 으로 시작하면 시트가 **두 번 움직인다**. 먼저 그만큼
   * 작아졌다가 잰 값이 도착하면 다시 커진다. 화면에서는 내용과 버튼이 따로 노는 것으로
   * 보인다(사용자 지적, 60fps 프레임에서 그 한 번 더 작아지는 구간을 확인했다).
   */
  it('머리는 재기 전에도 자리를 비워 둔다. 0 이 아니다', async () => {
    const { getByTestId } = await 고정시트()

    const 여백 = getByTestId('income-sheet').props.contentContainerStyle as { paddingTop: number }

    expect(여백.paddingTop).toBeGreaterThan(24)
  })

  it('안 넘기면 둘 다 안 선다. 나머지 시트는 그대로다', async () => {
    const { getByTestId, queryByTestId } = await renderOverlay(
      <BottomSheet onClose={noop} testId="boss-drop-sheet" label="드롭 아이템 기록">
        <Text>시트 내용</Text>
      </BottomSheet>,
    )

    expect(queryByTestId('bottom-sheet-header')).toBeNull()
    expect(queryByTestId('bottom-sheet-footer')).toBeNull()
    expect(
      (getByTestId('boss-drop-sheet').props.contentContainerStyle as { paddingTop: number })
        .paddingTop,
    ).toBe(24 + 8)
  })
})

/**
 * 단계를 갈 때 얹히는 흐림의 **재질**.
 *
 * `expo-blur` 의 기본 `default` 는 iOS 의 적응형 `.regular` 이라 **OS 외형**을 따라간다. 다크 OS 를
 * 쓰는 사용자의 라이트 테마 시트가 통째로 어두워졌다(실기기 보고). 상수로 박히면 그 사고가
 * 그대로 돌아오므로 배선을 여기서 붙든다.
 */
describe('BottomSheet: 흐림 재질은 테마가 고른다', () => {
  const 검은마법사 = getThemeDefinition('검은마법사')

  // 흐림은 300ms 동안 걷힌다. 진짜 시계면 그 끝이 케이스가 끝나고 언마운트하기 전에 `act` 밖에서 와서
  // 시트를 다시 그린다. 여기서 보는 것은 재질이라 시계를 넘기지 않는다.
  beforeEach(() => {
    jest.useFakeTimers()
    __resetThemeAppearanceForTest()
  })
  afterEach(() => {
    __resetThemeAppearanceForTest()
    jest.useRealTimers()
  })

  /**
   * 단계를 안에서 갈아 준다. 밖에서 `rerender` 하면 껍데기(안전 영역 프로바이더)까지 함께
   * 갈려 시트가 설 자리를 잃는다.
   */
  function StepKeySheet(): React.JSX.Element {
    const [단계, set단계] = useState('분류')
    return (
      <>
        <Pressable role="button" aria-label="단계 바꾸기" onPress={() => set단계('폼')} />
        <BottomSheet onClose={noop} label="지출 기록" stepKey={단계}>
          <Text>시트 내용</Text>
        </BottomSheet>
      </>
    )
  }

  /** 흐림은 **단계가 갈릴 때만** 선다. 한 번 갈아 준다. */
  async function 단계갈기(): Promise<ReturnType<typeof renderOverlay>> {
    const view = await renderOverlay(<StepKeySheet />)
    await fireEvent.press(view.getByLabelText('단계 바꾸기'))
    return view
  }

  /** 흐림 층은 스크린리더에서 빼 뒀다. 기본 쿼리가 건너뛰므로 숨은 것까지 찾게 한다. */
  function 흐림(view: Awaited<ReturnType<typeof renderOverlay>>): 요소 {
    return view.getByTestId('bottom-sheet-veil-blur', { includeHiddenElements: true })
  }

  it('라이트 테마에서는 밝은 재질이다', async () => {
    const view = await 단계갈기()

    expect(흐림(view).props.tint).toBe('systemMaterialLight')
  })

  it('다크 테마에서는 어두운 재질이다', async () => {
    setThemeAppearance('검은마법사', 검은마법사)

    const view = await 단계갈기()

    expect(흐림(view).props.tint).toBe('systemMaterialDark')
  })

  /**
   * 안드로이드는 **안 흐린다.** `expo-blur` 가 흐릴 대상을 한 박자 뒤에 잡아, 층이 붙는 첫
   * 프레임에 tint 가 배경색(`#F9F9F9`)으로 칠해졌다가 다음 프레임에 흐림으로 갈아탄다. 그
   * 갈아타는 지점이 깜빡임으로 보인다. 시트 표면색으로 덮으면 칠하는 것이 하나라 그 지점이 없다.
   */
  describe('안드로이드', () => {
    afterEach(() => {
      Platform.OS = 'ios'
    })

    it('흐림 대신 시트 표면색으로 덮는다', async () => {
      Platform.OS = 'android'

      const view = await 단계갈기()

      expect(
        view.queryByTestId('bottom-sheet-veil-blur', { includeHiddenElements: true }),
      ).toBeNull()
      const 덮개 = view.getByTestId('bottom-sheet-veil-wash', { includeHiddenElements: true })
      expect(flattenStyle(덮개.props.style).backgroundColor).toBe(
        buildSheetScopeVariables(기본테마)['--color-bg'],
      )
    })
  })
})

/**
 * 시트 스코프.
 *
 * 시트가 자기가 덮고 있는 페이지와 같은 토큰(`bg`)으로 서 있어 다크에서 스크림 깔린 배경과
 * 대비가 1.03~1.05 였다. 여기서 지키는 것은 두 고리다:
 *   ① 라이브러리가 칠하는 **껍데기**(`backgroundStyle`. 우리 서브트리 밖이라 변수가 안 닿는다)
 *   ② 시트 **안**의 `className` 이 올린 값으로 풀리는가 (이게 시트 안 코드를 안 고친다 의 실체다)
 *
 * 색은 손으로 적지 않는다. `buildSheetScopeVariables` 가 내는 값과 대조한다.
 */
describe('BottomSheet: 다크에서 표면 계열을 한 칸 올린다', () => {
  const 검은마법사 = getThemeDefinition('검은마법사')
  const 스코프 = buildSheetScopeVariables(검은마법사)

  beforeEach(__resetThemeAppearanceForTest)
  afterEach(__resetThemeAppearanceForTest)

  async function 다크시트(): Promise<ReturnType<typeof renderOverlay>> {
    const rendered = await renderOverlay(
      <BottomSheet onClose={noop} label="드롭 아이템 기록">
        <View testID="시트안-카드" className="bg-surface" />
        <View testID="시트안-바닥" className="bg-bg" />
      </BottomSheet>,
    )
    await act(async () => {
      setThemeAppearance('검은마법사', 검은마법사)
    })
    return rendered
  }

  it('껍데기는 한 칸 올린 `bg` 로 칠해진다. 변수가 안 닿는 자리라 값으로 넘긴다', async () => {
    const { getByTestId } = await 다크시트()

    expect(flattenStyle(getByTestId('sheet').props.backgroundStyle).backgroundColor).toBe(
      스코프['--color-bg'],
    )
    // 이 단언에 판별력이 있으려면 올린 값이 원래 값과 달라야 한다.
    expect(스코프['--color-bg']).not.toBe(검은마법사.bg)
  })

  it('시트 안 `bg-surface`·`bg-bg` 가 올린 값으로 풀린다. 화면 코드를 안 고치는 이유', async () => {
    const { getByTestId } = await 다크시트()

    expect(flattenStyle(getByTestId('시트안-카드').props.style).backgroundColor).toBe(
      스코프['--color-surface'],
    )
    expect(flattenStyle(getByTestId('시트안-바닥').props.style).backgroundColor).toBe(
      스코프['--color-bg'],
    )
  })

  // 라이트는 대비가 4.18~4.29 로 멀쩡하다. 여기서 한 칸 더 올리면 `#FFFFFF` 에 부딪혀 눌린다.
  it('라이트에서는 아무것도 안 올린다', async () => {
    const { getByTestId } = await renderOverlay(
      <BottomSheet onClose={noop} label="드롭 아이템 기록">
        <View testID="시트안-카드" className="bg-surface" />
      </BottomSheet>,
    )

    expect(flattenStyle(getByTestId('sheet').props.backgroundStyle).backgroundColor).toBe(
      기본테마.bg,
    )
    expect(flattenStyle(getByTestId('시트안-카드').props.style).backgroundColor).toBe(
      기본테마.surface,
    )
  })
})
