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
 * `가이드 및 문의` 카드를 56 간격(중간 48 · 좁음 40)으로 쌓는다. 값을 바꾸는 행은 두지 않는다. 그것은 설정 페이지의 몫이다. 소식과
 * 배너는 비로그인 홈과 같은 부품이라 구간마다 놓는 법도 같다. 좁은 폭의 `가이드 및 문의` 는 행을 위아래로 놓는다.
 *
 * 설정은 로그인해야 여는 주소다. `onSignInForSettings` 를 주면(로그인 전) 톱니가 링크 대신 로그인 창을 여는 단추가 된다. 링크로
 * 두면 비로그인 홈으로 쫓겨난 뒤에야 로그인 창이 뜬다.
 *
 * @example
 * <MoreBody faq={faq} feed={feed} onOpenDetail={openDetail} onOpenList={openList} onOpenReleaseNotes={openReleaseNotes} onOpenContact={…} />
 */
export function MoreBody({
  faq,
  feed,
  onOpenDetail,
  onOpenList,
  onReplayTutorials,
  onOpenReleaseNotes,
  onOpenContact,
  onSignInForSettings,
}: {
  readonly faq: FaqSheetContent | null
  readonly feed: NoticeFeed
  readonly onOpenDetail: (notice: Notice) => void
  readonly onOpenList: (kind: NoticeKind) => void
  /** 튜토리얼을 페이지마다 다시 띄운다. 로그인 전에는 튜토리얼이 서는 페이지에 못 들어가서 주지 않고 행도 서지 않는다 */
  readonly onReplayTutorials?: () => void
  readonly onOpenReleaseNotes: () => void
  readonly onOpenContact: () => void
  /** 로그인 전에 톱니를 누르면 여는 로그인 창 */
  readonly onSignInForSettings?: () => void
}) {
  const gearClass = 'flex size-8 shrink-0 items-center justify-center rounded-full text-text hover:bg-hover'
  const gearIcon = <Settings size={24} strokeWidth={2} aria-hidden="true" />
  return (
    <div className="flex flex-col gap-4 phone:px-4">
      <PageTitleRow title="더보기" faq={faq}>
        {onSignInForSettings === undefined ? (
          <Link href="/settings/app" aria-label="설정" className={gearClass}>
            {gearIcon}
          </Link>
        ) : (
          <button type="button" aria-label="설정" onClick={onSignInForSettings} className={gearClass}>
            {gearIcon}
          </button>
        )}
      </PageTitleRow>
      <div className="flex flex-col gap-14 mid:gap-12 phone:gap-10">
        <LandingNotices feed={feed} onOpenDetail={onOpenDetail} onOpenList={onOpenList} />
        <LandingBanners feed={feed} onOpenDetail={onOpenDetail} onOpenList={onOpenList} />
        <section className="flex flex-col gap-2">
          <SectionTitle size="md">가이드 및 문의</SectionTitle>
          <div className="flex gap-1 rounded-[14px] bg-panel p-1.5 phone:flex-col">
            {onReplayTutorials === undefined ? null : <SettingsRow label="튜토리얼 다시 보기" kind="action" onClick={onReplayTutorials} />}
            <SettingsRow label="개발 노트" kind="chevron" onClick={onOpenReleaseNotes} />
            <SettingsRow label="문의 · 버그 제보" kind="link" onClick={onOpenContact} />
          </div>
        </section>
      </div>
    </div>
  )
}
