/**
 * 칸 상자 누르개 atom 의 브라우저 판. 상자를 누르면 안쪽 `CellButton` 이 맡긴 누름을 불러, 카드에서도 칸 이름이나 여백을 눌러 연다
 *
 * 앱처럼 상자는 스크린 리더에 안 읽히고 안쪽 값 누르개만 읽힌다. 누르는 동안의 모양은 그리지 않는다
 */
import { createContext, useContext, useEffect, useRef } from 'react'

import type { CellButtonProps, PressableCellProps } from '../../../src/components/atoms/PressableCell/PressableCell'
import { Pressable } from '../../native'

type CellPress = () => void

const CellPressContext = createContext<{ current: CellPress | null } | null>(null)

export function PressableCell({ onPress, children, ref: _ref, ...rest }: PressableCellProps): React.JSX.Element {
  const registered = useRef<CellPress | null>(null)
  return (
    <CellPressContext.Provider value={registered}>
      <Pressable {...rest} onPress={() => (onPress ?? registered.current)?.()}>
        {children}
      </Pressable>
    </CellPressContext.Provider>
  )
}

export function CellButton({ onPress, ref: _ref, ...rest }: CellButtonProps): React.JSX.Element {
  const cell = useContext(CellPressContext)
  const blocked = rest.disabled === true || onPress === undefined
  useEffect(() => {
    if (cell === null) return
    cell.current = blocked ? null : (onPress ?? null)
    return () => {
      cell.current = null
    }
  })
  return <Pressable {...rest} onPress={onPress === undefined ? undefined : () => onPress()} />
}
