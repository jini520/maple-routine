import type { ReactNode } from 'react'

import { IconButton } from '../atoms/IconButton'

/**
 * 제목 옆에 날짜 알약이 서는 창의 머리. 오른쪽 끝은 닫기 X 다.
 *
 * 좁은 폭에서 제목과 날짜가 한 줄에 들지 않으면 날짜가 제목 아랫줄로 내려간다. 제목을 자르면 `사냥 전리…` 처럼 무엇을 적는 창인지 알 수 없다.
 *
 * @example <DatedModalHead titleId={titleId} title="강화 비용 보정" date={<DateSelect readOnly dateKey={dateKey} label="강화한 날" />} onClose={onClose} />
 */
export function DatedModalHead({
  titleId,
  title,
  back = null,
  date,
  onClose,
  className = 'px-[22px] pt-[22px] pb-[19px]',
}: {
  /** 창이 이름으로 읽는 제목의 id */
  readonly titleId: string
  readonly title: string
  /** 제목 앞의 `‹`(`ModalBackButton`) */
  readonly back?: ReactNode
  /** 제목 옆의 날짜 알약. 날짜가 없는 창은 제목만 선다 */
  readonly date?: ReactNode
  readonly onClose: () => void
  /** 머리의 여백. 판이 여백을 가진 창은 비운다 */
  readonly className?: string
}) {
  return (
    <div className={`flex shrink-0 items-center gap-2.5 phone:items-start ${className}`}>
      <div className="flex min-w-0 flex-1 items-center gap-2.5 phone:min-h-7 phone:flex-wrap phone:gap-y-1.5">
        <span className="flex min-w-0 items-center gap-1.5">
          {back}
          <h2 id={titleId} className="truncate text-lg font-bold text-text">
            {title}
          </h2>
        </span>
        {date}
      </div>
      <IconButton label="닫기" icon="x" onClick={onClose} />
    </div>
  )
}
