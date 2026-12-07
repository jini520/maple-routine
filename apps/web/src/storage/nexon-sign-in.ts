/** 넥슨 로그인을 시작한 탭이 돌아와서 꺼내는 짝 */
export interface NexonPendingPair {
  readonly redeemKey: string
  /** 로그인 창의 새 로그인이면 참. 계정 관리의 넥슨 연동은 거짓이다 */
  readonly fresh: boolean
  /** 끝나거나 그만두면 돌아올 주소 */
  readonly returnTo: string
}

/** `sessionStorage` 와 같은 모양의 저장소. 테스트는 같은 모양의 가짜를 넣는다 */
export type TabStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

export interface NexonPendingStore {
  save(pair: NexonPendingPair): void
  /** 꺼내면서 지운다. 없거나 읽을 수 없으면 `null` */
  take(): NexonPendingPair | null
  /** 지우지 않고 본다. 마무리하기 전에 돌아온 페이지가 무엇을 그릴지 정한다 */
  peek(): NexonPendingPair | null
}

const PAIR_KEY = 'nexon-sign-in'

/** 저장한 글을 짝으로 읽는다. 없거나 손상됐거나 열쇠가 없으면 `null` */
function pairOf(raw: string | null): NexonPendingPair | null {
  if (raw === null) return null
  try {
    const value = JSON.parse(raw) as Partial<Record<keyof NexonPendingPair, unknown>>
    if (typeof value.redeemKey !== 'string') return null
    return {
      redeemKey: value.redeemKey,
      fresh: value.fresh === true,
      returnTo: typeof value.returnTo === 'string' ? value.returnTo : '/',
    }
  } catch {
    return null
  }
}

/**
 * 넥슨 로그인의 짝을 이 탭에 두는 저장소. 브라우저의 `sessionStorage` 에 둔다.
 *
 * `sessionStorage` 는 탭마다 따로이고 그 탭이 넥슨에 갔다 와도 남아서, 넥슨을 거쳐 돌아온 그 탭만 세션을 받는다. `localStorage` 에
 * 두면 같은 사이트의 다른 탭도 그 열쇠를 읽는다.
 *
 * @param storage 기본은 `window.sessionStorage`. 부를 때마다 찾는다. 정적 HTML 을 굽는 동안에는 `window` 가 없다
 * @example nexonPendingStore().save({ redeemKey, fresh: true, returnTo: '/' })
 */
export function nexonPendingStore(storage: () => TabStorage = () => window.sessionStorage): NexonPendingStore {
  return {
    save(pair) {
      storage().setItem(PAIR_KEY, JSON.stringify(pair))
    },
    take() {
      const raw = storage().getItem(PAIR_KEY)
      storage().removeItem(PAIR_KEY)
      return pairOf(raw)
    },
    peek() {
      return pairOf(storage().getItem(PAIR_KEY))
    },
  }
}
