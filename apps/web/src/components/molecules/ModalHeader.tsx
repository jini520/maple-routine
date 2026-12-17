import type { LucideIcon } from 'lucide-react'

import { IconBadge, type IconBadgeTone } from '../atoms/IconBadge'

/**
 * 창의 머리 줄. 왼쪽 40 원 배지 옆에 16 제목과 설명을 세로로 둔다. 앱의 `ModalHeader` 와 같은 모양이다.
 *
 * @example
 * <ModalHeader icon={Wrench} tone="accent" title="서버 점검 중입니다" description="…" titleId={titleId} />
 */
export function ModalHeader({
  icon,
  tone,
  title,
  description,
  titleId,
}: {
  readonly icon: LucideIcon
  readonly tone: IconBadgeTone
  readonly title: string
  readonly description?: string
  /** 창이 이름으로 읽는 제목의 id */
  readonly titleId?: string
}) {
  return (
    <div className="flex items-center gap-3">
      <IconBadge icon={icon} tone={tone} size={40} />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <h2 id={titleId} className="text-base font-bold text-text">
          {title}
        </h2>
        {description === undefined ? null : <p className="text-xs break-keep text-text-muted">{description}</p>}
      </div>
    </div>
  )
}
