/**
 * 탭 화면 자리에 세우는 시험용 화면. 마운트될 때마다 그 페이지의 마운트 수를 하나 올리고 화면에 적는다.
 *
 * 페이지를 떠나면 새로 그리는지는 화면 안 상태를 하나씩 보는 대신 마운트 수로 묻는다. 새로 마운트되면 화면 안 상태가
 * 모두 처음으로 돌아가기 때문이다. `jest.mock` 팩토리가 이 파일을 `require` 로 부른다.
 */
import { useState } from 'react'
import { Text } from 'react-native'

const mounts = new Map<string, number>()

export function mountsOf(page: string): number {
  return mounts.get(page) ?? 0
}

export function resetPageProbes(): void {
  mounts.clear()
}

export function pageProbe(page: string): () => React.JSX.Element {
  return function PageProbe() {
    const [mount] = useState(() => {
      const next = mountsOf(page) + 1
      mounts.set(page, next)
      return next
    })
    return <Text testID={`probe-${page}`}>{`${page} ${mount}`}</Text>
  }
}
