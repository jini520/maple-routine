import type { Metadata } from 'next'

import { pageMetadata } from '../../../navigation/seo'
import { NexonReturnPage } from './nexon-return'

export const metadata: Metadata = pageMetadata('/auth/nexon', '넥슨 로그인')

/** 넥슨 로그인에서 돌아오는 주소. 서버의 `WEB_RETURN_URL` 이 가리킨다 */
export default function Page() {
  return <NexonReturnPage />
}
