// 떠 있는 바가 **화면 안에서** 규칙대로 도는가. 규칙 자체는 `bar-groups.test.ts` 가
// 순수 함수로 고정하므로, 여기서 물을 것은 그 규칙이 **실제 내비게이션에 배선됐는가** 다:
// 눌렀을 때 화면이 바뀌는가· ← 가 서는 자리.
//
// 여기에 광고 게이트 배선도 함께 물었다(그룹 이동에만 걸리는가). 전면광고를 걷으며 그 묶음을
// 통째로 지웠다. **목을 두고 안 불린다 를 물어 봐야 헛것이다**:
// 모듈을 아무도 import 하지 않으므로 그 단언은 배선이 되살아나도 초록이다. 지금 그 자리를 지키는
// 것은 소스를 훑는 `src/__tests__/interstitial-policy.test.ts` 다.
import { act, fireEvent, render as renderNow, screen, within } from '@testing-library/react-native'
import { Dimensions, Platform, StyleSheet } from 'react-native'
import { isLiquidGlassAvailable } from 'expo-glass-effect'
import { getAnimatedStyle } from 'react-native-reanimated'
import { useAppEntryStore } from '@maple-routine/core/features/app-entry/store'

import jobThemes from '../../data/job-themes.json'
import type { ThemeDefinition, ThemeName } from '../../types/theme'

import {
  BACK_CIRCLE,
  BACK_GAP,
  BAR_MAX_WIDTH,
  BAR_SIDE_MARGIN,
  resolveBottomBarMetrics,
  resolveRailBarMetrics,
} from '../../lib/bottom-bar-metrics'
import { resolveBarColors } from '../../components/organisms/BottomBar/bar-colors'
import { resolveScreenLayout } from '../../lib/screen-layout'
import { __resetThemeAppearanceForTest, setThemeAppearance } from '../../theme/appearance-store'
import { resetBarStoreForTests, setLastSub } from '../../components/organisms/BottomBar/bar-store'
import { useBarOrderStore } from '@maple-routine/core/features/bar-order/store'
import { DEFAULT_BAR_ORDER, type BarOrder } from '@maple-routine/core/navigation/bar-groups'
import { setHapticsPort, setSystemBarsPort } from '@maple-routine/core/native/ports'
import { buttonNavigationSystemBarsPort, noopSystemBarsPort } from '@maple-routine/core/native/__tests__/fake-native-ports'
import { __resetScrollToTopForTest, registerScrollToTop } from '../scroll-to-top'
import { NavigationHarness } from './harness'
import { installMemoryPreferences } from './memory-preferences'

// Liquid Glass 가 **없는** 쪽을 그릴 수 있어야 한다. jest 에서 이 함수는 참을
// 내주므로(유리 경로), 폴백을 물으려면 여기서만 거짓으로 돌려세운다. 기본값은 참 그대로다.
jest.mock('expo-glass-effect', () => ({
  ...jest.requireActual('expo-glass-effect'),
  isLiquidGlassAvailable: jest.fn(() => true),
}))

const isLiquidGlassAvailableMock = isLiquidGlassAvailable as jest.MockedFunction<
  typeof isLiquidGlassAvailable
>

// **`act` 로 감싸지 않는다.** 이 시점에는 마운트된 컴포넌트가 없어 감쌀 이유가 없고, 렌더 *전*의
// `act` 는 뒤따르는 `render` 가 `null` 을 내게 만든다(`RootNavigator.test.tsx` 머리말).
//
// 시계는 가짜다. 앱 트리의 초기화 카운트다운이 실제 시계로 1초마다 울리면, 부하로 케이스가 길어질 때 `act` 밖에서
// 화면을 바꾼다. 더블 터치의 300ms 창도 누름 사이의 실제 시간을 재므로 부하에서 결과가 바뀐다. 시간은 `settle` 만 넘긴다.
beforeEach(() => {
  jest.useFakeTimers()
  installMemoryPreferences()
  resetBarStoreForTests()
  __resetScrollToTopForTest()
  isLiquidGlassAvailableMock.mockReturnValue(true)
  useAppEntryStore.setState({ stage: 'ready' })
  useBarOrderStore.setState({ order: DEFAULT_BAR_ORDER })
})

afterEach(() => {
  useAppEntryStore.setState({ stage: 'signIn' })
  __resetThemeAppearanceForTest()
  setSystemBarsPort(noopSystemBarsPort)
  jest.useRealTimers()
})

/**
 * 탭 전환을 `act` 안에서 끝까지 흘려보내는 함수. 탭 화면(`BottomTabView`)은 전환 애니메이션이 끝난 뒤 32ms 타이머로 상태를
 * 바꾼다. 가짜 시계를 그만큼 넘겨 그 갱신까지 검사 전에 반영한다.
 */
async function settle(): Promise<void> {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(TAB_TRANSITION_SETTLE_MS)
  })
}

/** jest 의 네이티브 애니메이션 목이 끝을 알리는 16ms 와 그 뒤 탭 화면이 거는 32ms 타이머를 더한 시간. */
const TAB_TRANSITION_SETTLE_MS = 16 + 32

/** 그린 뒤 남은 틱을 흘려보낸다. */
async function render(element: React.ReactElement): Promise<ReturnType<typeof renderNow>> {
  const view = await renderNow(element)
  await settle()
  return view
}

/**
 * 바의 칸 하나를 누른다. 바는 칸마다 누름 과녁을 두지 않고 바 전체의 제스처로 누름 · 끌기를 받는다. jest 는 그 제스처를
 * 손가락으로 움직일 수 없어서, 칸이 받는 접근성 동작(`activate`)으로 누른다. 누름 · 끌기 판정은 `bar-motion.test.ts` 가 본다.
 */
async function press(testID: string): Promise<void> {
  await act(async () => {
    fireEvent(screen.getByTestId(testID), 'accessibilityAction', { nativeEvent: { actionName: 'activate' } })
  })
  await settle()
}

// 유리는 OS 외형이 아니라 앱 테마를 따라야 한다.
//
// `GlassView` 의 `colorScheme` 기본값은 `'auto'`(= 시스템 외형)인데 이 앱은 자체 테마를 쓴다.
// 그 배선이 빠지면 라이트 OS 에서 다크 테마를 켰을 때 새까만 페이지 위에 밝은 유리판이 뜨고,
// 스냅샷을 포함해 어느 테스트도 이것을 잡지 못한다. 그래서 명시로 건다.
//
// 유리판은 누름 과녁 밖에 있어야 한다. 판을 `Pressable` 안에 두면 iOS 가 그 `GlassView`
// 를 아예 그리지 않는다. 알약과 코드가 한 글자도 다르지 않고 런타임 props 까지 같은데도
// 그렇다. 판을 바 루트로 꺼내면 바로 살아난다(바 대비 −15.7 → +23.1). 네이티브 렌더는 jest
// 로 못 보므로 깨졌던 구조 자체를 건다.
// 안쪽에 선이 많은 그림(달력 · 목록 · 장부 등)은 SF Symbols 자리로 옮겨 가 색만 바꾼다. 남은 앱 아이콘은 활성일 때 면을
// 채우고 굵기는 그대로다. 채우기와 굵히기를 함께 하면 채운 그림이 과해진다.
describe('앱 아이콘은 활성이어도 굵기가 그대로다', () => {
  const strokes = (id: string): number[] =>
    [...JSON.stringify(screen.getByTestId(id)).matchAll(/"strokeWidth":([0-9.]+)/g)].map(
      ([, value]) => Number(value),
    )

  it.each([
    ['bar-sub-Boss', 'bar-group-schedule'],
    ['bar-sub-Profit', 'bar-group-ledger'],
    ['bar-group-utility', 'bar-group-utility'],
  ] as const)('%s', async (target, entry) => {
    await render(<NavigationHarness />)
    await press(entry)
    if (target !== entry) await press(target)

    const active = strokes(target)
    expect(active.length).toBeGreaterThan(0)
    expect(active.every((width) => width === 1.5)).toBe(true)
  })
})

describe('활성 아이콘 채우기는 가려서 한다', () => {
  it.each([
    ['today', true],
    ['utility', true],
  ] as const)('%s 그룹의 활성 아이콘 fill 은 %s 다', async (group, filled) => {
    await render(<NavigationHarness />)
    await press(`bar-group-${group}`)

    const item = JSON.stringify(screen.getByTestId(`bar-group-${group}`))
    // 커스텀 아이콘은 뿌리에 자기 `fill="none"` 을 갖는다. **none 이 있나** 가 아니라
    // **none 아닌 fill 이 하나라도 있나** 를 물어야 한다.
    const fills = [...item.matchAll(/"fill":"([^"]*)"/g)].map(([, value]) => value)

    expect(item).toContain('strokeWidth')
    expect(fills.some((value) => value !== 'none')).toBe(filled)
  })
})

// iOS 는 일곱 자리에 SF Symbols 그림을 쓰고 활성일 때 색만 바꾼다. 채우거나 굵히면 안쪽 선이 사라진다.
describe('SF Symbols 자리', () => {
  const tintOf = (testID: string): unknown[] =>
    [...JSON.stringify(screen.getByTestId(testID)).matchAll(/"tintColor":"([^"]*)"/g)].map(([, value]) => value)

  it('스케줄러 · 더보기 칸은 그림에 색을 입히고, 활성과 비활성의 색이 다르다', async () => {
    await render(<NavigationHarness />)
    const inactive = tintOf('bar-group-settings')

    await press('bar-group-settings')
    const active = tintOf('bar-group-settings')

    expect(inactive).toHaveLength(1)
    expect(active).toHaveLength(1)
    expect(active[0]).not.toBe(inactive[0])
    expect(JSON.stringify(screen.getByTestId('bar-group-settings'))).not.toContain('strokeWidth')
  })
})

describe('← 판이 누름 과녁 밖에 있다', () => {
  it('유리판은 bar-back 의 자식이 아니다', async () => {
    await render(<NavigationHarness />)
    await press('bar-group-schedule')

    expect(screen.getByTestId('bar-back-plate')).toBeTruthy()
    expect(JSON.stringify(screen.getByTestId('bar-back'))).not.toContain('GlassEffect')
  })
})

describe('유리가 앱 테마를 따른다', () => {
  it.each([
    ['혼테일', 'dark'],
    ['레테', 'dark'],
    ['검은마법사', 'dark'],
    ['머쉬맘', 'light'],
  ] as const)('%s 를 켜면 유리가 %s 로 그려진다', async (theme, mode) => {
    setThemeAppearance(theme, (jobThemes as Record<ThemeName, ThemeDefinition>)[theme])

    await render(<NavigationHarness />)

    expect(screen.getByTestId('bar-glass').props.colorScheme).toBe(mode)
  })
})

// 바와 페이지는 선이 아니라 그림자로 가른다. 앱의 다른 판들처럼 테두리를 걷었다.
it('바에 테두리가 없다', async () => {
  await render(<NavigationHarness />)

  expect(StyleSheet.flatten(screen.getByTestId('bottom-bar').props.style).borderWidth).toBeUndefined()
})

describe('바는 **지금 페이지** 가 정하는 층을 그린다', () => {
  it('앱을 켜면 today · 그룹 행 · ← 없음', async () => {
    await render(<NavigationHarness />)

    expect(screen.getByTestId('screen-Today')).toBeTruthy()
    expect(screen.getByTestId('bar-group-schedule')).toBeTruthy()
    expect(screen.queryByTestId('bar-back')).toBeNull()
  })

  it('하위를 가진 그룹에 들어가면 하위 행 + ← 가 선다', async () => {
    await render(<NavigationHarness />)

    await press('bar-group-schedule')

    expect(screen.getByTestId('screen-Appointments')).toBeTruthy()
    expect(screen.getByTestId('bar-sub-Boss')).toBeTruthy()
    expect(screen.getByTestId('bar-back')).toBeTruthy()
 // 하위 행이 떴으면 그룹 행은 자리를 비운다. 한 줄에 두 층이 겹칠 수 없다.
    expect(screen.queryByTestId('bar-group-schedule')).toBeNull()
  })

  it('하위가 없는 그룹은 그룹 행을 유지한다. ← 도 안 선다', async () => {
    await render(<NavigationHarness />)

    await press('bar-group-settings')

    expect(screen.getByTestId('screen-Settings')).toBeTruthy()
    expect(screen.getByTestId('bar-group-utility')).toBeTruthy()
    expect(screen.queryByTestId('bar-back')).toBeNull()
  })
})

// 떠 있는 것의 층은 **형제 순서**가 정한다.
//
// 펼침판이 화면 **안**에서 그려지던 동안 바는 그 위였다. 펴도 바만 안 흐려졌고, 편 채로 바를 눌러
// 다른 탭으로 갈 수 있었다. `zIndex` 로는 못 고친다(부모가 다르다). 지금은 펼침판이 `LayerStack` 의
// `layout` 안 **바 뒤** 슬롯에 그려지므로, 여기서 물을 것은 **그리는 순서 하나**다.
describe('펼침판은 바보다 뒤에 그려진다', () => {
 /** `toJSON` 을 훑어 그리는 순서대로 낸 testID 목록. 뒤에 있는 것이 위에 그려진다. */
  function 그리는순서(): string[] {
    const order: string[] = []

    function walk(node: unknown): void {
      if (Array.isArray(node)) {
        node.forEach(walk)
        return
      }
      if (node === null || typeof node !== 'object') return

      const element = node as { props?: Record<string, unknown>; children?: unknown }
      const testID = element.props?.testID
      if (typeof testID === 'string') order.push(testID)
      walk(element.children)
    }

    walk(screen.toJSON())
    return order
  }

  it('가계부의 스크림·＋ 가 바 뒤에 선다. 백드롭이 바를 덮는다', async () => {
    await render(<NavigationHarness />)

    await press('bar-group-ledger')
    await press('bar-sub-Cashbook')

    const order = 그리는순서()

    expect(order).toContain('speed-dial-scrim')
    expect(order.indexOf('speed-dial-scrim')).toBeGreaterThan(order.indexOf('bottom-bar'))
    expect(order.indexOf('speed-dial-actions')).toBeGreaterThan(order.indexOf('bottom-bar'))
  })
})

describe('← 는 **한 층 내려온 자리**로 되돌린다', () => {
  it('설정 → 스케줄 → ← → 설정', async () => {
    await render(<NavigationHarness />)

    await press('bar-group-settings')
    await press('bar-group-schedule')
    expect(screen.getByTestId('screen-Appointments')).toBeTruthy()

    await press('bar-back')

    expect(screen.getByTestId('screen-Settings')).toBeTruthy()
    expect(screen.queryByTestId('bar-back')).toBeNull()
  })

  it('하위끼리 이동은 쌓이지 않아 ← 가 그룹 밖으로 나간다', async () => {
    await render(<NavigationHarness />)

    await press('bar-group-utility')
    await press('bar-group-ledger')
    await press('bar-sub-Cashbook')
    await press('bar-sub-Profit')
    await press('bar-sub-Cashbook')

    expect(screen.getByTestId('screen-Cashbook')).toBeTruthy()

    await press('bar-back')

    expect(screen.getByTestId('screen-Utility')).toBeTruthy()
  })

 // 기록 없는 ←(페이지를 두고 그룹 행만 연다)는 앱을 켠 뒤로는 도달하지 않는다. 첫 화면이
 // 그룹 행이라 하위로 내려가는 순간 기록이 반드시 하나 생기기 때문이다. 그 사실 자체가 그
 // 분기가 안전망인 근거라 여기 남긴다. 규칙 자체는 `bar-groups.test.ts` 가 상태를 직접 만들어
 // 고정한다.
  it('하위를 오간 뒤에도 ← 는 내려오기 전 자리로 나간다. 그룹 행만 열리지 않는다', async () => {
    await render(<NavigationHarness />)

    await press('bar-group-schedule')
    await press('bar-sub-Boss')
    await press('bar-back')

    expect(screen.getByTestId('screen-Today')).toBeTruthy()
  })
})

// 바는 두 플랫폼에 같은 스타일로 도달해야 한다.
//
// `shadowOpacity`·`shadowRadius`·`shadowOffset` 은 iOS 전용 프롭이다. 그것으로 쓰면
// 안드로이드에는 맞춰 둔 층이 하나도 도달하지 않고 `elevation` 의 기본 그림자만 남는다.
// 폴백 알약이 분홍이면 색으로 이미 갈려 있어 그 부재가 안 보이고, 그 색을 빼는 순간 그림자가
// 유일한 층 장치가 된다.
//
// 눈으로는 못 잡는 부류다. 시뮬레이터만 보면 언제나 초록이고 안드로이드에서만 다르게 그려진다.
describe('바의 스타일이 플랫폼을 안 가린다', () => {
  const IOS_ONLY = ['shadowOpacity', 'shadowRadius', 'shadowOffset'] as const

  const styleOf = (testID: string): Record<string, unknown> =>
    Object.assign({},...[screen.getByTestId(testID).props.style].flat(2)) as Record<
      string,
      unknown
    >

  // 그림자는 유리가 없는 곳(iOS 26 미만 · 안드로이드)의 판에만 있다.
  it.each(['bar-plate', 'bar-pill-plate', 'bar-back-plate'])(
    '%s. 그림자를 boxShadow 로 쓴다',
    async (testID) => {
      isLiquidGlassAvailableMock.mockReturnValue(false)
      await render(<NavigationHarness />)
 // ← 판은 하위 행에만 마운트된다.
      await press('bar-group-ledger')

      const style = styleOf(testID)

      expect(style.boxShadow).toEqual(expect.any(String))
      for (const prop of IOS_ONLY) expect(style[prop]).toBeUndefined()
      // `elevation` 을 함께 걷지 않으면 안드로이드에서 그림자가 **두 번** 그려진다.
      expect(style.elevation).toBeUndefined()
    },
  )

  // 안드로이드 `Text` 는 글자 상자에 폰트 메트릭 여백을 넣어 iOS 보다 상자가 크다. 그래서
  // 아이콘→라벨 간격이 27 → 30px 이 되고 블록이 5px 자라 아이콘이 3px 위로 밀렸다.
  it('라벨이 폰트 메트릭 여백을 끈다', async () => {
    await render(<NavigationHarness />)

    // 화면 헤더에도 같은 글자가 있으므로 **바 안에서** 찾는다.
    const label = within(screen.getByTestId('bar-group-today')).getByText('today')
    const style = Object.assign({},...[label.props.style].flat(2)) as Record<string, unknown>

    expect(style.includeFontPadding).toBe(false)
  })

 // 바의 치수는 **창 폭에서 계산**된다. 값 자체는 `bottom-bar-metrics.test.ts`
 // 가 지키므로 여기서 물을 것은 **바가 그 함수를 실제로 보는가** 다. 숫자를 손으로 적어 두면 바와
  // 콘텐츠 인셋(`ScreenScroll`)이 서로 다른 값을 믿는 상태가 조용히 만들어진다.
  it('바의 폭·높이가 창 폭에서 나온다', async () => {
    await render(<NavigationHarness />)
    const metrics = resolveBottomBarMetrics(Dimensions.get('window').width, {
      platform: 'ios',
      bottomSafeAreaPx: 34,
      buttonNavigation: false,
    })

    expect(styleOf('bottom-bar').height).toBe(metrics.heightPx)
    expect(styleOf('bar-content').left).toBe(metrics.sideMarginPx)
    expect(styleOf('bar-content').width).toBe(metrics.widthPx)
  })

  // iOS 시스템 탭 바는 아래 끝이 화면 아래에서 좌우 여백과 같은 21 이고, 홈 인디케이터 자리 안으로 내려간다.
  it('iOS 는 화면 아래에서 21 에 선다', async () => {
    await render(<NavigationHarness />)

    expect(styleOf('bottom-bar').bottom).toBe(BAR_SIDE_MARGIN)
  })

  describe('안드로이드', () => {
    const 원래플랫폼 = Platform.OS
    beforeEach(() => {
      Object.defineProperty(Platform, 'OS', { value: 'android', configurable: true, writable: true })
    })
    afterEach(() => {
      Object.defineProperty(Platform, 'OS', { value: 원래플랫폼, configurable: true, writable: true })
    })

    // 3버튼 내비게이션 바는 버튼 줄 전체가 인셋이라, 안전영역 바로 위에 서면 바가 버튼 줄에 붙는다(#984).
    // 띄우는 높이는 좌우 최소 여백과 같아 바가 세 방향에서 같은 간격으로 뜬다.
    it('3버튼 내비게이션 바가 있으면 안전영역 위 21 에 선다', async () => {
      setSystemBarsPort(buttonNavigationSystemBarsPort)
      await render(<NavigationHarness />)

      expect(styleOf('bottom-bar').bottom).toBe(34 + BAR_SIDE_MARGIN)
    })

    it('3버튼 내비게이션 바가 없으면 안전영역 바로 위에 선다', async () => {
      await render(<NavigationHarness />)

      expect(styleOf('bottom-bar').bottom).toBe(34)
    })
  })

 // 큰 화면에서 캡슐이 계속 늘어나지 않는다. 테스트 창(750pt)이 이미 상한 밖이라
 // 이 단언이 **상한이 실제로 걸린 자리** 를 본다.
  it('창이 상한보다 넓으면 바가 상한에서 멈추고 가운데 선다', async () => {
    await render(<NavigationHarness />)
    const windowWidth = Dimensions.get('window').width
    const style = styleOf('bar-content')

    expect(windowWidth).toBeGreaterThan(BAR_MAX_WIDTH)
    expect(style.width).toBe(BAR_MAX_WIDTH)
    expect(style.left).toBe((windowWidth - BAR_MAX_WIDTH) / 2)
  })
})

// 재질이 없는 쪽은 흉내 내지 않는다.
//
// `expo-glass-effect` 는 iOS 26 이상에서만 산다. 그 아래 iOS 와 안드로이드에는 이 재질이 없고,
// 없는 것을 블러로 흉내 내지 않는다.
//
// 폴백에서 지켜야 하는 것은 둘이다. 재질을 흉내 내는 판이 없을 것, 그 자리를 불투명 캡슐이 채울
// 것. 색 관계는 `bar-colors.test.ts` 가 테마 전부에 대고 따로 건다.
describe('재질이 없는 쪽은 흉내 내지 않는다', () => {
  it('유리가 없으면 불투명 캡슐이다. 블러 판을 얹지 않는다', async () => {
    isLiquidGlassAvailableMock.mockReturnValue(false)
    setThemeAppearance('엔젤릭버스터', (jobThemes as Record<ThemeName, ThemeDefinition>)['엔젤릭버스터'])

    await render(<NavigationHarness />)
    const bar = Object.assign({}, ...[screen.getByTestId('bar-plate').props.style].flat(2)) as Record<string, unknown>

    expect(screen.queryByTestId('bar-glass')).toBeNull()
    expect(screen.queryByTestId('bar-blur')).toBeNull()
    // 유리가 없으면 바탕은 **바 판이** 칠한다. 쉬는 알약은 테마 `pill` 색 판이다.
    expect(bar.backgroundColor).toBe('#FEF8FB')
    const pill = Object.assign({}, ...[screen.getByTestId('bar-pill-plate').props.style].flat(2)) as Record<string, unknown>
    expect(pill.backgroundColor).toBe(resolveBarColors((jobThemes as Record<ThemeName, ThemeDefinition>)['엔젤릭버스터']).pill)
  })

  it('유리가 있으면 바탕을 재질에 맡긴다', async () => {
    await render(<NavigationHarness />)

    expect(screen.getByTestId('bar-glass')).toBeTruthy()
    expect(screen.queryByTestId('bar-plate')).toBeNull()
  })
})
// 활성 탭을 두 번 두드리면 그 화면이 맨 위로 간다.
//
// 창 판정 자체는 `double-tap.test.ts` 가 순수 함수로 고정한다. 여기서 물을 것은 **그 판정이
// 실제 과녁에 닿는가** 다. 바가 부르는 이름이 지금 페이지와 같은가, 짝을 이룬 뒤 기록을
// 지우는가.
describe('활성 탭 더블 터치가 최상단으로 되돌린다', () => {
  it('그룹 행. 두 번 두드리면 그 화면이 맨 위로 간다', async () => {
    await render(<NavigationHarness />)
    // 화면 셸이 이미 등록해 둔 자리를 덮는다. 나중 등록이 이기므로 이것이 과녁이 된다.
    const 최상단으로 = jest.fn()
    registerScrollToTop('Today', 최상단으로)

    await press('bar-group-today')
    await press('bar-group-today')

    expect(최상단으로).toHaveBeenCalledTimes(1)
  })

  it('하위 행. 지금 보는 하위의 이름으로 부른다', async () => {
    await render(<NavigationHarness />)
    await press('bar-group-schedule')
    const appointments = jest.fn()
    const today = jest.fn()
    registerScrollToTop('Appointments', appointments)
    registerScrollToTop('Today', today)

    await press('bar-sub-Appointments')
    await press('bar-sub-Appointments')

    expect(appointments).toHaveBeenCalledTimes(1)
    expect(today).not.toHaveBeenCalled()
  })

  it('한 번만 누르면 아무 일도 안 난다', async () => {
    await render(<NavigationHarness />)
    const 최상단으로 = jest.fn()
    registerScrollToTop('Today', 최상단으로)

    await press('bar-group-today')

    expect(최상단으로).not.toHaveBeenCalled()
  })

  // 짝을 이룬 뒤 기록을 안 지우면 2·3 번째가 또 한 쌍이 되어 두 번 돈다.
  it('세 번 두드려도 한 번만 돈다. 셋째는 다시 첫 누름이다', async () => {
    await render(<NavigationHarness />)
    const 최상단으로 = jest.fn()
    registerScrollToTop('Today', 최상단으로)

    await press('bar-group-today')
    await press('bar-group-today')
    await press('bar-group-today')

    expect(최상단으로).toHaveBeenCalledTimes(1)
  })

  // 이동이 일어난 누름은 짝의 앞이 될 수 없다. 안 그러면 유틸리티에서 today 로 온 직후
  // today 를 한 번 누르는 것이 더블 터치가 된다.
  it('다른 탭에서 건너온 직후의 한 번 누름은 짝이 아니다', async () => {
    await render(<NavigationHarness />)
    const 최상단으로 = jest.fn()
    registerScrollToTop('Utility', 최상단으로)

    await press('bar-group-utility')
    await press('bar-group-utility')

    expect(최상단으로).not.toHaveBeenCalled()
  })
})

// 손끝이 말하는 것은 **화면이 바뀌었다** 하나다. 안 바뀌는 누름에 주면 신호가 거짓이 된다.
describe('탭 이동에만 햅틱이 난다', () => {
  const tap = jest.fn(async () => undefined)

  beforeEach(() => {
    tap.mockClear()
    setHapticsPort({ tap, select: async () => {} })
  })

  it('비활성 탭을 누르면 한 번 난다', async () => {
    await render(<NavigationHarness />)

    await press('bar-group-schedule')

    expect(tap).toHaveBeenCalledTimes(1)
  })

  it('하위 사이의 옆걸음도 이동이다', async () => {
    await render(<NavigationHarness />)
    await press('bar-group-ledger')
    tap.mockClear()

    await press('bar-sub-Cashbook')

    expect(tap).toHaveBeenCalledTimes(1)
  })

  it('활성 탭 재누름과 최상단 이동에는 안 난다', async () => {
    await render(<NavigationHarness />)
    registerScrollToTop('Today', jest.fn())

    await press('bar-group-today')
    await press('bar-group-today')

    expect(tap).not.toHaveBeenCalled()
  })

  // 가르는 기준은 탭인가 가 아니라 **화면이 바뀌는가** 다. ← 도 한 단 올라가는 이동이다.
  it('← 도 이동이라 난다', async () => {
    await render(<NavigationHarness />)
    await press('bar-group-schedule')
    tap.mockClear()

    await press('bar-back')

    expect(screen.getByTestId('screen-Today')).toBeTruthy()
    expect(tap).toHaveBeenCalledTimes(1)
  })
})

// 표의 순서가 아니라 사용자 순서로 그려지는가. 층 이동은 안쪽 페이지를 지정하므로 탭 선언 순서와 어긋나도 되고,
// 맨 왼쪽 칸은 today 로 고정이라 시작 화면과 어긋날 수 없다.
describe('사용자가 정한 순서로 그린다', () => {
  const MOVED: BarOrder = {
    groups: ['today', 'utility', 'ledger', 'schedule', 'settings'],
    subs: { schedule: ['Boss', 'Appointments', 'Content'], ledger: ['Stats', 'Profit', 'Cashbook', 'Inventory'] },
  }

  /** 트리에서 그려진 순서대로의 칸. RN 이 왼쪽부터 놓으므로 트리 순서가 곧 화면 순서다. */
  function drawnTestIds(prefix: string): string[] {
    const ids: string[] = []
    const walk = (node: unknown): void => {
      if (node === null || typeof node !== 'object') return
      if (Array.isArray(node)) {
        node.forEach(walk)
        return
      }
      const { props, children } = node as { props?: { testID?: string }; children?: unknown }
      const id = props?.testID
      if (id?.startsWith(prefix) === true && !ids.includes(id)) ids.push(id)
      walk(children)
    }
    walk(screen.toJSON())
    return ids
  }

  it('순서를 바꿔도 today 에서 시작하고, 칸이 그 순서로 선다', async () => {
    useBarOrderStore.setState({ order: MOVED })
    await render(<NavigationHarness />)

    expect(screen.getByTestId('bar-group-today').props.accessibilityState).toEqual({ selected: true })
    expect(drawnTestIds('bar-group-')).toEqual([
      'bar-group-today',
      'bar-group-utility',
      'bar-group-ledger',
      'bar-group-schedule',
      'bar-group-settings',
    ])
  })

  // 알약은 활성 칸에 선다(`BottomBar` 의 행 전환). 여기서는 활성 칸이 표의 순서가 아니라 사용자 순서의 자리인지 본다.
  it('활성 표시가 옮긴 칸을 따라간다', async () => {
    useBarOrderStore.setState({ order: MOVED })
    setLastSub({ ledger: 'Cashbook' })
    await render(<NavigationHarness />)

    await press('bar-group-ledger')

    // 가계부는 사용자 순서의 셋째(2)다. 표의 순서였다면 첫째 다음(1)이다.
    expect(screen.getByTestId('bar-sub-Cashbook').props.accessibilityState).toEqual({ selected: true })
    expect(drawnTestIds('bar-sub-').indexOf('bar-sub-Cashbook')).toBe(2)
  })

  it('맨 왼쪽 하위로 들어가고, 하위 행이 그 순서로 선다', async () => {
    useBarOrderStore.setState({ order: MOVED })
    await render(<NavigationHarness />)

    await press('bar-group-ledger')

    expect(screen.getByTestId('bar-sub-Stats').props.accessibilityState).toEqual({ selected: true })
    expect(drawnTestIds('bar-sub-')).toEqual(['bar-sub-Stats', 'bar-sub-Profit', 'bar-sub-Cashbook', 'bar-sub-Inventory'])
  })
})

// 아이폰 듀오 외부 화면. 콘텐츠가 비운 오른쪽 안전영역에 바가 세로로 선다. 치수 값은 `bottom-bar-metrics.test.ts` 가
// 지키므로 여기서 물을 것은 바가 그 함수를 실제로 보는가다.
describe('오른쪽 레일 화면에서는 바가 세로 막대로 선다', () => {
  const 듀오_외부 = {
    frame: { x: 0, y: 0, width: 466, height: 678 },
    insets: { top: 0, left: 0, right: 84, bottom: 34 },
  }
  /** 움직이는 상자는 리애니메이티드가 마지막으로 그린 값을 읽는다. 렌더 트리의 `style` 은 마운트 때 값에 머문다. */
  const styleOf = (testID: string): Record<string, unknown> => {
    const element = screen.getByTestId(testID)
    return 'jestAnimatedStyle' in element.props
      ? (getAnimatedStyle(element as never) as unknown as Record<string, unknown>)
      : (Object.assign({}, ...[element.props.style].flat(2)) as Record<string, unknown>)
  }

  beforeEach(() => {
    jest.spyOn(Dimensions, 'get').mockReturnValue({ width: 466, height: 678, scale: 3, fontScale: 1 })
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  it('오른쪽 안전영역 가운데에 서고 아래 끝이 아래쪽 안전영역에 닿는다', async () => {
    await render(<NavigationHarness safeAreaMetrics={듀오_외부} />)
    const layout = resolveScreenLayout({ platform: 'ios', windowWidthPx: 466, windowHeightPx: 678, insetRightPx: 84 })
    const rail = resolveRailBarMetrics({ layout, bottomSafeAreaPx: 34, itemCount: 5 })

    expect(styleOf('bottom-bar').left).toBe(rail.leftPx)
    expect(styleOf('bottom-bar').width).toBe(rail.widthPx)
    expect(styleOf('bar-content').top).toBe(rail.topPx)
    expect(styleOf('bar-content').height).toBe(rail.heightPx)
  })

  // 가로 바의 왼쪽에서 오른쪽 순서가 막대의 위에서 아래 순서다. 하위 행은 ← 원이 막대 위에 따로 선다.
  it('하위 행에서 ← 원이 막대 위에 서고, 막대는 그 아래로 줄며 알약이 세로로 움직인다', async () => {
    await render(<NavigationHarness safeAreaMetrics={듀오_외부} />)
    await press('bar-group-schedule')
    await act(async () => {
      await jest.advanceTimersByTimeAsync(1000)
    })

    const layout = resolveScreenLayout({ platform: 'ios', windowWidthPx: 466, windowHeightPx: 678, insetRightPx: 84 })
    const rail = resolveRailBarMetrics({ layout, bottomSafeAreaPx: 34, itemCount: 5 })

    expect(Number(styleOf('bar-back').top)).toBeCloseTo(rail.topPx)
    expect(Number(styleOf('bar-content').top)).toBeCloseTo(rail.topPx + BACK_CIRCLE + BACK_GAP)
    expect(styleOf('bar-pill').top).toEqual(expect.any(Number))
    expect(styleOf('bar-pill').left).toEqual(expect.any(Number))
    expect(Number(styleOf('bar-pill').height)).toBeGreaterThan(Number(styleOf('bar-pill').width))
  })
})
