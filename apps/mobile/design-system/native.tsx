/**
 * RN 의 `View` · `Pressable` 자리에 쓰는 DOM 상자와, RN 스타일을 CSS 로 바꾸는 함수. 브라우저 판이 앱 코드를 옮길 때 이 둘을 쓴다.
 *
 * 상자는 RN 의 기본 배치(세로 flex · 줄지 않음 · `relative`)를 `native.css` 의 `rn-view` 에서 받는다. 앱의 `className` 은 RN 기본 배치 위에서
 * 쓴 것이라, 기본 배치가 다르면 같은 클래스가 다른 자리에 놓인다. props 는 RN 의 타입을 받아서 앱 코드의 props 를 그대로 넘길 수 있다.
 */
import type { CSSProperties, ReactNode } from 'react'
import type { PressableProps as RNPressableProps, StyleProp, ViewProps as RNViewProps, ViewStyle } from 'react-native'

/** 상자가 받는 스타일. 앱에서 옮긴 RN 스타일과, RN 에 없는 CSS(`backgroundImage` 등)를 함께 받는다 */
type BoxStyle = StyleProp<ViewStyle> | CSSProperties

/** RN `View` 의 props 에서 스타일만 CSS 도 받게 넓힌 것 */
export type ViewProps = Omit<RNViewProps, 'style'> & { readonly style?: BoxStyle; readonly 'data-tutorial'?: string }

/** RN `Pressable` 의 props 에서 스타일만 CSS 도 받게 넓힌 것 */
export type PressableProps = Omit<RNPressableProps, 'style'> & { readonly style?: RNPressableProps['style'] | CSSProperties }

type StyleRecord = Record<string, unknown>

/** 숫자에 단위를 붙여야 하는 `transform` 함수. 회전 · 기울기는 RN 도 글로 받는다 */
const LENGTH_TRANSFORMS = new Set(['translateX', 'translateY', 'perspective'])

function flatten(style: unknown): StyleRecord {
  if (Array.isArray(style)) return Object.assign({}, ...style.map(flatten))
  return typeof style === 'object' && style !== null ? { ...(style as StyleRecord) } : {}
}

function transformText(value: unknown): unknown {
  if (!Array.isArray(value)) return value
  return value
    .flatMap((step) => Object.entries(step as StyleRecord))
    .map(([name, amount]) => `${name}(${typeof amount === 'number' && LENGTH_TRANSFORMS.has(name) ? `${amount}px` : String(amount)})`)
    .join(' ')
}

/**
 * RN 스타일(배열 · 가로세로 여백 · `transform` 배열 · 글자 그림자 · 숫자 줄 높이)을 DOM 의 `style` 로 바꾼 것. RN 에만 있는 값(`includeFontPadding` 등)은 버린다.
 * CSS 값을 주면 그대로 돌려준다
 * @example <div style={cssOf([{ paddingHorizontal: 8 }, props.style])} />
 */
export function cssOf(style: unknown): CSSProperties {
  const out = flatten(style)
  for (const axis of ['padding', 'margin'] as const) {
    const horizontal = out[`${axis}Horizontal`]
    const vertical = out[`${axis}Vertical`]
    if (horizontal !== undefined) Object.assign(out, { [`${axis}Left`]: horizontal, [`${axis}Right`]: horizontal })
    if (vertical !== undefined) Object.assign(out, { [`${axis}Top`]: vertical, [`${axis}Bottom`]: vertical })
    delete out[`${axis}Horizontal`]
    delete out[`${axis}Vertical`]
  }
  if (out.transform !== undefined) out.transform = transformText(out.transform)
  if (out.textShadowColor !== undefined) {
    const offset = (out.textShadowOffset ?? { width: 0, height: 0 }) as { width: number; height: number }
    out.textShadow = `${offset.width}px ${offset.height}px ${Number(out.textShadowRadius ?? 0)}px ${String(out.textShadowColor)}`
  }
  if (Array.isArray(out.fontVariant)) out.fontVariant = out.fontVariant.join(' ')
  // RN 의 숫자 줄 높이는 px 이고 DOM 의 숫자 줄 높이는 글자 크기의 배수다
  if (typeof out.lineHeight === 'number') out.lineHeight = `${out.lineHeight}px`
  for (const name of ['textShadowColor', 'textShadowOffset', 'textShadowRadius', 'includeFontPadding', 'textAlignVertical', 'tintColor']) delete out[name]
  return out as CSSProperties
}

/** 기본 클래스 뒤에 호출부 클래스를 붙인 것 */
export function joinClass(base: string, extra: string | undefined): string {
  return extra === undefined || extra === '' ? base : `${base} ${extra}`
}

/** RN 의 `pointerEvents` 가운데 브라우저가 그대로 받는 `none` 만 CSS 로 옮긴다 */
function pointerStyle(pointerEvents: RNViewProps['pointerEvents']): CSSProperties | undefined {
  return pointerEvents === 'none' ? { pointerEvents: 'none' } : undefined
}

/**
 * RN `View` 의 DOM 상자
 * @example <View className="flex-row items-center gap-2">{children}</View>
 */
export function View({ className, style, testID, role, pointerEvents, children, ...aria }: ViewProps): React.JSX.Element {
  return (
    <div
      className={joinClass('rn-view', className)}
      style={{ ...cssOf(style), ...pointerStyle(pointerEvents) }}
      data-testid={testID}
      data-tutorial={aria['data-tutorial']}
      role={role}
      aria-hidden={aria['aria-hidden']}
      aria-label={aria['aria-label']}
    >
      {children}
    </div>
  )
}

/**
 * RN `Pressable` 의 DOM 상자. 누르는 동안의 모양은 그리지 않아서, `children` · `style` 이 함수면 누르지 않은 때의 값을 쓴다
 * @example <Pressable role="button" onPress={open} className="rounded-full px-5 py-2.5">{label}</Pressable>
 */
export function Pressable({ className, style, testID, role, onPress, disabled, children, ...aria }: PressableProps): React.JSX.Element {
  const state = { pressed: false, hovered: false }
  const content = (typeof children === 'function' ? children(state) : children) as ReactNode
  const resolved = typeof style === 'function' ? style(state) : style
  // 브라우저 판은 누른 사건의 값을 쓰지 않아서, RN 의 사건 대신 인자 없이 부른다
  const press = onPress === null || onPress === undefined || disabled === true ? undefined : () => (onPress as () => void)()
  return (
    <div
      className={joinClass('rn-view', className)}
      style={cssOf(resolved)}
      data-testid={testID}
      role={role}
      tabIndex={press === undefined ? undefined : 0}
      onClick={press}
      aria-disabled={disabled === true ? true : undefined}
      aria-busy={aria['aria-busy']}
      aria-checked={aria['aria-checked']}
      aria-label={aria['aria-label']}
    >
      {content}
    </div>
  )
}
