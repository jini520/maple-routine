import type { LucideIcon } from 'lucide-react'

import { IconBadge } from '../atoms/IconBadge'

/**
 * 비어 있는 목록의 자리. 앱의 `EmptyState` 와 같은 `panel` 판 가운데에 아이콘 원 48 · 굵은 제목 · 설명을 세운다. 할 일 버튼은 두지
 * 않는다. 만드는 버튼이 같은 페이지 제목 줄에 있다.
 *
 * 판의 모서리는 이웃 카드를 따른다. 카드가 24 인 페이지는 24, 목록 줄이 14 인 페이지(거래 내역)는 14 다. 이웃과 모서리가 다르면 한 목록의
 * 자리로 읽히지 않는다. 창 안에서는 판이 창 바탕과 같은 색이라 `field` 판에 세운다.
 *
 * @example <EmptyState icon={CalendarClock} title="이번 주 파티 스케줄이 없어요" description="파티 보스 스케줄을 적어 두면 시작 전에 알려 드려요" />
 */
export function EmptyState({
  icon,
  title,
  description,
  radius = 24,
  surface = 'panel',
}: {
  readonly icon: LucideIcon
  readonly title: string
  readonly description?: string
  readonly radius?: 14 | 24
  /** 판의 색. 페이지는 `panel`, 창 안은 `field` */
  readonly surface?: 'panel' | 'field'
}) {
  return (
    <div
      className={`flex flex-col items-center gap-3 px-4 py-8 ${surface === 'field' ? 'bg-field' : 'bg-panel'} ${radius === 14 ? 'rounded-[14px]' : 'rounded-[24px]'}`}
    >
      <IconBadge icon={icon} tone="accent" size={48} />
      <div className="flex flex-col items-center gap-1 text-center">
        <p className="text-sm font-bold text-text">{title}</p>
        {description === undefined ? null : <p className="max-w-60 text-xs text-text-muted">{description}</p>}
      </div>
    </div>
  )
}
