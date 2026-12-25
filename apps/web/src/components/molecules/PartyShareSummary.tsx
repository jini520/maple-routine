import { formatShareRatio, type PartyShares } from '@maple-routine/core/lib/boss/party-shares'
import { Pencil } from 'lucide-react'

import { tutorialAnchor } from '../../lib/tutorial-anchor'

/**
 * 파티 분배를 적고 고치는 자리로 보내는 버튼. 앱의 `PartyShareSummary` 와 같다. 고치는 표시가 두 벌이다.
 *
 * - `pencil`(보스 관리): 연필과 배지 하나를 한 버튼으로 묶는다. 연필은 배지를 고칠 수 있다는 표시라 배지까지 누를 수 있어야 한다.
 * - `text`(보스 수입 줄): 작은 배지 옆의 `변경` 글자 버튼이다. 그 줄은 금액과 한 줄을 나눠 써서 배지가 작다. 고칠 수 없는 줄은 흐리게
 *   서고 `변경` 이 없다. 주간 결정석 판매 한도를 넘겨 0 메소로 센 처치는 옆에 `제외` 배지가 하나 더 선다.
 *
 * 배지는 `솔로` · `파티 3인` · `67%` · `제외` 넷 중 하나다. 비율은 결정석에만 있어 무엇의 비율인지 물을 일이 없다. 혼자면 인원을 세지 않는다.
 * `파티 1인` 은 파티가 아니다.
 *
 * @example <PartyShareSummary label="스우" partySize={2} crystal={shares} onPress={open} />
 * @example <PartyShareSummary editMark="text" label="아델 스우 하드" partySize={1} crystal={shares} disabled={!editable} onPress={open} />
 */
export function PartyShareSummary({
  label,
  partySize,
  crystal,
  onPress,
  editMark = 'pencil',
  disabled = false,
  overCrystalLimit = false,
  guided = false,
}: {
  /** 읽어 줄 보스 이름 */
  readonly label: string
  readonly partySize: number
  readonly crystal: PartyShares
  readonly onPress: () => void
  readonly editMark?: 'pencil' | 'text'
  /** 고칠 수 없는 줄. `text` 에서만 쓴다 */
  readonly disabled?: boolean
  /** 주간 결정석 판매 한도를 넘겨 0 메소로 센 처치. `text` 에서만 쓴다 */
  readonly overCrystalLimit?: boolean
  /** 튜토리얼이 가리키는 줄인가 */
  readonly guided?: boolean
}) {
  const excluded = crystal.excluded === true
  const text = excluded ? '제외' : (formatShareRatio(crystal) ?? (partySize <= 1 ? '솔로' : `파티 ${partySize}인`))
  if (editMark === 'text') {
    const badge = 'rounded-full px-1.5 py-0.5 text-chip-xs font-bold whitespace-nowrap tabular-nums'
    const muted = `${badge} bg-hover text-text-muted`
    return (
      <span {...tutorialAnchor(guided ? 'boss-profit-change' : null)} data-party-summary="" className={`flex shrink-0 items-center gap-1.5 ${disabled ? 'opacity-40' : ''}`}>
        <span className={excluded ? muted : `${badge} bg-accent-soft text-accent-ink`}>{text}</span>
        {overCrystalLimit && !excluded ? <span className={muted}>제외</span> : null}
        {disabled ? null : (
          <button
            type="button"
            aria-label={`${label} 파티 인원과 비율 변경`}
            onClick={onPress}
            className="text-xs font-bold text-text-muted hover:text-text"
          >
            변경
          </button>
        )}
      </span>
    )
  }
  return (
    <button
      {...tutorialAnchor(guided ? 'boss-manage-party' : null)}
      type="button"
      aria-label={`${label} 파티 인원과 비율 변경`}
      onClick={(event) => {
        event.stopPropagation()
        onPress()
      }}
      className="relative flex shrink-0 items-center gap-1 rounded-full py-1"
    >
      <Pencil aria-hidden="true" size={12} strokeWidth={2} className="text-media-ink-muted" />
      <span
        className={`rounded-full px-1.5 py-0.5 text-11 font-bold whitespace-nowrap tabular-nums ${
          excluded ? 'bg-media-surface-2 text-media-ink-muted' : 'bg-accent-soft text-accent-ink'
        }`}
      >
        {text}
      </span>
    </button>
  )
}
