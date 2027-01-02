'use client'

import type { LucideIcon } from 'lucide-react'
import { useId, type ReactNode } from 'react'

import { Button } from '../atoms/Button'
import { IconBadge, type IconBadgeTone } from '../atoms/IconBadge'
import { IconButton } from '../atoms/IconButton'
import { ModalSecondaryLine, type ModalAction, type ModalSecondary } from '../molecules/ModalActions'
import { ModalFrame } from './ModalFrame'

/**
 * 묻거나 알리는 400 창. 앱의 `NoticeModal` 과 같은 모양이다. 위에서부터 아이콘 배지 · 제목 · 설명 · 내용 · 주 버튼 · 아래 글자 한
 * 줄이다.
 *
 * 창이 화면보다 길어지면 내용만 스크롤하고 주 버튼은 아래에 남는다.
 *
 * 가운데로 맞춘 설명은 낱말 단위로 줄을 바꾼다(`break-keep`). 글자 단위로 바꾸면 `로그인` 이 `로` 와 `그인` 으로 갈려 읽기 어렵다.
 *
 * `onClose` 를 주면 오른쪽 위에 닫기 X 가 서고 창 밖 누르기와 Esc 로도 닫힌다. 주지 않는 창은 골라야 지나가는 창이다. 닫으면 뒤에 있는
 * 화면이 제 기능을 못 하거나, 하던 일이 끝나지 않은 채 남는다.
 *
 * @example
 * <NoticeModal icon={KeyRound} tone="accent" title="이 키로는 연결할 수 없습니다" action={{ label: '다시 입력하기', onClick: back }} onClose={back} />
 */
export function NoticeModal({
  icon,
  tone,
  title,
  description,
  content,
  action,
  secondary,
  onClose,
}: {
  /** 아이콘 배지. 저장 확인처럼 묻기만 하는 창은 두지 않는다 */
  readonly icon?: LucideIcon
  readonly tone?: IconBadgeTone
  readonly title: string
  readonly description?: string
  readonly content?: ReactNode
  readonly action: ModalAction
  readonly secondary?: ModalSecondary
  readonly onClose?: () => void
}) {
  const titleId = useId()
  return (
    <ModalFrame
      width={400}
      labelledBy={titleId}
      onClose={onClose}
      className="items-center gap-1.5 rounded-[24px] px-[19px] pt-[22px] pb-[13px] shadow-[0_8px_12px_rgba(0,0,0,0.18)]"
    >
      {icon === undefined ? null : <IconBadge icon={icon} tone={tone ?? 'accent'} size={48} />}
      <h2 id={titleId} className="text-center text-lg font-bold text-text">
        {title}
      </h2>
      {description === undefined ? null : <p className="text-center text-sm break-keep text-text-muted">{description}</p>}
      {content === undefined ? null : (
        <div className="-mx-[19px] flex min-h-0 flex-col gap-1.5 self-stretch overflow-y-auto px-[19px]">{content}</div>
      )}
      <div className="h-3 shrink-0" />
      <Button
        variant="primary"
        onClick={action.onClick}
        busy={action.busy}
        disabled={action.disabled}
        className="h-[43px] w-full"
      >
        {action.label}
      </Button>
      {secondary === undefined ? null : <ModalSecondaryLine secondary={secondary} />}
      {onClose === undefined ? null : <IconButton label="닫기" icon="x" onClick={onClose} className="absolute top-3.5 right-3.5" />}
    </ModalFrame>
  )
}
