// `TestPage` 로 그려 둔 페이지를 떠나는 도우미.
import { act } from '@testing-library/react-native'

let leave: (() => void) | null = null

/** `TestPage` 가 떠나는 방법을 알린다 */
export function holdLeave(next: (() => void) | null): void {
  leave = next
}

/**
 * 그려 둔 페이지를 떠난다. 화면은 마운트된 채다.
 *
 * @example await renderOverlay(<TestPage><BossScreen /></TestPage>)
 * await leavePage()
 */
export async function leavePage(): Promise<void> {
  await act(async () => {
    if (leave === null) throw new Error('떠날 페이지가 없다. `TestPage` 로 감싸 그린다')
    leave()
  })
}
