import type { LucideIcon } from 'lucide-react'

import { IconBadge, type IconBadgeTone } from '../atoms/IconBadge'

/**
 * 창의 머리 줄. 왼쪽 40 원 배지 옆에 제목과 설명을 세로로 둔다. 앱의 `ModalHeader` 와 같은 모양이다.
 *
 * 제목은 설명이 딸린 잠금 창이 16, 설명 없이 혼자 서는 물음 창이 18 이다.
 *
 * @example
 * <ModalHeader icon={Wrench} tone="accent" title="서버 점검 중입니다" description="…" titleId={titleId} />
 */
export function ModalHeader({
  icon,
  tone,
  title,
  description,
  titleSize = 'base',
  titleId,
}: {
  readonly icon: LucideIcon
  readonly tone: IconBadgeTone
  readonly title: string
  readonly description?: string
  readonly titleSize?: 'base' | 'lg'
  /** 창이 이름으로 읽는 제목의 id */
  readonly titleId?: string
}) {
  return (
    <div className="flex items-center gap-3">
      <IconBadge icon={icon} tone={tone} size={40} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <h2 id={titleId} className={`font-bold text-text ${titleSize === 'lg' ? 'text-lg' : 'text-base'}`}>
          {title}
        </h2>
        {description === undefined ? null : <p className="text-xs break-keep text-text-muted">{description}</p>}
      </div>
    </div>
  )
}
