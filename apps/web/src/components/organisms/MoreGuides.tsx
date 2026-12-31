import { OPEN_CHAT_WEB_URL } from '@maple-routine/core/constants/links'
import { formatNoticeDate } from '@maple-routine/core/features/notice/format'
import { TUTORIAL_LIST, type TutorialPage } from '@maple-routine/core/features/tutorial/steps'
import { contactMailUrl } from '@maple-routine/core/lib/contact-mail'
import { ExternalLink, Mail } from 'lucide-react'
import type { ReactNode } from 'react'

import type { ReleaseNoteHead } from '../../features/notices/release-note-heads'
import { IconBadge } from '../atoms/IconBadge'
import { KakaoTalkIcon } from '../atoms/icons'
import { NEWS_LINE_CLASS, NewsColumn, NewsLine } from '../molecules/NewsColumn'

export interface MoreGuidesProps {
  /** 최근 버전. 새 것부터다 */
  readonly releaseNotes: readonly ReleaseNoteHead[]
  /** 메일 본문의 끝 줄 */
  readonly contactDeviceLine: string
  /** 고른 튜토리얼을 재생한다. 로그인 전에는 데모를 그릴 게임 표를 받지 않아서 주지 않고, 튜토리얼 칸도 서지 않는다 */
  readonly onPlayTutorial?: (page: TutorialPage) => void
  /** 개발 노트 창을 연다. 버전을 받으면 그 버전부터, `null` 이면 맨 위부터 보인다 */
  readonly onOpenReleaseNotes: (version: string | null) => void
}

/**
 * 더보기의 튜토리얼 · 개발 노트 · 문의 세 칸. 위의 소식 세 칸과 같은 제목과 칸 사이로 서고, 고르는 창을 거치지 않는다.
 *
 * 중간 폭은 튜토리얼이 한 줄을 다 쓰고 그 아래에 둘이 나란히 서며, 좁은 폭은 위아래로 쌓는다. 튜토리얼 칸이 없으면 남은 둘이 폭을 반씩 나눈다.
 *
 * 메일은 앱과 같은 제목 · 본문의 `mailto:` 이고 끝 줄만 받은 `contactDeviceLine` 이다. 오픈채팅은 방의 웹 주소를 새 탭으로 연다. 웹에는
 * 카카오톡 앱으로 바로 가는 주소가 없다.
 *
 * @example <MoreGuides releaseNotes={releaseNotes} contactDeviceLine={deviceLine} onPlayTutorial={play} onOpenReleaseNotes={openReleaseNotes} />
 */
export function MoreGuides({ releaseNotes, contactDeviceLine, onPlayTutorial, onOpenReleaseNotes }: MoreGuidesProps) {
  const columns = onPlayTutorial === undefined ? 'grid-cols-2' : 'grid-cols-3 mid:grid-cols-2'
  return (
    <div className={`grid gap-[38px] mid:gap-8 phone:grid-cols-1 phone:gap-8 ${columns}`}>
      {onPlayTutorial === undefined ? null : (
        <NewsColumn label="튜토리얼 다시 보기" className="mid:col-span-2">
          <div className="flex flex-wrap gap-1.5 pt-1">
            {TUTORIAL_LIST.map(({ page, label }) => (
              <button
                key={page}
                type="button"
                onClick={() => onPlayTutorial(page)}
                className="rounded-full bg-field px-3 py-2 text-xs font-semibold text-text hover:bg-hover"
              >
                {label}
              </button>
            ))}
          </div>
        </NewsColumn>
      )}
      <NewsColumn label="개발 노트" onOpenAll={() => onOpenReleaseNotes(null)}>
        {releaseNotes.map(({ version, date }) => (
          <button key={version} type="button" onClick={() => onOpenReleaseNotes(version)} className={NEWS_LINE_CLASS}>
            <NewsLine text={version} date={formatNoticeDate(date)} />
          </button>
        ))}
      </NewsColumn>
      <NewsColumn label="문의 · 버그 제보">
        <div className="flex flex-col gap-1.5 pt-1">
          <ContactLink href={contactMailUrl(contactDeviceLine)} icon={<IconBadge icon={Mail} tone="accent" size={32} />} label="메일" />
          <ContactLink href={OPEN_CHAT_WEB_URL} newTab icon={<KakaoTalkIcon size={32} />} label="카카오톡 오픈채팅" />
        </div>
      </NewsColumn>
    </div>
  )
}

function ContactLink({
  href,
  newTab = false,
  icon,
  label,
}: {
  readonly href: string
  readonly newTab?: boolean
  readonly icon: ReactNode
  readonly label: string
}) {
  return (
    <a
      href={href}
      target={newTab ? '_blank' : undefined}
      rel={newTab ? 'noopener noreferrer' : undefined}
      className="flex items-center gap-2.5 rounded-[14px] bg-field px-2.5 py-1.5 hover:bg-hover"
    >
      {icon}
      <span className="min-w-0 flex-1 truncate text-sm font-semibold text-text">{label}</span>
      <ExternalLink size={14} strokeWidth={2} aria-hidden="true" className="mr-1 shrink-0 text-text-muted" />
    </a>
  )
}
