'use client'

import type { BossCardStatus, WeeklySeasonState } from '@maple-routine/core/features/boss-scheduler/boss-cards'
import type { PartyFilter } from '@maple-routine/core/features/boss-scheduler/store'
import type { BossCycle, BossDifficulty } from '@maple-routine/core/types'
import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import { Leaf, ListChecks, SlidersHorizontal } from 'lucide-react'
import Link from 'next/link'

import { CHARACTER_MANAGE_HREF } from '../../navigation/settings-links'
import { IconBadge } from '../atoms/IconBadge'
import { Spinner } from '../atoms/Spinner'
import { BossRow } from '../molecules/BossRow'
import { Segment } from '../molecules/Segment'
import { MasonryGrid } from '../organisms/MasonryGrid'
import { PageTitleRow } from '../organisms/PageTitleRow'
import {
  CardNotice,
  CharacterCardHead,
  CharacterUnavailableNotice,
  GroupHeader,
  ScheduleCard,
  type CharacterCardHeadView,
} from '../organisms/ScheduleCard'

const FILTERS: readonly PartyFilter[] = ['all', 'solo', 'party']
const FILTER_LABELS: Record<PartyFilter, string> = { all: '전체', solo: '솔로', party: '파티' }

/** 보스 줄 하나 */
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

/** 카드 안 묶음 하나(`월간` · `주간`) */
export interface BossSectionView {
  readonly cycle: BossCycle
  readonly label: string
  readonly count: string | null
  readonly season: WeeklySeasonState | null
  readonly rows: readonly BossRowView[]
}

/**
 * 카드 내용.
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
 * - `cards`: 카드 격자
 */
export type BossSchedulerState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'no-characters' }
  | { readonly kind: 'cards'; readonly cards: readonly BossCardView[] }

/** 줄 56 · 줄 사이 6 · 묶음 제목 17 · 제목 아래 6 · 묶음 사이 13 · 카드 여백 16 · 머리 44 · 머리 아래 13 */
function estimateBossCardHeight(body: BossCardBodyView): number {
  const frame = 16 * 2 + 44 + 13
  if (body.kind !== 'list') return frame + 72
  const groups = body.sections.map((section) => 17 + 6 + section.rows.length * 56 + Math.max(section.rows.length - 1, 0) * 6)
  return frame + groups.reduce((sum, height) => sum + height, 0) + Math.max(groups.length - 1, 0) * 13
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

function NoCharacters() {
  return (
    <div className="flex items-center gap-[13px] rounded-[24px] bg-panel p-[22px]">
      <IconBadge icon={Leaf} tone="accent" size={48} />
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="text-sm font-bold text-text">표시할 캐릭터가 없습니다</p>
        <p className="text-xs text-text-muted">캐릭터를 선택하면 주간·월간 보스 스케줄을 확인할 수 있습니다</p>
      </div>
      <Link href={CHARACTER_MANAGE_HREF} className="flex h-9 shrink-0 items-center rounded-full bg-accent px-3.5 text-sm font-bold text-on-accent">
        캐릭터 선택하기
      </Link>
    </div>
  )
}

function Loading() {
  return (
    <div className="flex flex-col items-center gap-3 rounded-[24px] bg-panel px-4 py-8">
      <Spinner />
      <p className="text-sm text-text-muted">불러오고 있어요</p>
    </div>
  )
}

function CardBody({ body, onEditBoss }: { readonly body: BossCardBodyView; readonly onEditBoss: (rowKey: string) => void }) {
  switch (body.kind) {
    case 'list':
      return (
        <div className="flex flex-col gap-[13px]">
          {body.sections.map((section) => (
            <section key={section.cycle} className="flex flex-col gap-1.5">
              <GroupHeader label={section.label} count={section.count} trailing={section.season === null ? null : <SeasonBadge state={section.season} />} />
              {section.rows.map((row) => (
                <BossRow
                  key={row.key}
                  name={row.name}
                  difficulty={row.difficulty}
                  portraitAssetId={row.portraitAssetId}
                  partySize={row.partySize}
                  status={row.status}
                  onEdit={row.editable ? () => onEditBoss(row.key) : undefined}
                />
              ))}
            </section>
          ))}
        </div>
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
 * 보스 스케줄러 본문. 앱의 `BossScreen` 과 같은 필터(`전체 · 솔로 · 파티`)와 같은 목록이다. 앱은 레일에서 고른 캐릭터 하나를 보이지만, 웹은
 * 넓은 화면을 살려 모든 캐릭터를 카드로 한 번에 벽돌 격자에 놓는다. 캐릭터마다 주간 12 · 월간 1 로 일정해 카드는 늘 한 열이다.
 *
 * @example <BossSchedulerBody faq={faq} caption={caption} filter={filter} onSelectFilter={setFilter} state={state} onManage={open} onEditBoss={edit} />
 */
export function BossSchedulerBody({
  faq,
  caption,
  filter,
  onSelectFilter,
  state,
  onManage,
  onEditBoss,
}: {
  readonly faq: FaqSheetContent | null
  /** 실시간 값을 받은 시각(`12:34:56 기준`). 모르면 빈 글자 */
  readonly caption: string
  readonly filter: PartyFilter
  readonly onSelectFilter: (filter: PartyFilter) => void
  readonly state: BossSchedulerState
  /** 카드의 `보스 관리`. 두 모드 모두 선다. 자동 모드에서도 보스 관리는 파티 인원을 정하는 곳이다 */
  readonly onManage: (cardKey: string) => void
  /** 보스 줄을 눌렀다. 파티 인원 창을 연다 */
  readonly onEditBoss: (cardKey: string, rowKey: string) => void
}) {
  return (
    <div className="flex flex-col gap-4">
      <PageTitleRow title="보스 스케줄러" faq={faq} caption={caption}>
        {state.kind === 'cards' ? (
          <Segment label="파티 필터" size="lg" options={FILTERS} selected={filter} onSelect={onSelectFilter} labelOf={(value) => FILTER_LABELS[value]} />
        ) : null}
      </PageTitleRow>
      {state.kind === 'loading' ? <Loading /> : null}
      {state.kind === 'no-characters' ? <NoCharacters /> : null}
      {state.kind === 'cards' ? (
        <MasonryGrid
          items={state.cards.map((card) => ({
            key: card.key,
            span: 1,
            estimate: estimateBossCardHeight(card.body),
            render: () => (
              <ScheduleCard head={<CharacterCardHead {...card.head} />} manageLabel="보스 관리" onManage={() => onManage(card.key)}>
                <CardBody body={card.body} onEditBoss={(rowKey) => onEditBoss(card.key, rowKey)} />
              </ScheduleCard>
            ),
          }))}
        />
      ) : null}
    </div>
  )
}
