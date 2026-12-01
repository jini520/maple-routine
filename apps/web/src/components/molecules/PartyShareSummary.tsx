import { formatShareRatio, type PartyShares } from '@maple-routine/core/lib/boss/party-shares'
import { Pencil } from 'lucide-react'

/**
 * 파티 분배를 적고 고치는 자리로 보내는 버튼. 앱의 `PartyShareSummary`(연필)와 같다. 연필과 배지 하나를 한 버튼으로 묶는다. 연필은 배지를
 * 고칠 수 있다는 표시라 배지까지 누를 수 있어야 한다.
 *
 * 배지는 `솔로` · `파티 3인` · `67%` · `제외` 넷 중 하나다. 비율은 결정석에만 있어 무엇의 비율인지 물을 일이 없다. 혼자면 인원을 세지 않는다.
 * `파티 1인` 은 파티가 아니다.
 *
 * @example <PartyShareSummary label="스우" partySize={2} crystal={shares} onPress={open} />
 */
export function PartyShareSummary({
  label,
  partySize,
  crystal,
  onPress,
}: {
  /** 읽어 줄 보스 이름 */
  readonly label: string
  readonly partySize: number
  readonly crystal: PartyShares
  readonly onPress: () => void
}) {
  const excluded = crystal.excluded === true
  const text = excluded ? '제외' : (formatShareRatio(crystal) ?? (partySize <= 1 ? '솔로' : `파티 ${partySize}인`))
  return (
    <button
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
