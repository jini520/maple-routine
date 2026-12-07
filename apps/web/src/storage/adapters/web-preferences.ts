import type { PreferencesPort } from '@maple-routine/core/storage/ports'

/** core 의 설정 키 앞에 붙이는 말. 웹이 따로 쓰는 키(`web-theme` 등)와 core 의 키가 섞이지 않게 가른다 */
const PREFIX = 'pref:'

/** `localStorage` 와 같은 모양의 저장소. 테스트는 같은 모양의 가짜를 넣는다 */
export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>

/**
 * `PreferencesPort` 의 웹 구현. 브라우저의 `localStorage` 에 둔다.
 *
 * `keys()` 는 core 의 키만 돌려준다. 데이터 삭제(`storage/cache-data.ts`)가 이 목록에서 접두사로 지울 키를 찾는데, 웹이 따로 쓰는
 * 키가 섞이면 core 가 모르는 키를 세게 된다.
 *
 * @param storage 기본은 `window.localStorage`. 부를 때마다 찾는다. 정적 HTML 을 굽는 동안에는 `window` 가 없다
 */
export function webPreferencesPort(storage: () => KeyValueStorage = () => window.localStorage): PreferencesPort {
  return {
    async get(key) {
      return storage().getItem(PREFIX + key)
    },
    async set(key, value) {
      storage().setItem(PREFIX + key, value)
    },
    async remove(key) {
      storage().removeItem(PREFIX + key)
    },
    async keys() {
      const store = storage()
      const keys: string[] = []
      for (let index = 0; index < store.length; index += 1) {
        const key = store.key(index)
        if (key?.startsWith(PREFIX)) keys.push(key.slice(PREFIX.length))
      }
      return keys
    },
  }
}
