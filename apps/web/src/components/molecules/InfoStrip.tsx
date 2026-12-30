import { X, type LucideIcon } from 'lucide-react'

/**
 * 본문 맨 위에 서는 안내 띠 하나. 앱의 `InfoStrip` 이다. 왼쪽에 아이콘 16, 가운데에 굵은 첫 줄과 흐린 둘째 줄, 오른쪽 끝에 X 다. 글을 누르면
 * 설명을 열고 X 는 띠를 닫는다.
 *
 * 넓음 · 중간 폭은 본문 폭의 둥근 판이고, 좁은 폭은 앱처럼 화면 양 끝까지 닿고 모서리가 없다. 좁은 폭의 틀이 양옆 여백을 두지 않아 그대로
 * 놓으면 끝까지 닿는다.
 *
 * @example <InfoStrip icon={Wrench} title={title} detail={detail} infoLabel="점검이 무엇인지 보기" onInfo={openFaq} closeLabel="점검 안내 닫기" onClose={dismiss} />
 */
export function InfoStrip({
  icon: Icon,
  title,
  detail,
  infoLabel,
  onInfo,
  closeLabel,
  onClose,
}: {
  readonly icon: LucideIcon
  readonly title: string
  readonly detail: string
  /** 글 단추의 접근성 이름 */
  readonly infoLabel: string
  /** 글을 눌렀을 때. 열 설명이 없으면 주지 않는다 */
  readonly onInfo?: () => void
  /** X 의 접근성 이름 */
  readonly closeLabel: string
  readonly onClose: () => void
}) {
  return (
    <div className="flex items-center gap-3 rounded-[14px] bg-settlement-tint px-5 py-3 phone:gap-2.5 phone:rounded-none phone:px-4 phone:py-2.5">
      <Icon size={16} strokeWidth={2} aria-hidden="true" className="shrink-0 text-settlement-mark" />
      <button type="button" aria-label={infoLabel} disabled={onInfo === undefined} onClick={onInfo} className="flex min-w-0 flex-1 flex-col text-left">
        <span className="text-xs font-semibold text-settlement-ink">{title}</span>
        <span className="text-11 text-settlement-ink-muted">{detail}</span>
      </button>
      <button type="button" aria-label={closeLabel} onClick={onClose} className="shrink-0 text-settlement-ink-muted hover:opacity-70">
        <X size={16} strokeWidth={2} aria-hidden="true" />
      </button>
    </div>
  )
}
