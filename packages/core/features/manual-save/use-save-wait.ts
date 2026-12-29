/**
 * 시트 · 창이 저장의 서버 답을 기다리는 꼴. 앱 시트와 웹 창이 함께 쓴다.
 *
 * 저장이 던지면 연 채로 두고 기다림만 푼다. 무엇이 잘못됐는지는 저장 함수가 띄운 토스트가 말한다. 받은 저장과, 다른 기기 때문에
 * 거절된 저장은 닫는다. 거절은 같은 입력을 다시 눌러도 같은 답이라 열어 두어도 저장할 수 없다.
 */
import { useRef, useState } from 'react'

import { useToastStore } from '../toast/store'
import { isSaveRejected } from './run'

/**
 * 저장 하나를 돌리고 끝나면 `onDone`(닫기)을 부르는 훅. 기다리는 동안 다시 부르면 무시한다. 두 번 눌리면 같은 기록이 둘 남는다.
 *
 * `waiting` 은 누른 조작이다. 스피너를 누른 것에 그리고, `null` 이 아니면 같은 시트 · 창의 다른 저장 조작을 잠근다.
 *
 * @param onDone 받았거나 거절됐을 때 부를 것. 시트 · 창의 닫기
 * @example
 * const { waiting, run } = useSaveWait<'save' | 'remove'>(props.onClose)
 * <SheetActionButton label="저장" busy={waiting === 'save'} disabled={waiting !== null} onPress={() => void run(() => props.onSave(draft))} />
 */
export function useSaveWait<K extends string = 'save'>(
  onDone: () => void,
): {
  waiting: K | null
  run: (save: () => void | Promise<void>, kind?: K) => Promise<void>
} {
  const [waiting, setWaiting] = useState<K | null>(null)
  // 같은 렌더에서 두 번 눌리면 상태는 아직 `null` 이다.
  const busy = useRef(false)

  async function run(save: () => void | Promise<void>, kind: K = 'save' as K): Promise<void> {
    if (busy.current) return
    busy.current = true
    setWaiting(kind)
    try {
      await save()
    } catch (error) {
      if (!isSaveRejected(error)) {
        busy.current = false
        setWaiting(null)
        return
      }
    }
    busy.current = false
    setWaiting(null)
    onDone()
  }

  return { waiting, run }
}

/**
 * 저장을 돌리고 시트 · 창을 닫아도 되는지 돌려주는 함수. 여닫는 값을 호출부가 쥔 화면이 쓴다. 서버가 받지 않으면 그 조작의 문구를
 * 띄우고 `false` 를 준다. 받았거나 다른 기기 때문에 거절됐으면 `true` 다.
 *
 * @example if (await saveSettled(() => setRowParty(row, next), '파티원 수를 저장하지 못했습니다')) setPartyRow(null)
 */
export async function saveSettled(save: () => Promise<unknown>, failedCopy: string): Promise<boolean> {
  try {
    await save()
  } catch (error) {
    if (isSaveRejected(error)) return true
    useToastStore.getState().showError(failedCopy)
    return false
  }
  return true
}

/**
 * 서버가 받지 않으면 그 조작의 문구를 띄우고 다시 던지는 감싸개. 던져야 `useSaveWait` 이 시트 · 창을 연 채로 둔다. 다른 기기 때문에
 * 거절된 저장은 저장 실행기가 이미 알려서 문구를 겹쳐 띄우지 않는다.
 *
 * @example onSave={(drops) => failWithToast(() => setBossDrops(row, drops), '드롭 기록을 저장하지 못했습니다')}
 */
export async function failWithToast(save: () => Promise<unknown>, failedCopy: string): Promise<void> {
  try {
    await save()
  } catch (error) {
    if (!isSaveRejected(error)) useToastStore.getState().showError(failedCopy)
    throw error
  }
}
