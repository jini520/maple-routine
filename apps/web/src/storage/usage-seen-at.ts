import type { SiteSeenStore } from '@maple-routine/core/features/usage-log/useUsageLog'

/** 이 사이트의 탭이 마지막으로 보인 시각(ms)을 두는 `localStorage` 키 */
const SEEN_AT_KEY = 'web-usage-seen-at'

/** `localStorage` 와 같은 모양의 저장소. 테스트는 같은 모양의 가짜를 넣는다 */
export type SeenAtStorage = Pick<Storage, 'getItem' | 'setItem'>

/**
 * 이 사이트의 탭이 마지막으로 보인 시각을 두는 저장소. 사용 로그가 방문을 가를 때 읽는다. 탭끼리 함께 보도록 `localStorage` 에 둔다.
 *
 * 사생활 보호 창처럼 저장소가 던지는 브라우저에서는 읽으면 `null` 이고 쓰기는 버린다. 시각을 모르면 처음 연 것으로 센다.
 *
 * @param storage 기본은 `window.localStorage`. 부를 때마다 찾는다. 정적 HTML 을 굽는 동안에는 `window` 가 없다
 */
export function siteSeenStore(storage: () => SeenAtStorage = () => window.localStorage): SiteSeenStore {
  return {
    read() {
      try {
        const ms = Number(storage().getItem(SEEN_AT_KEY) ?? Number.NaN)
        return Number.isFinite(ms) ? new Date(ms) : null
      } catch {
        return null
      }
    },
    write(at) {
      try {
        storage().setItem(SEEN_AT_KEY, String(at.getTime()))
      } catch {
        // 남기지 못하면 다음에 연 페이지가 방문으로 센다.
      }
    },
  }
}
