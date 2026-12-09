import { DATA_UTIL_LOGIN_URL, GUIDE_URL, NEXON_OPEN_API_URL } from '@maple-routine/core/constants/links'

import { TextLink } from '../../../src/components/molecules/TextLink'
import type { Cards } from '../../card'

export const cards = {
  TextLink: {
    height: 60,
    render: () => (
      <div className="flex items-center gap-6">
        <TextLink href={NEXON_OPEN_API_URL} size="xs">
          openapi.nexon.com에서 확인
        </TextLink>
        <TextLink href={GUIDE_URL} size="xs">
          API 키 발급 방법 보기
        </TextLink>
        <TextLink href={DATA_UTIL_LOGIN_URL} size="xs">
          게임 데이터 활용 로그인이란?
        </TextLink>
      </div>
    ),
  },
} satisfies Cards
