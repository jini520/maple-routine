/**
 * 값을 받는 칸의 상자 전체를 누르는 자리로 만드는 누르개 둘.
 *
 * `hitSlop` 은 누름 영역을 부모 상자 밖으로 넓히지 못해서, 상자 자체가 누르개여야 칸 이름과 여백이 눌린다.
 * 칸을 그리는 부품(`FieldRow` 같은 것)과 값 누르개를 그리는 부품(`AmountInput` 같은 것)이 따로라서, 상자는 안쪽
 * `CellButton` 이 맡긴 누름을 부른다. 안쪽에 따로 선 체크 상자 · 스테퍼는 가장 안쪽 누르개가 먼저 받으므로 제 일만 한다.
 */
import { createContext, useContext, useEffect, useRef, type Ref } from 'react'
import { Pressable, type PressableProps, type View } from 'react-native'

type CellPress = () => void

/** 둘레 `PressableCell` 이 안쪽 `CellButton` 의 누름을 받아 두는 자리 */
const CellPressContext = createContext<{ current: CellPress | null } | null>(null)

export type PressableCellProps = Omit<PressableProps, 'onPress' | 'accessible'> & {
  /** 주면 이것을 부른다. 안 주면 안쪽 `CellButton` 이 맡긴 누름을 부르고, 맡긴 것이 없으면 아무 일도 없다 */
  onPress?: () => void
  ref?: Ref<View>
  className?: string
}

/**
 * 칸 상자. 스크린 리더에는 안 읽힌다. 같은 칸이 버튼 둘로 읽히지 않게 안쪽 값 누르개만 읽힌다.
 *
 * @example
 * <PressableCell className={FIELD_CELL_CLASS}>
 *   <Text>금액</Text>
 *   <AmountInput … />
 * </PressableCell>
 * // 실제 입력 칸은 누름을 직접 준다
 * <PressableCell onPress={() => input.current?.focus()}>…</PressableCell>
 */
export function PressableCell({ onPress, children, ref, ...rest }: PressableCellProps): React.JSX.Element {
  const registered = useRef<CellPress | null>(null)
  return (
    <CellPressContext.Provider value={registered}>
      <Pressable ref={ref} {...rest} accessible={false} onPress={() => (onPress ?? registered.current)?.()}>
        {children}
      </Pressable>
    </CellPressContext.Provider>
  )
}

export type CellButtonProps = Omit<PressableProps, 'onPress'> & {
  onPress?: () => void
  ref?: Ref<View>
  className?: string
}

/**
 * 칸 안의 값 누르개. `Pressable` 과 같고, 제 누름을 둘레 `PressableCell` 에 맡긴다. 막히면 맡긴 것을 거둔다.
 *
 * @example
 * <CellButton role="button" aria-label={props.label} disabled={props.disabled} onPress={open} className="h-5 flex-1">
 *   <Text>{shown}</Text>
 * </CellButton>
 */
export function CellButton({ onPress, ...rest }: CellButtonProps): React.JSX.Element {
  const cellRef = useContext(CellPressContext)
  const blocked = rest.disabled === true || onPress === undefined
  // 의존 목록을 안 주는 것은 그릴 때마다 새로 오는 `onPress` 를 맡기기 위해서다. 처음 것을 쥐면 옛 값으로 카드를 연다.
  useEffect(() => {
    if (cellRef === null) return
    cellRef.current = blocked ? null : (onPress ?? null)
    return () => {
      cellRef.current = null
    }
  })
  return <Pressable {...rest} onPress={onPress === undefined ? undefined : () => onPress()} />
}
