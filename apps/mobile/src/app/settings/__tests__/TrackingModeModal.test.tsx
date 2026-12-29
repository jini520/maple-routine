// 이 화면이 지키는 것을 적는다. 검사하는 것은 **선택 → 확인** 2단계다.
//
// 갈린 것 셋
// ① 옵션을 **제목 글자에서 위로 올라가** 잡는다. RN 은 자식 글자를 합쳐 접근성 이름을 만들지
//    않는다.
// ② `aria-pressed` → `aria-selected` → `accessibilityState.selected`.
// ③ 누른 뒤 화면을 보려면 `act` 로 흘려보낸다(`CacheClearConfirm` 테스트).
import { act, fireEvent } from '@testing-library/react-native'

import { ManualSaveError } from '@maple-routine/core/features/manual-save/run'
import { __resetToastsForTest, useToastStore } from '@maple-routine/core/features/toast/store'
import { TRACKING_MODE_OPTIONS } from '@maple-routine/core/features/tracking-mode/copy'
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'
import type { TrackingMode } from '@maple-routine/core/storage/tracking-mode'

import { flushAnimationFrame, renderOverlay, type AtomElement } from '../../../components/__tests__/render-atom'
import { TrackingModeModal } from '../TrackingModeModal'

jest.mock('@maple-routine/core/features/tracking-mode/store', () => ({
  useTrackingModeStore: jest.fn(),
}))

// 이름이 `mock` 으로 시작해야 한다. babel-jest 가 `jest.mock` 팩토리 밖 변수 참조를 막는데
// 그 접두사만 예외로 통과시킨다(다른 화면 테스트와 같은 규칙).
const mockReloadTabStores = jest.fn()
jest.mock('../reload-tab-stores', () => ({
  reloadTabStores: (...args: unknown[]) => mockReloadTabStores(...args),
}))

const mockedStore = jest.mocked(useTrackingModeStore)

type Rendered = Awaited<ReturnType<typeof renderOverlay>>

async function press(element: AtomElement): Promise<void> {
  await act(async () => {
    fireEvent.press(element)
  })
}

function climb(view: Rendered, text: string): AtomElement {
  let node: AtomElement | null = view.getByText(text)
  while (node !== null && node.props.role !== 'button') node = node.parent
  if (node === null) throw new Error(`버튼을 찾지 못했다: ${text}`)
  return node
}

/** `자동`/`수동` 은 주의 문구 안에도 나오므로 **제목 글자를 정확히 일치**로 찾아 올라간다. */
function optionCard(view: Rendered, mode: TrackingMode): AtomElement {
  const option = TRACKING_MODE_OPTIONS.find((item) => item.mode === mode)
  if (option === undefined) throw new Error(`모드를 찾지 못했다: ${mode}`)
  return climb(view, option.title)
}

function mockTrackingModeStore(
  overrides: Partial<ReturnType<typeof useTrackingModeStore>> = {},
): void {
  mockedStore.mockReturnValue({
    mode: 'auto',
    restoreFromStorage: jest.fn(),
    setMode: jest.fn(async () => ({ unseeded: 0 })),
    ...overrides,
  })
}

beforeEach(() => {
  mockTrackingModeStore()
  __resetToastsForTest()
})

afterEach(() => {
  jest.clearAllMocks()
})

describe('TrackingModeModal', () => {
  // 2단계의 핵심. 탭은 **고르는 것일 뿐**이다.
  it('옵션을 탭해도 setMode를 부르지 않고 모달도 닫히지 않는다', async () => {
    const setMode = jest.fn(async () => ({ unseeded: 0 }))
    const onClose = jest.fn()
    mockTrackingModeStore({ setMode })
    const view = await renderOverlay(<TrackingModeModal onClose={onClose} />)

    await press(optionCard(view, 'manual'))

    expect(setMode).not.toHaveBeenCalled()
    expect(onClose).not.toHaveBeenCalled()
    expect(optionCard(view, 'manual').props.accessibilityState?.selected).toBe(true)
    expect(optionCard(view, 'auto').props.accessibilityState?.selected).toBe(false)
  })

  it('현재 모드가 그대로면 적용 버튼이 비활성이다', async () => {
    const view = await renderOverlay(<TrackingModeModal onClose={jest.fn()} />)

    expect(climb(view, '적용').props.accessibilityState?.disabled).toBe(true)

    // 다른 모드를 고르면 살아나고, 원래 모드로 되돌리면 다시 비활성이다.
    await press(optionCard(view, 'manual'))
    expect(climb(view, '적용').props.accessibilityState?.disabled).toBe(false)

    await press(optionCard(view, 'auto'))
    expect(climb(view, '적용').props.accessibilityState?.disabled).toBe(true)
  })

  it('다른 모드를 고르고 적용을 누르면 그 모드로 setMode를 호출하고 닫힌다', async () => {
    const setMode = jest.fn(async () => ({ unseeded: 0 }))
    const onClose = jest.fn()
    mockTrackingModeStore({ setMode })
    const view = await renderOverlay(<TrackingModeModal onClose={onClose} />)

    await press(optionCard(view, 'manual'))
    await press(climb(view, '적용'))

    expect(setMode).toHaveBeenCalledWith('manual')
    expect(onClose).toHaveBeenCalledTimes(1)
  })

  // 시드는 저장소를 채우지만 수동 모드의 표시 목록을 정하는 것은 스토어 메모리의 사본이고, RN 탭 화면은 마운트된 채
  // 남아 스스로 다시 읽지 않는다. 그래서 적용이 끝나면 스케줄러 두 스토어를 여기서 다시 읽힌다(안 그러면 자동 → 수동
  // 직후 보스 탭이 빈 상태로 뜬다). 보스 수익은 회차와 기록 판에 매인 쿼리라 안 부른다.
  it('적용이 끝나면 컨텐츠·보스 두 탭 스토어를 다시 읽힌다', async () => {
    const view = await renderOverlay(<TrackingModeModal onClose={jest.fn()} />)

    await press(optionCard(view, 'manual'))
    await press(climb(view, '적용'))

    expect(mockReloadTabStores).toHaveBeenCalledWith(['content', 'boss'])
  })

  // 시드가 끝나기 전에 읽히면 그 회차가 옛 멤버십을 담는다. 순서가 계약이다.
  it('setMode가 resolve되기 전에는 다시 읽히지 않는다', async () => {
    let finish: () => void = () => {}
    mockTrackingModeStore({
      setMode: jest.fn(
        () =>
          new Promise<{ unseeded: number }>((resolve) => {
            finish = () => resolve({ unseeded: 0 })
          }),
      ),
    })
    const view = await renderOverlay(<TrackingModeModal onClose={jest.fn()} />)

    await press(optionCard(view, 'manual'))
    await press(climb(view, '적용'))

    expect(mockReloadTabStores).not.toHaveBeenCalled()

    await act(async () => {
      finish()
    })

    expect(mockReloadTabStores).toHaveBeenCalledTimes(1)
  })

  // 모드는 이미 수동이라 채운 캐릭터를 보이게 다시 읽히고 닫는다. 토스트는 닫은 뒤에 띄운다.
  it('못 채운 캐릭터가 있으면 모달을 닫고 다시 읽힌 뒤 못 채웠다고 알린다', async () => {
    const toastsAtClose: number[] = []
    const onClose = jest.fn(() => {
      toastsAtClose.push(useToastStore.getState().toasts.length)
    })
    mockTrackingModeStore({ setMode: jest.fn(async () => ({ unseeded: 1 })) })
    const view = await renderOverlay(<TrackingModeModal onClose={onClose} />)

    await press(optionCard(view, 'manual'))
    await press(climb(view, '적용'))
    // 창 안에 선 토스트가 다음 프레임에 들어선다. 그 갱신까지 마친다.
    await flushAnimationFrame()

    expect(toastsAtClose).toEqual([0])
    expect(mockReloadTabStores).toHaveBeenCalledWith(['content', 'boss'])
    expect(useToastStore.getState().toasts.map((toast) => toast.message)).toEqual([
      '컨텐츠를 불러오지 못한 캐릭터가 있습니다',
    ])
  })

  // 모드가 그대로라 닫으면 바뀐 것으로 읽힌다. 열어 둔 채 알리고 다시 누를 수 있게 푼다.
  it('서버가 받지 않으면 모달을 열어 둔 채 저장하지 못했다고 알리고 적용을 다시 켠다', async () => {
    const onClose = jest.fn()
    mockTrackingModeStore({ setMode: jest.fn(async () => Promise.reject(new ManualSaveError('failed'))) })
    const view = await renderOverlay(<TrackingModeModal onClose={onClose} />)

    await press(optionCard(view, 'manual'))
    await press(climb(view, '적용'))
    // 창 안에 선 토스트가 다음 프레임에 들어선다. 그 갱신까지 마친다.
    await flushAnimationFrame()

    expect(onClose).not.toHaveBeenCalled()
    expect(mockReloadTabStores).not.toHaveBeenCalled()
    expect(useToastStore.getState().toasts.map((toast) => toast.message)).toEqual(['저장하지 못했습니다'])
    expect(climb(view, '적용').props.accessibilityState).toMatchObject({ disabled: false, busy: false })
  })

  // 같은 입력을 다시 눌러도 같은 답이라 열어 두어도 저장할 수 없다. 거절 문구는 저장이 이미 띄웠다.
  it('다른 기기 때문에 거절되면 알림 없이 닫는다', async () => {
    const onClose = jest.fn()
    mockTrackingModeStore({ setMode: jest.fn(async () => Promise.reject(new ManualSaveError('rejected'))) })
    const view = await renderOverlay(<TrackingModeModal onClose={onClose} />)

    await press(optionCard(view, 'manual'))
    await press(climb(view, '적용'))

    expect(onClose).toHaveBeenCalledTimes(1)
    expect(useToastStore.getState().toasts).toEqual([])
  })

  it('닫기 X 를 누르면 setMode 없이 닫힌다', async () => {
    const setMode = jest.fn(async () => ({ unseeded: 0 }))
    const onClose = jest.fn()
    mockTrackingModeStore({ setMode })
    const view = await renderOverlay(<TrackingModeModal onClose={onClose} />)

    await press(optionCard(view, 'manual'))
    expect(view.queryByText('취소')).toBeNull()
    await press(view.getByTestId('tracking-mode-modal-close'))

    expect(setMode).not.toHaveBeenCalled()
    expect(onClose).toHaveBeenCalledTimes(1)
    // 바뀐 것이 없으면 다시 읽힐 것도 없다.
    expect(mockReloadTabStores).not.toHaveBeenCalled()
  })

  // 수동 전환의 `setMode` 는 시드가 전부 끝난 뒤에만 resolve 된다. 그동안
  // 닫히면 사용자가 방금 고른 모드가 아직 준비 안 된 상태를 본다.
  it('setMode가 resolve되기 전까지 옵션·닫기 X·적용이 모두 비활성이고 모달이 닫히지 않는다', async () => {
    let finish: () => void = () => {}
    const setMode = jest.fn(
      () =>
        new Promise<{ unseeded: number }>((resolve) => {
          finish = () => resolve({ unseeded: 0 })
        }),
    )
    const onClose = jest.fn()
    mockTrackingModeStore({ setMode })
    const view = await renderOverlay(<TrackingModeModal onClose={onClose} />)

    await press(optionCard(view, 'manual'))
    await press(climb(view, '적용'))

    // 스피너가 라벨을 덮고 라벨은 그대로 남는다.
    const applying = climb(view, '적용')
    expect(applying.props.accessibilityState).toMatchObject({ disabled: true, busy: true })
    expect(view.getByTestId('tracking-mode-modal-close').props.accessibilityState?.disabled).toBe(true)
    expect(optionCard(view, 'auto').props.accessibilityState?.disabled).toBe(true)
    expect(onClose).not.toHaveBeenCalled()

    await act(async () => {
      finish()
    })

    expect(onClose).toHaveBeenCalledTimes(1)
  })

  // "저장 도중엔 닫을 수 없다"캐릭터 관리 저장 진행률 모달과 같은 원칙.
  it('적용 중에는 오버레이를 눌러도 닫히지 않는다', async () => {
    const setMode = jest.fn(() => new Promise<{ unseeded: number }>(() => {}))
    const onClose = jest.fn()
    mockTrackingModeStore({ setMode })
    const view = await renderOverlay(<TrackingModeModal onClose={onClose} />)

    await press(optionCard(view, 'manual'))
    await press(climb(view, '적용'))
    await press(view.getByTestId('tracking-mode-modal-overlay'))

    expect(onClose).not.toHaveBeenCalled()
  })
})
