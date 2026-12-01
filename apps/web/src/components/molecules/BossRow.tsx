import { BOSS_CARD_STATUS_LABEL, type BossCardStatus } from '@maple-routine/core/features/boss-scheduler/boss-cards'
import { getBossPortraitCrop, getBossPortraitUrl } from '@maple-routine/core/lib/assets/asset-lookup'
import type { BossDifficulty } from '@maple-routine/core/types'
import { Users } from 'lucide-react'

import { DifficultyBadge } from '../atoms/DifficultyBadge'
import { RowArt } from '../atoms/RowArt'
import { ContentStatusBadge } from './ContentRow'

/** 배지의 색. 완료는 today 와 같은 초록이고, 진행 불가 · 마감은 흐린 회색이다. 마감을 초록으로 칠하면 잡은 것으로 읽힌다 */
const STATUS_TONE = { blocked: 'idle', closed: 'idle', complete: 'done' } as const

/**
 * 보스 스케줄러의 보스 줄. 56 높이의 어두운 그림 카드 위 한 줄에 난이도 · 이름 · 파티 인원, 오른쪽 끝에 `완료` · `마감` · `진행 불가` 를
 * 둔다. 앱의 `BossCard` 자리다. 줄 전체가 파티 인원 창을 여는 버튼이고, 보스 표에 없는 보스는 파티 설정을 저장할 key 가 없어 누를 수
 * 없다.
 *
 * @example <BossRow name="스우" difficulty="hard" portraitAssetId={id} partySize={2} status="complete" onEdit={open} />
 */
export function BossRow({
  name,
  difficulty,
  portraitAssetId,
  partySize,
  status,
  onEdit,
}: {
  readonly name: string
  readonly difficulty: BossDifficulty
  readonly portraitAssetId: string | null
  /** 2 이상이면 이름 옆에 `n인` 알약이 선다. 혼자는 세지 않는다 */
  readonly partySize: number | undefined
  readonly status: BossCardStatus | null
  readonly onEdit?: () => void
}) {
  const editable = onEdit !== undefined
  return (
    <button
      type="button"
      disabled={!editable}
      onClick={onEdit}
      aria-label={editable ? `${name} 파티 설정` : name}
      className="relative block h-14 w-full overflow-hidden rounded-xl bg-media-surface text-left transition-transform active:scale-[.985] disabled:active:scale-100"
    >
      <RowArt image={getBossPortraitUrl(portraitAssetId)} crop={getBossPortraitCrop(portraitAssetId)} />
      <span className="relative flex h-full items-center gap-2.5 px-[11px]">
        <span className="flex min-w-0 flex-1 items-center gap-1.5">
          <DifficultyBadge difficulty={difficulty} size="card" />
          <span className="min-w-0 truncate text-sm font-bold text-media-ink text-shadow-[0_1px_3px_rgb(0_0_0/0.9)]">{name}</span>
          {partySize !== undefined && partySize > 1 ? (
            <span className="flex shrink-0 items-center gap-1 rounded-full bg-media-surface-2 px-2 py-[3px] text-chip-sm font-bold text-media-ink tabular-nums">
              <Users aria-hidden="true" size={12} strokeWidth={2} />
              {`${partySize}인`}
            </span>
          ) : null}
        </span>
        {status === null ? null : <ContentStatusBadge badge={{ label: BOSS_CARD_STATUS_LABEL[status], tone: STATUS_TONE[status] }} />}
      </span>
    </button>
  )
}
