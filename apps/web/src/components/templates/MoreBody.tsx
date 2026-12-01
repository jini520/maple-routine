import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import type { Notice, NoticeKind } from '@maple-routine/core/types/notice'
import { Settings } from 'lucide-react'
import Link from 'next/link'

import type { NoticeFeed } from '../../features/notices/notice-feed'
import { SectionTitle } from '../atoms/SectionTitle'
import { SettingsRow } from '../molecules/SettingsRow'
import { LandingBanners } from '../organisms/LandingBanners'
import { LandingNotices } from '../organisms/LandingNotices'
import { PageTitleRow } from '../organisms/PageTitleRow'

/**
 * 더보기 페이지의 본문. 제목 줄 오른쪽 톱니가 설정 페이지로 가고, 그 아래에 비로그인 홈과 같은 소식 세 칸 · 이벤트와 캐시샵 배너,
 * `가이드 및 문의` 카드를 56 간격으로 쌓는다. 값을 바꾸는 행은 두지 않는다. 그것은 설정 페이지의 몫이다.
 *
 * @example
 * <MoreBody faq={faq} feed={feed} onOpenDetail={openDetail} onOpenList={openList} onOpenReleaseNotes={openReleaseNotes} onOpenContact={…} />
 */
export function MoreBody({
  faq,
  feed,
  onOpenDetail,
  onOpenList,
  onOpenReleaseNotes,
  onOpenContact,
}: {
  readonly faq: FaqSheetContent | null
  readonly feed: NoticeFeed
  readonly onOpenDetail: (notice: Notice) => void
  readonly onOpenList: (kind: NoticeKind) => void
  readonly onOpenReleaseNotes: () => void
  readonly onOpenContact: () => void
}) {
  return (
    <div className="flex flex-col gap-4">
      <PageTitleRow title="더보기" faq={faq}>
        <Link href="/settings/app" aria-label="설정" className="flex size-8 shrink-0 items-center justify-center rounded-full text-text hover:bg-hover">
          <Settings size={24} strokeWidth={2} aria-hidden="true" />
        </Link>
      </PageTitleRow>
      <div className="flex flex-col gap-14">
        <LandingNotices feed={feed} onOpenDetail={onOpenDetail} onOpenList={onOpenList} />
        <LandingBanners feed={feed} onOpenDetail={onOpenDetail} onOpenList={onOpenList} />
        <section className="flex flex-col gap-2">
          <SectionTitle>가이드 및 문의</SectionTitle>
          <div className="flex gap-1 rounded-[14px] bg-panel p-1.5">
            <SettingsRow label="개발 노트" kind="chevron" onClick={onOpenReleaseNotes} />
            <SettingsRow label="문의 · 버그 제보" kind="link" onClick={onOpenContact} />
          </div>
        </section>
      </div>
    </div>
  )
}
