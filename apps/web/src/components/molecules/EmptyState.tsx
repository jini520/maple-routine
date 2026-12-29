import type { LucideIcon } from 'lucide-react'
import Link from 'next/link'

import { IconBadge } from '../atoms/IconBadge'

/**
 * 비어 있는 목록의 자리. 앱의 `EmptyState` 와 같은 `panel` 판 가운데에 아이콘 원 48 · 굵은 제목 · 설명을 세운다. 판이 내용보다 높으면
 * 내용을 세로 가운데에 둔다.
 *
 * `action` 은 갈 곳이 사이트 안에 있을 때만 다는 알약 링크다(앱 `EmptyState` 의 `action`). 목록이 빈 페이지에는 달지 않는다. 만드는
 * 버튼이 같은 페이지 제목 줄에 있다.
 *
 * 판의 모서리는 이웃 카드를 따른다. 카드가 24 인 페이지는 24, 목록 줄이 14 인 페이지(거래 내역)는 14 다. 이웃과 모서리가 다르면 한 목록의
 * 자리로 읽히지 않는다. 창 안에서는 판이 창 바탕과 같은 색이라 `field` 판에 세운다.
 *
 * @example <EmptyState icon={CalendarClock} title="이번 주 파티 스케줄이 없어요" description="파티 보스 스케줄을 적어 두면 시작 전에 알려 드려요" />
 * @example <EmptyState icon={SearchX} title="페이지를 찾을 수 없습니다" action={{ label: '홈으로', href: '/' }} />
 */
export function EmptyState({
  icon,
  title,
  description,
  radius = 24,
  surface = 'panel',
  action,
}: {
  readonly icon: LucideIcon
  readonly title: string
  readonly description?: string
  readonly radius?: 14 | 24
  /** 판의 색. 페이지는 `panel`, 창 안은 `field` */
  readonly surface?: 'panel' | 'field'
  /** 사이트 안의 갈 곳. 링크라서 스크립트가 돌기 전에도 눌린다 */
  readonly action?: { readonly label: string; readonly href: string }
}) {
  return (
    <div
      className={`flex flex-col items-center justify-center gap-3 px-4 py-8 ${surface === 'field' ? 'bg-field' : 'bg-panel'} ${radius === 14 ? 'rounded-[14px]' : 'rounded-[24px]'}`}
    >
      <IconBadge icon={icon} tone="accent" size={48} />
      <div className="flex flex-col items-center gap-1 text-center">
        <p className="text-sm font-bold text-text">{title}</p>
        {description === undefined ? null : <p className="max-w-60 text-xs text-text-muted">{description}</p>}
      </div>
      {action === undefined ? null : (
        <Link href={action.href} className="rounded-full bg-accent px-4 py-2 text-xs font-semibold text-on-accent">
          {action.label}
        </Link>
      )}
    </div>
  )
}
