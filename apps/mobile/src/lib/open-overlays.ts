/**
 * 열려 있는 시트와 가운데 창의 장부. 토스트 스택이 읽어 어느 자리에 그릴지 정한다.
 *
 * 시트는 하단 바 위의 토스트보다 뒤에 그려지고, 가운데 창은 RN 의 `Modal` 이라 다른 창이다. 둘 다 열려 있는 동안 제자리의
 * 토스트를 가린다.
 */
import { useEffect, useState, useSyncExternalStore } from 'react'

export type OverlayKind = 'sheet' | 'modal'

export interface OpenOverlays {
  /** 시트가 하나라도 열려 있는가 */
  readonly sheet: boolean
  /** 가장 나중에 연 가운데 창의 표. 없으면 `null` */
  readonly topModal: object | null
}

/** 연 차례 그대로 */
const opened: { readonly token: object; readonly kind: OverlayKind }[] = []
let snapshot: OpenOverlays = { sheet: false, topModal: null }
const listeners = new Set<() => void>()

function publish(): void {
  const modals = opened.filter((one) => one.kind === 'modal')
  snapshot = { sheet: opened.some((one) => one.kind === 'sheet'), topModal: modals[modals.length - 1]?.token ?? null }
  for (const listener of listeners) listener()
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/**
 * 시트나 가운데 창 하나를 장부에 올리는 훅. 그리는 동안만 올라 있다.
 *
 * @param shown 지금 그리는가. 그리지 않는 창은 올리지 않는다
 * @returns 이 창의 표. 가운데 창이 자기가 맨 위인지 볼 때 쓴다
 * @example const token = useOpenOverlay('modal', gate.visible)
 */
export function useOpenOverlay(kind: OverlayKind, shown = true): object {
  const [token] = useState<object>(() => ({}))

  useEffect(() => {
    if (!shown) return undefined
    opened.push({ token, kind })
    publish()
    return () => {
      const index = opened.findIndex((one) => one.token === token)
      if (index !== -1) opened.splice(index, 1)
      publish()
    }
  }, [kind, shown, token])

  return token
}

/** 지금 열려 있는 시트와 가운데 창 */
export function useOpenOverlays(): OpenOverlays {
  return useSyncExternalStore(subscribe, () => snapshot)
}
