// 화면 머리의 원 버튼(뒤로 · 설정).
//
// 여기서 보는 것은 하단바와 갈리지 않는 조건이다. 원은 한 화면에 하단바와 함께 떠서, 판이나 유리 값이 하단바와 다르면 같은
// 앱 안에 두 판이 생긴다. 그래서 기대값을 손으로 적지 않고 하단바의 색 표(`resolveBarColors`)에서 읽는다.
//
// 유리는 `Pressable` 밖이어야 한다. 안에 두면 iOS 가 그 `GlassView` 를 그리지 않는데, jest 에서는 그 결함이 안 보여서
// 트리의 자리로 묻는다.
import { fireEvent, screen, within } from '@testing-library/react-native'
import { isLiquidGlassAvailable } from 'expo-glass-effect'

import { flattenStyle, renderAtom, 기본테마 } from '../../../__tests__/render-atom'
import { resolveBarColors } from '../../../organisms/BottomBar/bar-colors'
import { __resetNativePortsForTest, setHapticsPort } from '../../../../native/ports'
import { boxShadowOf } from '../../../../lib/shadow'
import { FLOATING_PLATE_SHADOW } from '../../../../lib/theme/floating-plate'
import { HeaderButton } from '../HeaderButton'
import { HEADER_BUTTON_SIZE } from '../header-button-size'

// jest 에서 이 함수는 참을 내준다(유리 경로). 판 쪽을 물을 때만 거짓으로 돌려세운다.
jest.mock('expo-glass-effect', () => ({
  ...jest.requireActual('expo-glass-effect'),
  isLiquidGlassAvailable: jest.fn(() => true),
}))

const 유리있음 = isLiquidGlassAvailable as jest.MockedFunction<typeof isLiquidGlassAvailable>
const 바색 = resolveBarColors(기본테마)
const tap = jest.fn(async () => undefined)

beforeEach(() => {
  유리있음.mockReturnValue(true)
  tap.mockClear()
  setHapticsPort({ tap, select: async () => {} })
})

afterEach(__resetNativePortsForTest)

describe('HeaderButton', () => {
  it('누르면 두드리고 `onPress` 를 부른다. 이름은 `label` 이다', async () => {
    const onPress = jest.fn()
    await renderAtom(<HeaderButton symbol="settings" label="설정" onPress={onPress} />)

    fireEvent.press(screen.getByRole('button', { name: '설정' }))

    expect(tap).toHaveBeenCalledTimes(1)
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  // 원을 손가락보다 작게 그려도 누르는 자리는 한 변 44 를 남긴다. 원 밖으로 넓힌 몫은 `hitSlop` 이다.
  it('누름 영역은 원 전체에 원 밖까지 넓혀 한 변 44 다', async () => {
    await renderAtom(<HeaderButton symbol="back" label="뒤로" onPress={() => {}} />)

    const box = flattenStyle(screen.getByTestId('header-button').props.style)
    expect([box.width, box.height]).toEqual([HEADER_BUTTON_SIZE, HEADER_BUTTON_SIZE])
    const button = screen.getByRole('button')
    expect(flattenStyle(button.props.style)).toMatchObject({ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 })
    expect(HEADER_BUTTON_SIZE + 2 * (button.props.hitSlop ?? 0)).toBe(44)
  })

  // 기호의 크기와 자리는 원 크기에서 나온다. 원만 줄고 기호가 그대로면 기호가 원 밖으로 삐져나온다.
  it.each(['back', 'settings'] as const)('기호 `%s` 는 원 안에 든다', async (symbol) => {
    await renderAtom(<HeaderButton symbol={symbol} label="이름" onPress={() => {}} />)

    const { left, top, width, height } = flattenStyle(screen.getByTestId(`header-symbol-${symbol}`).props.style) as Record<
      'left' | 'top' | 'width' | 'height',
      number
    >
    expect(Math.min(left, top)).toBeGreaterThan(0)
    expect(left + width).toBeLessThan(HEADER_BUTTON_SIZE)
    expect(top + height).toBeLessThan(HEADER_BUTTON_SIZE)
  })

  it('유리가 없으면 하단바와 같은 판에 하단바와 같은 그림자를 깐다', async () => {
    유리있음.mockReturnValue(false)
    await renderAtom(<HeaderButton symbol="back" label="뒤로" onPress={() => {}} />)

    expect(screen.queryByTestId('header-button-glass')).toBeNull()
    const plate = flattenStyle(screen.getByTestId('header-button-plate').props.style)
    expect(plate.backgroundColor).toBe(바색.bar)
    expect(plate.boxShadow).toBe(boxShadowOf(기본테마.shadowColor, FLOATING_PLATE_SHADOW))
    expect(plate.borderRadius).toBe(HEADER_BUTTON_SIZE / 2)
  })

  it('유리가 있으면 하단바 판과 같은 유리를 누름 영역 밖에 둔다', async () => {
    await renderAtom(<HeaderButton symbol="back" label="뒤로" onPress={() => {}} />)

    const glass = screen.getByTestId('header-button-glass')
    expect(glass.props).toMatchObject({ glassEffectStyle: 'regular', colorScheme: 기본테마.mode, tintColor: 바색.glassTint })
    expect(screen.queryByTestId('header-button-plate')).toBeNull()
    expect(within(screen.getByRole('button')).queryByTestId('header-button-glass')).toBeNull()
  })

  it('뒤로 기호는 테마 글자색이다', async () => {
    await renderAtom(<HeaderButton symbol="back" label="뒤로" onPress={() => {}} />)

    expect(flattenStyle(screen.getByTestId('header-symbol-back').props.style).tintColor).toBe(기본테마.text)
  })

  // 설정은 앱의 톱니(`GearIcon`)를 그대로 쓴다. today 바로가기의 설정 칸과 같은 그림이어야 한 앱 안에 톱니가 둘이 되지 않는다.
  it('설정 기호는 앱의 톱니를 테마 글자색으로 그린다', async () => {
    await renderAtom(<HeaderButton symbol="settings" label="설정" onPress={() => {}} />)

    expect(within(screen.getByTestId('header-symbol-settings')).getByTestId('gear-icon', { includeHiddenElements: true }).props.color).toBe(기본테마.text)
  })
})
