// 사라지거나 형태가 바뀐 케이스만 여기 적는다.
//
// *"body 직속으로 렌더링한다"* → **`react-native` 의 `Modal` 을 쓴다**로 바뀐다(같은 계약의 RN 판:
//   부모 레이아웃과 무관하게 화면 전체를 덮는다).
// *"뒷 페이지 스크롤을 막는다"* → **사라진다.** 네이티브 윈도우가 구조적으로 한다.
// 클래스 문자열을 보던 자리는 **스타일 값**을 본다(`panel-on-scrim` → 실제 테두리 색).
// `align` 두 케이스는 `pt-[calc(var(--sa-top)+2rem)]` 대신 실제 `paddingTop` 숫자를 잰다.
import { fireEvent, within } from '@testing-library/react-native'
import { Dimensions, Platform, Text, View } from 'react-native'

import { resolveModalMaxHeight } from '../../../../lib/modal-max-height'
import { flattenStyle, renderOverlay, 기본테마 } from '../../../__tests__/render-atom'
import { act } from '@testing-library/react-native'
import { getThemeDefinition } from '../../../../lib/theme/theme-registry'
import { __resetThemeAppearanceForTest, setThemeAppearance } from '../../../../theme/appearance-store'
import { buildSheetScopeVariables } from '../../../../theme/theme-vars'
import { markBootSplashCovering, markBootSplashDone } from '../../../../hooks/useBootSplashDone'
import { closeNativeModals, reopenNativeModals } from '../../../../lib/native-modal-gate'
import { Modal } from '../Modal'

const noop = (): void => {}

describe('Modal', () => {
  /*
   * 안드로이드에서 RN `Modal` 은 별도 네이티브 창이라 앱 루트의 제스처 뿌리 밖이다. 그 안에
   * 뿌리를 한 번 더 안 세우면 창 안의 제스처가 이벤트를 하나도 못 받는다 - 탭은 RN 응답자
   * 시스템이라 멀쩡해서 **눌리는데 끌리지 않는다** 로 나온다(실기기 계측: 트리 17건 · 모달 안 0건).
   */
  it('제스처 뿌리가 모달 안에 선다', async () => {
    const { getByTestId } = await renderOverlay(
      <Modal onClose={noop}>
        <Modal.Panel>
          <Text>내용</Text>
        </Modal.Panel>
      </Modal>,
    )

    expect(getByTestId('modal-gesture-root')).toBeTruthy()
  })

  it('오버레이(바깥 영역)를 누르면 onClose 가 호출된다', async () => {
    const onClose = jest.fn()
    const { getByTestId } = await renderOverlay(
      <Modal onClose={onClose} testId="test-modal">
        <Modal.Card>
          <Text>내용</Text>
        </Modal.Card>
      </Modal>,
    )

    await fireEvent.press(getByTestId('test-modal'))

    expect(onClose).toHaveBeenCalledTimes(1)
  })

// RN 에는 버블링이 없어 **터치를 누가 가져가는지**로 같은 일을
  // 한다. 패널이 responder 를 선언하지 않으면 바깥 `Pressable` 이 받아 모달이 닫힌다.
  it.each([
    ['Modal.Card', <Modal.Card key="card"><Text>내용</Text></Modal.Card>],
    ['Modal.Panel', <Modal.Panel key="panel"><View><Text>내용</Text></View></Modal.Panel>],
  ])('%s 은 안쪽 터치를 자기가 가져간다', async (_label, panel) => {
    const { getByText } = await renderOverlay(<Modal onClose={noop}>{panel}</Modal>)

    let node = getByText('내용').parent
    let claims = false
    while (node !== null) {
      if (typeof node.props.onStartShouldSetResponder === 'function') {
        claims = node.props.onStartShouldSetResponder({} as never) === true
        break
      }
      node = node.parent
    }

    expect(claims).toBe(true)
  })

  // 패널은 테두리 없이 바탕색 차이로만 스크림과 갈린다. 테두리가 되살아나면 공통 모달이 두 모양으로 다시 갈린다.
  it('Modal.Card 에는 테두리가 없다', async () => {
    const { getByTestId } = await renderOverlay(
      <Modal onClose={noop}>
        <Modal.Card>
          <Text>내용</Text>
        </Modal.Card>
      </Modal>,
    )

    expect(flattenStyle(getByTestId('modal-card').props.style).borderWidth ?? 0).toBe(0)
  })

  it('기본값은 상단 정렬이며 상태바를 피해 여백을 둔다', async () => {
    const { getByTestId } = await renderOverlay(
      <Modal onClose={noop} testId="test-modal">
        <Modal.Card>
          <Text>내용</Text>
        </Modal.Card>
      </Modal>,
    )

    // 안전영역 상단 59 + 2rem
    expect(flattenStyle(getByTestId('test-modal').props.style).paddingTop).toBe(59 + 32)
  })

  it('align="center" 면 세로 중앙에 놓는다. 키보드를 띄우지 않는 모달용', async () => {
    const { getByTestId } = await renderOverlay(
      <Modal onClose={noop} align="center" testId="test-modal">
        <Modal.Card>
          <Text>내용</Text>
        </Modal.Card>
      </Modal>,
    )

    const style = flattenStyle(getByTestId('test-modal').props.style)
    expect(style.justifyContent).toBe('center')
    expect(style.paddingTop).toBeUndefined()
  })

  // 안드로이드에서 스크림이 하단 내비 영역을 **한 박자 늦게** 덮었다(실기기 보고).
  // 모달의 크기는 안드로이드가 잰 값이 state 로 건너와 정해지는데, 창이 붙기 전 높이가 먼저
  // 오고 인셋이 자리잡은 뒤 전체 높이가 온다. `flex-1` 은 그것을 그대로 따라간다.
  // 늦게 안 오는 값(표시 높이)으로 바닥을 깔아 첫 프레임부터 덮게 한다.
  describe('스크림 바닥', () => {
    afterEach(() => {
      Platform.OS = 'ios'
    })

    it('안드로이드에서는 표시 높이를 최소 높이로 깐다', async () => {
      Platform.OS = 'android'
      jest.spyOn(Dimensions, 'get').mockReturnValue({
        width: 412,
        height: 915,
        scale: 2.625,
        fontScale: 1,
      })

      const { getByTestId } = await renderOverlay(
        <Modal onClose={noop} testId="test-modal">
          <Modal.Card>
            <Text>내용</Text>
          </Modal.Card>
        </Modal>,
      )

      expect(flattenStyle(getByTestId('test-modal').props.style).minHeight).toBe(915)
    })

    // iOS 는 모달이 전체 화면 뷰라 이 문제가 없다. 깔면 회전·분할 화면에서 되레 어긋난다.
    it('iOS 에서는 안 깐다', async () => {
      const { getByTestId } = await renderOverlay(
        <Modal onClose={noop} testId="test-modal">
          <Modal.Card>
            <Text>내용</Text>
          </Modal.Card>
        </Modal>,
      )

      expect(flattenStyle(getByTestId('test-modal').props.style).minHeight).toBeUndefined()
    })
  })

  //  후반. 하드웨어 뒤로가기는 스택을 pop 하지 않고 이 오버레이만 닫는다.
  it('안드로이드 뒤로가기(onRequestClose)가 onClose 로 이어진다', async () => {
    const onClose = jest.fn()
    const { getByTestId } = await renderOverlay(
      <Modal onClose={onClose} testId="test-modal">
        <Modal.Card>
          <Text>내용</Text>
        </Modal.Card>
      </Modal>,
    )

    const modal = getByTestId('test-modal-modal', { includeHiddenElements: true })
    ;(modal.props.onRequestClose as () => void)()

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  // 짧은 화면(폴드 커버 · 인너)에서 테마 모달이 완료 버튼째 화면 밖으로 넘쳤다(#530).
  describe('짧은 화면의 상한', () => {
    /** iOS 테스트 창 높이에서 안전영역(상 59 · 하 34)을 뺀 상한. */
    function capOf(align: 'top' | 'center'): number {
      return resolveModalMaxHeight({
        windowHeightPx: Dimensions.get('window').height,
        insetTopPx: 59,
        insetBottomPx: 34,
        align,
      })
    }

    it.each(['top', 'center'] as const)('%s 정렬 카드는 안전영역 안의 높이를 상한으로 갖는다', async (align) => {
      const { getByTestId } = await renderOverlay(
        <Modal onClose={noop} align={align}>
          <Modal.Card>
            <Text>내용</Text>
          </Modal.Card>
        </Modal>,
      )

      expect(flattenStyle(getByTestId('modal-card').props.style).maxHeight).toBe(capOf(align))
    })

    it('Modal.Panel 도 같은 상한을 갖는다', async () => {
      const { getByTestId } = await renderOverlay(
        <Modal onClose={noop}>
          <Modal.Panel>
            <Text>내용</Text>
          </Modal.Panel>
        </Modal>,
      )

      expect(flattenStyle(getByTestId('modal-panel').props.style).maxHeight).toBe(capOf('top'))
    })

    it('footer 는 스크롤 밖에 서고 본문은 스크롤 안에 선다', async () => {
      const { getByTestId, getByText } = await renderOverlay(
        <Modal onClose={noop}>
          <Modal.Card footer={<Text>완료</Text>}>
            <Text>본문</Text>
          </Modal.Card>
        </Modal>,
      )

      const scroll = getByTestId('modal-card-scroll')
      expect(within(scroll).getByText('본문')).toBeTruthy()
      expect(within(scroll).queryByText('완료')).toBeNull()
      expect(getByText('완료')).toBeTruthy()
    })

    /** 스크롤이 자기 칸과 내용 높이를 잰 것처럼 이벤트를 넣는다. */
    async function measure(scroll: Parameters<typeof fireEvent.scroll>[0], viewport: number, content: number): Promise<void> {
      await fireEvent(scroll, 'layout', { nativeEvent: { layout: { x: 0, y: 0, width: 300, height: viewport } } })
      await fireEvent(scroll, 'contentSizeChange', 300, content)
    }

    // 넘치지 않는 모달에서 스크롤이 살아 있으면 파티 인원 모달의 비율 슬라이더와 제스처를 다툰다.
    it('내용이 칸에 들어가면 스크롤도 페이드도 없다', async () => {
      const { getByTestId, queryByTestId } = await renderOverlay(
        <Modal onClose={noop}>
          <Modal.Card>
            <Text>본문</Text>
          </Modal.Card>
        </Modal>,
      )

      const scroll = getByTestId('modal-card-scroll')
      await measure(scroll, 300, 300)

      expect(scroll.props.scrollEnabled).toBe(false)
      expect(queryByTestId('modal-card-fade-top')).toBeNull()
      expect(queryByTestId('modal-card-fade-bottom')).toBeNull()
    })

    it('넘치면 스크롤이 켜지고 가려진 쪽에만 페이드가 선다', async () => {
      const { getByTestId, queryByTestId } = await renderOverlay(
        <Modal onClose={noop}>
          <Modal.Card>
            <Text>본문</Text>
          </Modal.Card>
        </Modal>,
      )

      const scroll = getByTestId('modal-card-scroll')
      await measure(scroll, 300, 700)

      expect(scroll.props.scrollEnabled).toBe(true)
      expect(queryByTestId('modal-card-fade-top')).toBeNull()
      expect(getByTestId('modal-card-fade-bottom')).toBeTruthy()

      await fireEvent.scroll(scroll, {
        nativeEvent: {
          contentOffset: { y: 400 },
          contentSize: { height: 700 },
          layoutMeasurement: { height: 300 },
        },
      })

      expect(getByTestId('modal-card-fade-top')).toBeTruthy()
      expect(queryByTestId('modal-card-fade-bottom')).toBeNull()
    })
  })
})

// 다크 바탕은 매우 어두워 테두리 없는 패널이 스크림에 묻힌다. 바텀시트처럼 표면 계열을 한 칸 올린다.
describe('Modal.Card: 다크에서 표면 계열을 한 칸 올린다', () => {
  const 검은마법사 = getThemeDefinition('검은마법사')
  const 스코프 = buildSheetScopeVariables(검은마법사)

  beforeEach(__resetThemeAppearanceForTest)
  afterEach(__resetThemeAppearanceForTest)

  it('패널과 패널 안 `bg-surface` 가 올린 값으로 풀린다', async () => {
    const { getByTestId } = await renderOverlay(
      <Modal onClose={noop}>
        <Modal.Card>
          <View testID="패널안-칸" className="bg-surface" />
        </Modal.Card>
      </Modal>,
    )
    await act(async () => {
      setThemeAppearance('검은마법사', 검은마법사)
    })

    expect(flattenStyle(getByTestId('modal-card').props.style).backgroundColor).toBe(스코프['--color-surface'])
    expect(flattenStyle(getByTestId('패널안-칸').props.style).backgroundColor).toBe(스코프['--color-surface'])
    // 이 단언에 판별력이 있으려면 올린 값이 원래 값과 달라야 한다.
    expect(스코프['--color-surface']).not.toBe(검은마법사.surface)
  })

  it('라이트에서는 올리지 않는다', async () => {
    const { getByTestId } = await renderOverlay(
      <Modal onClose={noop}>
        <Modal.Card>
          <Text>내용</Text>
        </Modal.Card>
      </Modal>,
    )

    expect(flattenStyle(getByTestId('modal-card').props.style).backgroundColor).toBe(기본테마.surface)
  })

  // RN `Modal` 은 따로 창을 띄워 트리 맨 위의 `BootSplash` 보다도 위에 그려진다. 부팅 때 먼저 정해진 모달이 주황 화면 위에 뜨던 원인이다.
  it('부팅 스플래시가 걷히기 전에는 그리지 않고, 걷히면 그린다', async () => {
    markBootSplashCovering()
    const view = await renderOverlay(
      <Modal onClose={noop} testId="gated">
        <Modal.Panel>
          <Text>내용</Text>
        </Modal.Panel>
      </Modal>,
    )
    expect(view.queryByText('내용')).toBeNull()

    await act(async () => {
      markBootSplashDone()
    })
    expect(view.getByText('내용')).toBeTruthy()
  })

  // 떠 있는 채 앱을 다시 띄우면 iOS 에서 이 모달의 투명한 화면이 남아 다시 띄운 앱의 터치를 모두 막는다.
  it('다시 띄우기 전 모달 닫기가 걸리면 내리고, 내려갔다는 알림이 그 기다림을 푼다', async () => {
    const view = await renderOverlay(
      <Modal onClose={noop} testId="closing">
        <Modal.Panel>
          <Text>내용</Text>
        </Modal.Panel>
      </Modal>,
    )
    const dismissed = view.getByTestId('closing-modal').props.onDismiss as () => void

    let settled = false
    await act(async () => {
      void closeNativeModals().then(() => {
        settled = true
      })
    })
    expect(view.queryByText('내용')).toBeNull()
    expect(settled).toBe(false)

    await act(async () => {
      dismissed()
    })
    expect(settled).toBe(true)

    await act(async () => {
      reopenNativeModals()
    })
    expect(view.getByText('내용')).toBeTruthy()
  })
})
