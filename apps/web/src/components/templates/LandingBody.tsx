import type { Notice, NoticeKind } from '@maple-routine/core/types/notice'

import type { NoticeFeed } from '../../features/notices/notice-feed'
import { LandingBanners } from '../organisms/LandingBanners'
import { LandingFeatures } from '../organisms/LandingFeatures'
import { LandingHero } from '../organisms/LandingHero'
import { LandingNotices } from '../organisms/LandingNotices'
import { LandingTools } from '../organisms/LandingTools'

export interface LandingBodyProps {
  readonly feed: NoticeFeed
  readonly onOpenDetail: (notice: Notice) => void
  readonly onOpenList: (kind: NoticeKind) => void
  /** `로그인하고 시작하기`. 상단 바의 `로그인` 과 같은 로그인 창을 연다 */
  readonly onSignInPress: () => void
}

/**
 * 비로그인 홈의 본문. 머리 · 기능 · 공지 · 이벤트와 캐시샵 · 유틸리티를 56 간격으로 쌓는다. 상자 없이 바탕 위에 그린다.
 *
 * @example
 * <LandingBody feed={feed} onOpenDetail={openDetail} onOpenList={openList} onSignInPress={openSignIn} />
 */
export function LandingBody({ feed, onOpenDetail, onOpenList, onSignInPress }: LandingBodyProps) {
  return (
    <div className="flex flex-col gap-14">
      <LandingHero onSignInPress={onSignInPress} />
      <LandingFeatures />
      <LandingNotices feed={feed} onOpenDetail={onOpenDetail} onOpenList={onOpenList} />
      <LandingBanners feed={feed} onOpenDetail={onOpenDetail} onOpenList={onOpenList} />
      <LandingTools />
    </div>
  )
}
