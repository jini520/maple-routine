import type { Metadata } from 'next'

import { NexonReturnPage } from './nexon-return'

export const metadata: Metadata = {
  title: '넥슨 로그인',
  // 넥슨에서 돌아오는 길목이라 검색에 내보낼 내용이 없다.
  robots: { index: false, follow: false },
}

/** 넥슨 로그인에서 돌아오는 주소. 서버의 `WEB_RETURN_URL` 이 가리킨다 */
export default function Page() {
  return <NexonReturnPage />
}
