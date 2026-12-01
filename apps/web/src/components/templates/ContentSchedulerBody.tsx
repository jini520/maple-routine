'use client'

import type { ContentList } from '@maple-routine/core/features/content-scheduler/content-lists'
import type { ContentTab } from '@maple-routine/core/features/content-scheduler/store'
import type { FaqSheetContent } from '@maple-routine/core/types/faq'
import { Leaf, ListChecks } from 'lucide-react'
import Link from 'next/link'

import { CHARACTER_MANAGE_HREF } from '../../navigation/settings-links'
import { IconBadge } from '../atoms/IconBadge'
import { Spinner } from '../atoms/Spinner'
import { Segment } from '../molecules/Segment'
import { ContentGroups, MapleIdCardHead, contentCardSpan, estimateContentCardHeight, type ContentCardHeadView } from '../organisms/ContentScheduleCard'
import { MasonryGrid } from '../organisms/MasonryGrid'
import { PageTitleRow } from '../organisms/PageTitleRow'
import { CardNotice, CharacterCardHead, CharacterUnavailableNotice, ScheduleCard } from '../organisms/ScheduleCard'

const TABS: readonly ContentTab[] = ['daily', 'weekly', 'shared']
const TAB_LABELS: Record<ContentTab, string> = { daily: '일일', weekly: '주간', shared: '공유' }

/**
 * 카드 내용.
 *
 * - `list`: 묶음 목록
 * - `empty`: 그릴 항목이 없다는 안내
 * - `unavailable`: 넥슨이 조회하지 못하는 캐릭터. 목록은 빈 것이 아니라 모르는 것이라 빈 안내로 그리지 않는다
 * - `pending`: 받은 값이 낡아 다시 받는 동안. 자동 추적의 빈 목록은 등록이 없다는 뜻인지 아직 모르는 것인지 가를 수 없어 머리만 둔다
 */
export type ContentCardBodyView =
  | { readonly kind: 'list'; readonly list: ContentList }
  | { readonly kind: 'empty'; readonly title: string; readonly description: string }
  | { readonly kind: 'unavailable' }
  | { readonly kind: 'pending' }

export interface ContentCardView {
  readonly key: string
  readonly head: ContentCardHeadView
  readonly body: ContentCardBodyView
}

/**
 * 본문의 상태.
 *
 * - `loading`: 추적 목록이나 첫 조회를 기다리는 동안
 * - `no-characters`: 추적 캐릭터가 없다
 * - `cards`: 카드 격자
 */
export type ContentSchedulerState =
  | { readonly kind: 'loading' }
  | { readonly kind: 'no-characters' }
  | { readonly kind: 'cards'; readonly cards: readonly ContentCardView[] }

function NoCharacters() {
  return (
    <div className="flex items-center gap-[13px] rounded-[24px] bg-panel p-[22px]">
      <IconBadge icon={Leaf} tone="accent" size={48} />
      <div className="flex min-w-0 flex-1 flex-col">
        <p className="text-sm font-bold text-text">표시할 캐릭터가 없습니다</p>
        <p className="text-xs text-text-muted">캐릭터를 선택하면 일일·주간·공유 컨텐츠를 확인할 수 있습니다</p>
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

function CardBody({ body, span }: { readonly body: ContentCardBodyView; readonly span: number }) {
  switch (body.kind) {
    case 'list':
      return <ContentGroups list={body.list} columns={span} />
    case 'empty':
      return <CardNotice icon={ListChecks} title={body.title} description={body.description} />
    case 'unavailable':
      return <CharacterUnavailableNotice />
    case 'pending':
      return null
  }
}

/**
 * 컨텐츠 스케줄러 본문. 앱의 `ContentScreen` 과 같은 탭(일일 · 주간 · 공유)과 같은 목록이다. 앱은 레일에서 고른 하나를 보이지만, 웹은
 * 넓은 화면을 살려 모든 캐릭터(공유는 모든 메이플 ID)를 카드로 한 번에 벽돌 격자에 놓는다.
 *
 * @example <ContentSchedulerBody faq={faq} caption={formatFetchedAt(fetchedAt)} tab={tab} onSelectTab={setTab} state={state} onManage={open} />
 */
export function ContentSchedulerBody({
  faq,
  caption,
  tab,
  onSelectTab,
  state,
  onManage,
}: {
  readonly faq: FaqSheetContent | null
  /** 실시간 값을 받은 시각(`12:34:56 기준`). 모르면 빈 글자 */
  readonly caption: string
  readonly tab: ContentTab
  readonly onSelectTab: (tab: ContentTab) => void
  readonly state: ContentSchedulerState
  /** 카드의 `컨텐츠 관리`. 수동 추적에서만 주고, 자동 추적은 고를 것이 없어 주지 않는다 */
  readonly onManage?: (cardKey: string) => void
}) {
  return (
    <div className="flex flex-col gap-4">
      <PageTitleRow title="컨텐츠 스케줄러" faq={faq} caption={caption}>
        {state.kind === 'cards' ? (
          <Segment label="주기" size="lg" options={TABS} selected={tab} onSelect={onSelectTab} labelOf={(value) => TAB_LABELS[value]} />
        ) : null}
      </PageTitleRow>
      {state.kind === 'loading' ? <Loading /> : null}
      {state.kind === 'no-characters' ? <NoCharacters /> : null}
      {state.kind === 'cards' ? (
        <MasonryGrid
          items={state.cards.map((card) => {
            const list = card.body.kind === 'list' ? card.body.list : null
            const span = contentCardSpan(list)
            return {
              key: card.key,
              span,
              estimate: estimateContentCardHeight(list, span, card.head.kind === 'character' ? 44 : 37),
              render: (shownSpan: number) => (
                <ScheduleCard
                  head={card.head.kind === 'character' ? <CharacterCardHead {...card.head} /> : <MapleIdCardHead {...card.head} />}
                  manageLabel="컨텐츠 관리"
                  onManage={onManage === undefined ? undefined : () => onManage(card.key)}
                >
                  <CardBody body={card.body} span={shownSpan} />
                </ScheduleCard>
              ),
            }
          })}
        />
      ) : null}
    </div>
  )
}
