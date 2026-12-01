import { fetch as expoFetch } from 'expo/fetch'

import type { StreamingFetchPort } from '@maple-routine/core/native/ports'

/**
 * `StreamingFetchPort` 의 RN 구현. `expo/fetch` 인 것은 RN 의 `fetch` 가 응답 몸체를 스트림으로 안 주기 때문이다.
 * gzip 은 네이티브가 풀어 주고 줄 단위로 증분 전달된다(두 플랫폼 실측 2026-10-14).
 */
export const rnStreamingFetchPort: StreamingFetchPort = {
  fetch: (url, init) => expoFetch(url, init),
}
