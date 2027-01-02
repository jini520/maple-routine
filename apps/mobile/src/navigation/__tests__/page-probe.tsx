/**
 * 탭 화면 자리에 세우는 시험용 화면. 떠나면 처음 값으로 돌아가야 하는 상태 하나를 들고, 마운트될 때마다 마운트 수를 하나 올린다.
 *
 * 화면의 글자는 아무것도 안 바꿨으면 `처음`, `changeProbe` 로 바꾼 뒤에는 `바꿈` 이다. `jest.mock` 팩토리가 이 파일을 `require` 로 부른다.
 */
import { useEffect, useLayoutEffect, useState } from 'react'
import { Text } from 'react-native'

import { usePageState } from '@maple-routine/core/features/page-visit/page-state'
import { useScreenLayout } from '../../lib/screen-layout'

const mounts = new Map<string, number>()
const changes = new Map<string, () => void>()
const values = new Map<string, string[]>()
const renders = new Map<string, number>()
const widths = new Map<string, number>()
const widthsAtShow = new Map<string, ReadonlyMap<string, number>>()

export function mountsOf(page: string): number {
  return mounts.get(page) ?? 0
}

/** 그 페이지를 그린 횟수 */
export function rendersOf(page: string): number {
  return renders.get(page) ?? 0
}

/** 그 페이지가 지금까지 그린 값. 같은 값이 이어지면 하나다 */
export function valuesOf(page: string): readonly string[] {
  return values.get(page) ?? []
}

/** 그 페이지가 지금 폭으로 화면에 나간 순간, 페이지마다 화면에 나가 있던 창 폭 */
export function widthsWhenShown(page: string): ReadonlyMap<string, number> {
  return widthsAtShow.get(page) ?? new Map()
}

/** 그 페이지의 상태를 바꾼다. `act` 안에서 부른다 */
export function changeProbe(page: string): void {
  changes.get(page)?.()
}

export function resetPageProbes(): void {
  mounts.clear()
  changes.clear()
  values.clear()
  renders.clear()
  widths.clear()
  widthsAtShow.clear()
}

export function pageProbe(page: string): () => React.JSX.Element {
  return function PageProbe() {
    useState(() => mounts.set(page, mountsOf(page) + 1))
    const [value, setValue] = usePageState('처음')
    useEffect(() => {
      const seen = valuesOf(page)
      if (seen[seen.length - 1] !== value) values.set(page, [...seen, value])
    }, [value])
    useEffect(() => {
      changes.set(page, () => setValue('바꿈'))
    }, [setValue])
    const width = useScreenLayout().windowWidthPx
    // 한 번에 나가는 화면들은 레이아웃 효과가 모두 끝난 뒤에야 효과가 돈다.
    useLayoutEffect(() => {
      widths.set(page, width)
    }, [width])
    useEffect(() => {
      widthsAtShow.set(page, new Map(widths))
    }, [width])
    useEffect(() => {
      renders.set(page, rendersOf(page) + 1)
    })
    return <Text testID={`probe-${page}`}>{value}</Text>
  }
}
