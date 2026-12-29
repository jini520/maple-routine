'use client'

import { BOSS_CARD_STATUS_LABEL, type BossCardStatus, type WeeklySeasonState } from '@maple-routine/core/features/boss-scheduler/boss-cards'
import { bossPortraitArt, bossPortraitTileArt } from '@maple-routine/core/lib/assets/asset-lookup'
import type { PartyFilter } from '@maple-routine/core/features/boss-scheduler/store'
import type { BossCycle, BossDifficulty } from '@maple-routine/core/types'
import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import { Leaf, ListChecks, SlidersHorizontal, Users } from 'lucide-react'

import { openCharacterManage } from '../../features/session/character-manage-window'
import { useFrame } from '../../frame/use-frame'
import { DifficultyBadge } from '../atoms/DifficultyBadge'
import { IconBadge } from '../atoms/IconBadge'
import { Spinner } from '../atoms/Spinner'
import { ScheduleRows, ScheduleTile, TileNameLine, TileNumber, TileWord, useScheduleRows } from '../molecules/ScheduleTile'
import { Segment } from '../molecules/Segment'
import { CharacterRail, type CharacterRailEntry } from '../organisms/CharacterRail'
import { PageTitleRow } from '../organisms/PageTitleRow'
import {
  CardNotice,
  CharacterCardHead,
  CharacterUnavailableNotice,
  ScheduleCard,
  TileGroup,
  TileGroups,
  type CharacterCardHeadView,
} from '../organisms/ScheduleCard'

const FILTERS: readonly PartyFilter[] = ['all', 'solo', 'party']
const FILTER_LABELS: Record<PartyFilter, string> = { all: '전체', solo: '솔로', party: '파티' }
/** 판의 묶음 차례. core 목록은 앱처럼 월간이 앞이지만 웹 페이지는 주간을 앞에 둔다 */
const SECTION_ORDER: readonly BossCycle[] = ['weekly', 'monthly']

/** 보스 타일 하나 */
export interface BossRowView {
  readonly key: string
  readonly name: string
  readonly difficulty: BossDifficulty
  readonly portraitAssetId: string | null
  readonly partySize: number | undefined
  readonly status: BossCardStatus | null
  /** 보스 표에 없는 보스는 파티 설정을 저장할 key 가 없어 누를 수 없다 */
  readonly editable: boolean
}

/** 판 안 묶음 하나(`주간` · `월간`) */
export interface BossSectionView {
  readonly cycle: BossCycle
  readonly label: string
  readonly count: string | null
  readonly season: WeeklySeasonState | null
  readonly rows: readonly BossRowView[]
}

/**
 * 판 내용.
 *
 * - `list`: 묶음 목록
 * - `empty`: 추적 · 등록이 없다는 안내(`list`)나 필터에 맞는 보스가 없다는 안내(`filter`)
 * - `unavailable`: 넥슨이 조회하지 못하는 캐릭터. 목록은 빈 것이 아니라 모르는 것이라 빈 안내로 그리지 않는다
 * - `pending`: 받은 값이 낡아 다시 받는 동안. 자동 추적의 빈 목록은 등록이 없다는 뜻인지 아직 모르는 것인지 가를 수 없어 머리만 둔다
 */
export type BossCardBodyView =
  | { readonly kind: 'list'; readonly sections: readonly BossSectionView[] }
  | { readonly kind: 'empty'; readonly reason: 'list' | 'filter'; readonly title: string; readonly description: string }
  | { readonly kind: 'unavailable' }
  | { readonly kind: 'pending' }

export interface BossCardView {
  readonly key: string
  readonly head: CharacterCardHeadView
  readonly body: BossCardBodyView
}

/**
 * 본문의 상태.
 *
 * - `loading`: 추적 목록이나 첫 조회를 기다리는 동안
 * - `no-characters`: 추적 캐릭터가 없다
 * - `cards`: 캐릭터마다 판 하나
 */
export type BossSchedulerState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'no-characters' }
  | { readonly kind: 'cards'; readonly cards: readonly BossCardView[] }

/** 좁은 폭의 초상화 레일. 칸의 key 는 판의 key(ocid)와 같고, 링은 주간 보스 하나다 */
export interface BossRailView {
  readonly entries: readonly CharacterRailEntry[]
  /** 고른 칸. 배선이 목록에 없는 값을 첫 칸으로 바꿔 넘긴다 */
  readonly selectedKey: string | null
  readonly onSelect: (key: string) => void
}

/** `주간` 제목 끝의 시즌 배지. 진행 수가 아니라 시즌 보스를 잡았는지라 흐린 수로 두지 않고 배지로 둔다 */
function SeasonBadge({ state }: { readonly state: WeeklySeasonState }) {
  return (
    <span
      className={`rounded-full px-2 py-[3px] text-chip-sm font-bold whitespace-nowrap ${
        state === 'complete' ? 'bg-success-soft text-success' : 'bg-accent-soft text-accent-ink'
      }`}
    >
      {`season ${state === 'complete' ? '완료' : '미완료'}`}
    </span>
  )
}

/**
 * 추적 캐릭터가 없을 때의 전체 폭 안내. 보스 스케줄러와 보스 관리 페이지가 같은 안내를 쓴다.
 *
 * @example {state.kind === 'no-characters' ? <BossNoCharacters /> : null}
 */
export function BossNoCharacters() {
  return (
    <div className="flex items-center gap-[13px] rounded-[24px] bg-panel p-[22px]">
      <IconBadge icon={Leaf} tone="accent" size={48} />
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="text-sm font-bold text-text">표시할 캐릭터가 없습니다</p>
        <p className="text-xs text-text-muted">캐릭터를 선택하면 주간·월간 보스 스케줄을 확인할 수 있습니다</p>
      </div>
      <button
        type="button"
        onClick={openCharacterManage}
        className="flex h-9 shrink-0 items-center rounded-full bg-accent px-3.5 text-sm font-bold text-on-accent"
      >
        캐릭터 선택하기
      </button>
    </div>
  )
}

/**
 * 추적 목록이나 첫 조회를 기다리는 동안의 판. 보스 스케줄러와 보스 관리 페이지가 같은 판을 쓴다.
 *
 * @example {state.kind === 'loading' ? <BossLoading /> : null}
 */
export function BossLoading() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[24px] bg-panel px-4 py-8">
      <Spinner />
      <p className="text-sm text-text-muted">불러오고 있어요</p>
    </div>
  )
}

/**
 * 보스 타일. 왼쪽 아래에 난이도 배지와 이름, 오른쪽 위에 `마감` · `진행 불가` 와 2인 이상의 인원이다. 앱의 `BossTile` 과 같다. 타일 전체가
 * 파티 인원 창을 여는 버튼이고, 보스 표에 없는 보스는 파티 설정을 저장할 key 가 없어 누를 수 없다.
 */
function BossTile({ row, onEdit }: { readonly row: BossRowView; readonly onEdit: () => void }) {
  // 줄은 관리 창 줄과 같은 보스 그림이다. 타일 그림은 타일 모양으로 자른 것이라 넓은 줄에 맞지 않는다.
  const rows = useScheduleRows()
  const word = row.status === 'closed' || row.status === 'blocked' ? BOSS_CARD_STATUS_LABEL[row.status] : null
  const party = row.partySize !== undefined && row.partySize > 1 ? row.partySize : null
  return (
    <ScheduleTile
      art={rows ? bossPortraitArt(row.portraitAssetId) : bossPortraitTileArt(row.portraitAssetId)}
      complete={row.status === 'complete'}
      meta={
        <>
          {word === null ? null : <TileWord label={word} />}
          {party === null ? null : (
            <span className="flex items-center gap-[3px]">
              <Users aria-hidden="true" size={14} strokeWidth={2} className="shrink-0 text-media-ink drop-shadow-[0_1px_2px_rgb(0_0_0/0.8)]" />
              <TileNumber value={String(party)} unit="인" />
            </span>
          )}
        </>
      }
      action={{ label: row.editable ? `${row.name} 파티 설정` : row.name, onPress: row.editable ? onEdit : undefined }}
    >
      <TileNameLine lead={<DifficultyBadge difficulty={row.difficulty} size="xs" />}>{row.name}</TileNameLine>
    </ScheduleTile>
  )
}

function CardBody({ body, onEditBoss }: { readonly body: BossCardBodyView; readonly onEditBoss: (rowKey: string) => void }) {
  switch (body.kind) {
    case 'list':
      return (
        <TileGroups>
          {[...body.sections].sort((a, b) => SECTION_ORDER.indexOf(a.cycle) - SECTION_ORDER.indexOf(b.cycle)).map((section) => (
            <TileGroup
              key={section.cycle}
              label={section.label}
              count={section.count}
              trailing={section.season === null ? null : <SeasonBadge state={section.season} />}
              tiles={section.rows.map((row) => (
                <BossTile key={row.key} row={row} onEdit={() => onEditBoss(row.key)} />
              ))}
            />
          ))}
        </TileGroups>
      )
    case 'empty':
      return <CardNotice icon={body.reason === 'filter' ? SlidersHorizontal : ListChecks} title={body.title} description={body.description} />
    case 'unavailable':
      return <CharacterUnavailableNotice />
    case 'pending':
      return null
  }
}

/**
 * 좁은 폭의 본문. 앱 `BossScreen` 의 짜임이다. 제목 줄 아래 줄 오른쪽에 `관리` 와 필터를 두고, 그 아래 초상화 레일에서 고른 캐릭터 하나의
 * 묶음을 그림 줄로 쌓는다. 앱은 셋을 제목 줄 한 줄에 두지만 폭 390 에서는 제목이 잘린다.
 */
function PhoneBody({
  faq,
  caption,
  filter,
  onSelectFilter,
  state,
  rail,
  onManage,
  onEditBoss,
}: {
  readonly faq: FaqSheetContent | null
  readonly caption: string
  readonly filter: PartyFilter
  readonly onSelectFilter: (filter: PartyFilter) => void
  readonly state: BossSchedulerState
  readonly rail: BossRailView
  readonly onManage: (cardKey: string) => void
  readonly onEditBoss: (cardKey: string, rowKey: string) => void
}) {
  const shown = state.kind === 'cards' ? (state.cards.find((card) => card.key === rail.selectedKey) ?? state.cards[0]) : undefined
  return (
    <div className="flex flex-col gap-4 px-4">
      <div className="flex flex-col gap-3">
        <PageTitleRow title="보스 스케줄러" faq={faq} caption={caption} />
        {state.kind === 'cards' ? (
          <div className="flex items-center justify-end gap-3">
            {shown === undefined ? null : (
              <button
                type="button"
                aria-label="보스 관리"
                onClick={() => onManage(shown.key)}
                className="shrink-0 rounded-full px-2.5 py-1.5 text-xs font-bold text-text-muted hover:bg-hover hover:text-text"
              >
                관리
              </button>
            )}
            <Segment label="파티 필터" size="md" options={FILTERS} selected={filter} onSelect={onSelectFilter} labelOf={(value) => FILTER_LABELS[value]} />
          </div>
        ) : null}
      </div>
      {state.kind === 'loading' ? <BossLoading /> : null}
      {state.kind === 'no-characters' ? <BossNoCharacters /> : null}
      {state.kind === 'cards' ? (
        <>
          <CharacterRail label="캐릭터" entries={rail.entries} selectedKey={shown?.key ?? null} onSelect={rail.onSelect} />
          {shown === undefined ? null : (
            <ScheduleRows>
              <CardBody body={shown.body} onEditBoss={(rowKey) => onEditBoss(shown.key, rowKey)} />
            </ScheduleRows>
          )}
        </>
      ) : null}
    </div>
  )
}

/**
 * 보스 스케줄러 본문. 앱의 `BossScreen` 과 같은 필터(`전체 · 솔로 · 파티`)와 같은 목록이고, 묶음만 `주간` 을 앞에 둔다. 앱은 레일에서 고른 캐릭터 하나를 보이지만, 웹은
 * 넓은 화면을 살려 모든 캐릭터를 가로 한 줄 판으로 한 번에 위에서 아래로 쌓는다. 좁은 폭은 앱 화면의 짜임이라 `rail` 의 레일에서 고른 하나를
 * 그림 줄로 보인다.
 *
 * @example <BossSchedulerBody faq={faq} caption={caption} filter={filter} onSelectFilter={setFilter} state={state} rail={rail} onManage={open} onEditBoss={edit} />
 */
export function BossSchedulerBody({
  faq,
  caption,
  filter,
  onSelectFilter,
  state,
  rail,
  onManage,
  onEditBoss,
}: {
  readonly faq: FaqSheetContent | null
  /** 실시간 값을 받은 시각(`12:34:56 기준`). 모르면 빈 글자 */
  readonly caption: string
  readonly filter: PartyFilter
  readonly onSelectFilter: (filter: PartyFilter) => void
  readonly state: BossSchedulerState
  /** 좁은 폭의 레일. 없으면 좁은 폭에서도 판을 쌓는다 */
  readonly rail?: BossRailView
  /** 판의 `보스 관리`. 두 모드 모두 선다. 자동 모드에서도 보스 관리는 파티 인원을 정하는 곳이다 */
  readonly onManage: (cardKey: string) => void
  /** 보스 타일을 눌렀다. 파티 인원 창을 연다 */
  readonly onEditBoss: (cardKey: string, rowKey: string) => void
}) {
  const phone = useFrame() === 'phone'
  if (phone && rail !== undefined) {
    return (
      <PhoneBody faq={faq} caption={caption} filter={filter} onSelectFilter={onSelectFilter} state={state} rail={rail} onManage={onManage} onEditBoss={onEditBoss} />
    )
  }
  return (
    <div className="flex flex-col gap-4">
      <PageTitleRow title="보스 스케줄러" faq={faq} caption={caption}>
        {state.kind === 'cards' ? (
          <Segment label="파티 필터" size="lg" options={FILTERS} selected={filter} onSelect={onSelectFilter} labelOf={(value) => FILTER_LABELS[value]} />
        ) : null}
      </PageTitleRow>
      {state.kind === 'loading' ? <BossLoading /> : null}
      {state.kind === 'no-characters' ? <BossNoCharacters /> : null}
      {state.kind === 'cards' ? (
        <div className="flex flex-col gap-4">
          {state.cards.map((card) => (
            <ScheduleCard key={card.key} head={<CharacterCardHead {...card.head} />} manageLabel="보스 관리" onManage={() => onManage(card.key)}>
              <CardBody body={card.body} onEditBoss={(rowKey) => onEditBoss(card.key, rowKey)} />
            </ScheduleCard>
          ))}
        </div>
      ) : null}
    </div>
  )
}
