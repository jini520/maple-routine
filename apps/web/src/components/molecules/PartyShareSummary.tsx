import { formatShareRatio, type PartyShares } from '@maple-routine/core/lib/boss/party-shares'
import { Pencil } from 'lucide-react'

/** 서는 곳마다의 색과 배지 글자 크기 */
const SURFACES = {
  media: { ink: 'text-media-ink-muted', excluded: 'bg-media-surface-2 text-media-ink-muted', badge: 'text-11' },
  card: { ink: 'text-text-muted hover:text-text', excluded: 'bg-hover text-text-muted', badge: 'text-chip-xs' },
} as const

/**
 * 파티 분배를 적고 파티 인원 창을 여는 버튼. 앱의 `PartyShareSummary` 와 같다. 연필은 배지를 고칠 수 있다는 표시라 배지까지 한 버튼이다.
 *
 * 배지는 `솔로` · `파티 3인` · `67%` · `제외` 넷 중 하나다. 비율은 결정석에만 있어 무엇의 비율인지 물을 일이 없다. 혼자면 인원을 세지 않는다.
 * `파티 1인` 은 파티가 아니다.
 *
 * @example <PartyShareSummary label="스우" partySize={2} crystal={shares} onPress={open} />
 * @example <PartyShareSummary surface="card" label="아델 스우 하드" partySize={1} crystal={shares} disabled={!editable} onPress={open} />
 */
export function PartyShareSummary({
  label,
  partySize,
  crystal,
  onPress,
  surface = 'media',
  disabled = false,
  overCrystalLimit = false,
}: {
  /** 읽어 줄 보스 이름 */
  readonly label: string
  readonly partySize: number
  readonly crystal: PartyShares
  readonly onPress: () => void
  /**
   * 서는 곳. `media` 는 보스 관리의 그림 카드라 줄의 오른쪽 끝에 붙고, `card` 는 보스 수입 줄이라 왼쪽 끝에 붙는다. 배지가 그 가장자리에 서고
   * 연필은 안쪽에 선다
   */
  readonly surface?: keyof typeof SURFACES
  /** 고칠 수 없는 줄. 배지만 흐리게 서고 연필이 없다 */
  readonly disabled?: boolean
  /** 주간 결정석 판매 한도를 넘겨 0 메소로 센 처치. `제외` 배지가 하나 더 선다 */
  readonly overCrystalLimit?: boolean
}) {
  const style = SURFACES[surface]
  const excluded = crystal.excluded === true
  const badge = `rounded-full px-1.5 py-0.5 font-semibold whitespace-nowrap tabular-nums ${style.badge}`
  const badges = (
    <>
      <span className={`${badge} ${excluded ? style.excluded : 'bg-accent-soft text-accent-ink'}`}>
        {excluded ? '제외' : (formatShareRatio(crystal) ?? (partySize <= 1 ? '솔로' : `파티 ${partySize}인`))}
      </span>
      {overCrystalLimit && !excluded ? <span className={`${badge} ${style.excluded}`}>제외</span> : null}
    </>
  )
  if (disabled) {
    return (
      <span data-party-summary="" className="flex shrink-0 items-center gap-1 opacity-40">
        {badges}
      </span>
    )
  }

  const pencil = <Pencil aria-hidden="true" size={12} strokeWidth={2} />
  return (
    <button
      type="button"
      data-party-summary=""
      aria-label={`${label} 파티 인원과 비율 변경`}
      onClick={(event) => {
        event.stopPropagation()
        onPress()
      }}
      // 누르는 높이만 위아래로 4 씩 넓히고 줄의 높이는 배지에 맞춘다
      className={`relative -my-1 flex shrink-0 items-center gap-1 rounded-full py-1 ${style.ink}`}
    >
      {surface === 'media' ? pencil : null}
      {badges}
      {surface === 'card' ? pencil : null}
    </button>
  )
}
