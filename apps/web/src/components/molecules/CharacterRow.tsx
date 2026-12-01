'use client'

import type { AccountSummaryView } from '@maple-routine/core/features/character-manage/derivations'
import { useMapleIdNameOf } from '@maple-routine/core/features/maple-id/names'
import { worldEmblemUrl } from '@maple-routine/core/lib/assets/asset-lookup'
import { worldNameOf } from '@maple-routine/core/lib/world/worlds'
import type { ReactNode } from 'react'

import { imageSrc, widthAtHeight } from '../../lib/image-ref'
import { CharacterFace } from './CharacterFace'

/** 월드 엠블럼. 높이 17 에 폭은 그림의 비율이다 */
function WorldEmblem({ worldKey, worldName }: { readonly worldKey: string | null | undefined; readonly worldName: string }) {
  const emblem = worldEmblemUrl(worldKey)
  if (emblem === null) return null
  return <img src={imageSrc(emblem)} alt={worldName} className="shrink-0 object-contain" style={{ height: 17, width: widthAtHeight(emblem, 17) }} />
}

/** 둘째 줄의 글자. 아무것도 모르면 `null` 이고 그 줄을 그리지 않는다. 빈 줄을 남기면 행 높이만 들쭉날쭉해진다 */
function captionText(level: number | null, jobClass: string | undefined): string | null {
  const parts = [level === null ? null : `Lv.${level}`, jobClass ?? null].filter((part): part is string => part !== null)
  return parts.length === 0 ? null : parts.join(' ')
}

/**
 * 캐릭터 한 줄. 앱의 `CharacterRow` 와 같은 내용이다. 첫 줄은 월드 엠블럼과 이름, 둘째 줄은 레벨과 직업이고, 조회할 수 없는 캐릭터는
 * 둘째 줄이 그 사실로 바뀐다. 좌우 칸만 자리마다 갈린다(선택된 캐릭터는 손잡이 · 별 · 빼기, 후보는 더하기).
 *
 * @example <CharacterRow name="아델" level={298} worldKey="scania" imageUrl={url} trailing={<AddMark />} />
 */
export function CharacterRow({
  name,
  level,
  jobClass,
  worldKey,
  imageUrl,
  unavailable = false,
  leading,
  trailing,
}: {
  readonly name: string
  readonly level: number | null
  readonly jobClass?: string
  readonly worldKey?: string | null
  readonly imageUrl: string | null
  readonly unavailable?: boolean
  readonly leading?: ReactNode
  readonly trailing?: ReactNode
}) {
  const caption = captionText(level, jobClass)
  return (
    <>
      {leading}
      <CharacterFace imageUrl={imageUrl} name={name} overFrame mirrored unavailable={unavailable} />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
        <span className="flex items-center gap-1">
          <WorldEmblem worldKey={worldKey} worldName={worldNameOf(worldKey, '')} />
          <span className="min-w-0 flex-1 truncate text-sm font-semibold text-text">{name}</span>
        </span>
        {unavailable ? (
          <span className="truncate text-xs text-rise">조회할 수 없는 캐릭터</span>
        ) : caption === null ? null : (
          <span className="truncate text-xs text-text-muted">{caption}</span>
        )}
      </span>
      {trailing}
    </>
  )
}

/**
 * 메이플 ID 한 줄. 이름 아래에 대표 캐릭터를 둔다. 앱의 `AccountRow` 와 같다. 캐릭터 추가의 메이플 ID 고르개와 MVP 등급 카드가 쓴다.
 *
 * @example <AccountRow summary={account} portraitUrl={url} />
 */
export function AccountRow({
  summary,
  portraitUrl,
  trailing,
}: {
  readonly summary: AccountSummaryView
  readonly portraitUrl: string | null
  readonly trailing?: ReactNode
}) {
  const nameOf = useMapleIdNameOf()
  const { representative } = summary
  const worldName = worldNameOf(representative.worldKey, representative.world)
  return (
    <span className="flex min-w-0 flex-1 items-center gap-2.5">
      <CharacterFace imageUrl={portraitUrl} name={representative.name} overFrame mirrored />
      <span className="flex min-w-0 flex-1 flex-col gap-0.5 text-left">
        <span className="truncate text-sm font-semibold text-text">{nameOf(summary.accountId)}</span>
        <span className="flex items-center gap-1">
          <WorldEmblem worldKey={representative.worldKey} worldName={worldName} />
          <span className="min-w-0 flex-1 truncate text-xs text-text-muted">{`${worldName} Lv.${representative.level} ${representative.name}`}</span>
        </span>
      </span>
      {trailing}
    </span>
  )
}
