// 화면 머리의 원 버튼(뒤로 · 설정).
//
// 여기서 보는 것은 하단바와 갈리지 않는 조건이다. 원은 한 화면에 하단바와 함께 떠서, 판이나 유리 값이 하단바와 다르면 같은
// 앱 안에 두 판이 생긴다. 그래서 기대값을 손으로 적지 않고 하단바의 색 표(`resolveBarColors`)에서 읽는다.
//
// 유리는 버튼을 품어야 한다. 유리가 손가락을 받아야 시스템이 유리를 부풀리고, 거꾸로 버튼 안에 두면 iOS 가 그
// `GlassView` 를 그리지 않는다. jest 에서는 둘 다 안 보여서 트리의 자리로 묻는다.
import { act, fireEvent, screen, within } from '@testing-library/react-native'
import { isLiquidGlassAvailable } from 'expo-glass-effect'
import { getAnimatedStyle } from 'react-native-reanimated'

import { flattenStyle, renderAtom, 기본테마 } from '../../../__tests__/render-atom'
import { resolveBarColors } from '../../../organisms/BottomBar/bar-colors'
import { __resetNativePortsForTest, setHapticsPort } from '@maple-routine/core/native/ports'
import { boxShadowOf } from '@maple-routine/core/lib/shadow'
import { FLOATING_CIRCLE_PRESS_GROW, FLOATING_PLATE_SHADOW } from '../../../../lib/theme/floating-plate'
import { HeaderButton } from '../HeaderButton'
import { HEADER_BUTTON_SIZE, HEADER_BUTTON_TOUCH } from '../header-button-size'

// jest 에서 이 함수는 참을 내준다(유리 경로). 판 쪽을 물을 때만 거짓으로 돌려세운다.
jest.mock('expo-glass-effect', () => ({
  ...jest.requireActual('expo-glass-effect'),
  isLiquidGlassAvailable: jest.fn(() => true),
}))

const 유리있음 = isLiquidGlassAvailable as jest.MockedFunction<typeof isLiquidGlassAvailable>
const 가득 = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }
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

    await fireEvent.press(screen.getByRole('button', { name: '설정' }))

    expect(tap).toHaveBeenCalledTimes(1)
    expect(onPress).toHaveBeenCalledTimes(1)
  })

  // 원을 손가락보다 작게 그려도 누르는 자리는 한 변 44 를 남긴다. `hitSlop` 은 부모 상자 밖으로 못 나가서, 상자를 44 로
  // 키우고 바깥 여백을 빼 배치만 원 크기로 둔다.
  it('누르는 자리는 한 변 44 이고, 배치는 원 크기 그대로다', async () => {
    await renderAtom(<HeaderButton symbol="back" label="뒤로" onPress={() => {}} />)

    const box = flattenStyle(screen.getByTestId('header-button').props.style) as Record<'width' | 'height' | 'margin', number>
    expect([box.width, box.height]).toEqual([HEADER_BUTTON_TOUCH, HEADER_BUTTON_TOUCH])
    expect(box.width + 2 * box.margin).toBe(HEADER_BUTTON_SIZE)
    expect(flattenStyle(screen.getByTestId('header-button-ring').props.style)).toMatchObject(가득)
  })

  it('원 둘레를 눌러도 원을 누른 것과 같다. 스크린 리더에는 버튼 하나만 보인다', async () => {
    const onPress = jest.fn()
    await renderAtom(<HeaderButton symbol="back" label="뒤로" onPress={onPress} />)

    await fireEvent.press(screen.getByTestId('header-button-ring'))

    expect(tap).toHaveBeenCalledTimes(1)
    expect(onPress).toHaveBeenCalledTimes(1)
    expect(screen.getAllByRole('button')).toHaveLength(1)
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

  it('유리가 없으면 하단바와 같은 판에 하단바와 같은 그림자를 깐다. 누르는 자리는 상자 전체다', async () => {
    유리있음.mockReturnValue(false)
    await renderAtom(<HeaderButton symbol="back" label="뒤로" onPress={() => {}} />)

    expect(screen.queryByTestId('header-button-glass')).toBeNull()
    expect(flattenStyle(screen.getByRole('button').props.style)).toMatchObject(가득)
    const plate = flattenStyle(screen.getByTestId('header-button-plate').props.style)
    expect(plate.backgroundColor).toBe(바색.bar)
    expect(plate.boxShadow).toBe(boxShadowOf(기본테마.shadowColor, FLOATING_PLATE_SHADOW))
    expect(plate.borderRadius).toBe(HEADER_BUTTON_SIZE / 2)
  })

  // 누르는 동안의 반응은 시스템 유리가 낸다. 유리가 버튼을 품어야 손가락이 유리에 닿는다.
  it('유리가 있으면 하단바 판과 같은 유리에 시스템 누름 반응을 켜고, 버튼을 그 안에 둔다', async () => {
    await renderAtom(<HeaderButton symbol="back" label="뒤로" onPress={() => {}} />)

    const glass = screen.getByTestId('header-button-glass')
    expect(glass.props).toMatchObject({ glassEffectStyle: 'regular', isInteractive: true, colorScheme: 기본테마.mode, tintColor: 바색.glassTint })
    expect(screen.queryByTestId('header-button-plate')).toBeNull()
    expect(within(glass).getByRole('button', { name: '뒤로' })).toBeTruthy()
    expect(within(screen.getByRole('button')).queryByTestId('header-button-glass')).toBeNull()
  })

  describe('유리가 없을 때 누르는 동안', () => {
    beforeEach(() => {
      jest.useFakeTimers()
      유리있음.mockReturnValue(false)
    })

    afterEach(() => {
      jest.runOnlyPendingTimers()
      jest.useRealTimers()
    })

    /** 스프링을 끝까지 돌린 뒤 원의 배율 */
    async function 원배율(): Promise<number> {
      await act(async () => {
        jest.advanceTimersByTime(1000)
      })
      const style = getAnimatedStyle(screen.getByTestId('header-button-circle') as never) as {
        transform?: [{ scale: number | { toValue?: number } }]
      }
      const scale = style.transform?.[0].scale
      return typeof scale === 'number' ? scale : (scale?.toValue ?? Number.NaN)
    }

    // 유리의 시스템 반응을 대신한다. 하단바의 ← 원(54)만큼 커지면 36 원에서는 너무 커서 절반이다(사용자 선택).
    it('원이 하단바 ← 원의 절반만큼 커지고, 떼면 돌아온다', async () => {
      await renderAtom(<HeaderButton symbol="back" label="뒤로" onPress={() => {}} />)

      await fireEvent(screen.getByRole('button'), 'pressIn')
      expect(await 원배율()).toBeCloseTo(1 + FLOATING_CIRCLE_PRESS_GROW / 2)

      await fireEvent(screen.getByRole('button'), 'pressOut')
      expect(await 원배율()).toBeCloseTo(1)
    })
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
