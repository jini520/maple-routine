/**
 * 캐릭터 관리 본문 organism 과 그 격자 · 두 카드 바탕의 브라우저 판. 앱의 정렬 격자 자리에 위 층 행 · 구분자 칸 · 후보 행을 차례로 쌓고
 * 끌기는 없다. 태블릿은 두 목록이 두 열이고 열마다 격자가 하나씩이다. 두 카드 바탕은 본문이 머리글과 구분자 칸의 자리를 재서 그린다. 앱도 칸 자리를 재기 전에는 바탕을 그리지 않는다
 */
import { useEffect, useRef, useState } from 'react'

import { useAuthStore } from '@maple-routine/core/features/auth/store'
import type { SelectedCharacterView } from '@maple-routine/core/features/character-manage/derivations'
import type { CharacterManageController } from '@maple-routine/core/features/character-manage/use-character-manage'
import { MAINTENANCE_CHARACTER_TEXT } from '@maple-routine/core/features/nexon-maintenance/copy'
import { useNexonMaintenanceStore } from '@maple-routine/core/features/nexon-maintenance/store'
import { formatRosterError, formatStaleRosterError, type RosterErrorPlace } from '@maple-routine/core/features/schedule-sync/format'
import type { CharacterPickerEntry } from '@maple-routine/core/types'

import { CARD_GAP, UPPER_CARD_TAIL, backdropFrames } from '../../../src/components/organisms/CharacterManage/card-backdrop-frames'
import type { CharacterLayerGridProps } from '../../../src/components/organisms/CharacterManage/CharacterLayerGrid'
import type { CharacterManageBodyProps } from '../../../src/components/organisms/CharacterManage/CharacterManageBody'
import { CANDIDATE_ROW_TEST_ID, SELECTED_ROW_TEST_ID } from '../../../src/components/organisms/CharacterManage/row-test-ids'
import { isTabletLayout } from '../../../src/lib/resolve-screen-layout'
import { useDesignLayout } from '../../device'
import { View } from '../../native'
import { Spinner } from '../atoms/Spinner'
import { Text } from '../atoms/Text'
import { EmptyState } from '../molecules/EmptyState'
import { ErrorState, StaleBanner } from '../molecules/ErrorState'
import { AccountSelect } from './AccountSelect'
import { AddMark, CharacterRow, DragHandle, RemoveButton, RepresentativeStar } from './CharacterRow'

/** 브라우저 판이 받는 격자 props. 끌기가 없어 자동 스크롤 대상과 구분자 자리를 넘길 값이 쓰이지 않는다 */
type GridProps = Omit<CharacterLayerGridProps, 'scrollableRef' | 'separatorTop'> &
  Partial<Pick<CharacterLayerGridProps, 'scrollableRef' | 'separatorTop'>>

/** 브라우저 판이 받는 본문 props. 끌기가 없어 자동 스크롤 대상이 쓰이지 않는다 */
type BodyProps = Omit<CharacterManageBodyProps, 'scrollableRef'> & Partial<Pick<CharacterManageBodyProps, 'scrollableRef'>>

/**
 * 두 층 카드의 바탕. 브라우저 판은 끌기가 없어 잰 자리를 숫자로 받는다
 * @param props.separatorTop 격자 안 구분자 칸의 위 끝. 재기 전에는 `null` 이고 바탕을 그리지 않는다
 */
export function CardBackdrop(props: { headerHeight: number; separatorTop: number | null }): React.JSX.Element {
  const frames = props.separatorTop === null ? null : backdropFrames(props.headerHeight, props.separatorTop)
  return (
    <View pointerEvents="none" className="absolute inset-0">
      {frames !== null && (
        <>
          <View testID="character-manage-upper-card" className="absolute left-0 right-0 top-0 rounded-[14px] bg-surface" style={{ height: frames.upperHeight }} />
          <View testID="character-manage-lower-card" className="absolute bottom-0 left-0 right-0 rounded-[14px] bg-surface" style={{ top: frames.lowerTop }} />
        </>
      )}
    </View>
  )
}

/** 행 감싸개. 위아래 여백이 행 사이 간격, 좌우 여백이 카드 안쪽 여백이다 */
function RowPadding(props: { children: React.ReactNode }): React.JSX.Element {
  return (
    <View testID="character-manage-row-padding" className="px-3 py-[3px]">
      {props.children}
    </View>
  )
}

function SelectedRow(props: {
  view: SelectedCharacterView
  isRepresentative: boolean
  dimmed: boolean
  onRemove: (ocid: string) => void
  onSelectRepresentative: (ocid: string) => void
}): React.JSX.Element {
  const { view } = props
  return (
    <CharacterRow
      testID={SELECTED_ROW_TEST_ID}
      name={view.name}
      level={view.level}
      jobClass={view.jobClass}
      worldKey={view.worldKey}
      imageUrl={view.imageUrl}
      unavailable={view.unavailable}
      leading={
        <View aria-label={`${view.name} 순서 변경`}>
          <DragHandle />
        </View>
      }
      trailing={
        <View className="shrink-0 flex-row items-center">
          <RepresentativeStar
            label={view.name}
            filled={props.isRepresentative}
            dimmed={props.dimmed}
            onPress={() => props.onSelectRepresentative(view.ocid)}
          />
          <RemoveButton label={view.name} onPress={() => props.onRemove(view.ocid)} />
        </View>
      }
    />
  )
}

function CandidateRow(props: { entry: CharacterPickerEntry; onAdd: (ocid: string) => void }): React.JSX.Element {
  const { entry } = props
  return (
    <CharacterRow
      testID={CANDIDATE_ROW_TEST_ID}
      name={entry.name}
      level={entry.level}
      jobClass={entry.jobClass}
      worldKey={entry.worldKey}
      imageUrl={entry.imageUrl}
      onPress={() => props.onAdd(entry.ocid)}
      trailing={<AddMark />}
    />
  )
}

/** 두 층을 함께 담는 격자. 위 층 행 · 구분자 칸 · 후보 행 차례다 */
export function CharacterLayerGrid(props: GridProps): React.JSX.Element {
  return (
    <View>
      {props.views.map((view) => (
        <RowPadding key={view.ocid}>
          <SelectedRow
            view={view}
            isRepresentative={props.representativeOcid === view.ocid}
            dimmed={props.representativeOcid !== null && props.representativeOcid !== view.ocid}
            onRemove={props.onRemove}
            onSelectRepresentative={props.onSelectRepresentative}
          />
        </RowPadding>
      ))}
      <View>{props.separator}</View>
      {props.candidates.map((entry) => (
        <RowPadding key={entry.ocid}>
          <CandidateRow entry={entry} onAdd={props.onAdd} />
        </RowPadding>
      ))}
    </View>
  )
}

/** 태블릿의 왼쪽 카드에서 마지막 행 아래에 두는 빈칸(px). 오른쪽 카드의 아래 끝과 같다 */
const SELECTED_COLUMN_TAIL_PX = 15

/** 대기 자리. 마크와 문구가 함께 선다 */
function Waiting(props: { label: string }): React.JSX.Element {
  return (
    <View role="status" className="min-h-[120px] flex-1 items-center justify-center gap-3">
      <Spinner size={32} />
      <Text className="text-center text-sm text-text-muted">{props.label}</Text>
    </View>
  )
}

function SectionLabel(props: { children: React.ReactNode }): React.JSX.Element {
  return <Text className="text-sm font-bold text-text">{props.children}</Text>
}

function Notice(props: { children: React.ReactNode }): React.JSX.Element {
  return (
    <View className="min-h-[80px] items-center justify-center px-4">
      <Text className="text-center text-sm text-text-muted">{props.children}</Text>
    </View>
  )
}

/** 후보 행을 격자에 못 넣는 상태에 그리는 배너 · 대기 · 실패 */
function CandidateNotice({ manage, place }: { manage: CharacterManageController; place: RosterErrorPlace }): React.JSX.Element | null {
  if (manage.candidates.length > 0) {
    const stale = manage.rosterError === null ? null : formatStaleRosterError(manage.rosterError, place)
    if (stale === null) return null
    return (
      <StaleBanner
        message={stale.message}
        action={stale.action === undefined ? undefined : { label: stale.action.label, onClick: manage.retryRoster }}
      />
    )
  }
  if (manage.isRosterLoading) return <Waiting label="캐릭터 목록을 불러오고 있어요" />
  if (manage.rosterError !== null) {
    const copy = formatRosterError(manage.rosterError, place)
    return (
      <ErrorState
        title={copy.title}
        description={copy.description}
        action={copy.action === undefined ? undefined : { label: copy.action.label, onClick: manage.retryRoster }}
      />
    )
  }
  if (manage.selectableCount > 0) return <Notice>표시할 캐릭터가 없어요</Notice>
  return <Notice>이 메이플 ID 의 캐릭터는 모두 조회할 수 없어요</Notice>
}

function AccountsError({ manage, place }: { manage: CharacterManageController; place: RosterErrorPlace }): React.JSX.Element {
  const copy = formatRosterError(manage.accountsError ?? { kind: 'network' }, place)
  return (
    <ErrorState
      title={copy.title}
      description={copy.description}
      action={copy.action === undefined ? undefined : { label: copy.action.label, onClick: manage.retryAccounts }}
    />
  )
}

/** 상자 안에서 노드의 위 끝. 아티팩트가 카드를 줄여 그려도 변하지 않는 배치 값으로 잰다 */
function offsetWithin(node: HTMLElement, root: HTMLElement): number {
  let top = 0
  let current: HTMLElement | null = node
  while (current !== null && current !== root) {
    top += current.offsetTop
    current = current.offsetParent as HTMLElement | null
  }
  return top
}

export function CharacterManageBody({ manage, place, onBackToSignIn }: BodyProps): React.JSX.Element {
  const isTablet = isTabletLayout(useDesignLayout())
  const maintenance = useNexonMaintenanceStore((state) => state.active)
  const root = useRef<HTMLDivElement>(null)
  const [frame, setFrame] = useState<{ headerHeight: number; separatorTop: number | null }>({ headerHeight: 0, separatorTop: null })
  useEffect(() => {
    const node = root.current
    if (node === null) return
    const measure = (): void => {
      const header = node.querySelector<HTMLElement>('[data-testid="character-manage-selected"]')
      const divider = node.querySelector<HTMLElement>('[data-testid="character-manage-divider"]')
      if (header === null || divider === null) return
      const headerHeight = header.offsetHeight
      setFrame({ headerHeight, separatorTop: offsetWithin(divider, node) - headerHeight })
    }
    const observer = new ResizeObserver(measure)
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  if (!manage.isAccountsLoading && manage.accountsError === null && manage.accounts.length === 0) {
    if (manage.accountsCredentialType === 'login') {
      const leaveLogin = async (): Promise<void> => {
        if (await useAuthStore.getState().leaveEmptyNexonLogin()) manage.retryAccounts()
        else onBackToSignIn?.()
      }
      return (
        <View testID="character-manage-body">
          <EmptyState
            icon="leaf"
            size="page"
            title="조회되는 캐릭터가 없어요"
            description="이 넥슨 ID 에 연결된 메이플 ID 를 찾지 못했어요"
            action={{ label: '다른 넥슨 ID 로 로그인', onClick: () => void leaveLogin() }}
          />
        </View>
      )
    }
    return (
      <View testID="character-manage-body">
        <EmptyState
          icon="leaf"
          size="page"
          title="조회되는 캐릭터가 없어요"
          description="이 API 키에 연결된 메이플 ID 를 찾지 못했어요"
          action={{ label: 'API 키 다시 입력', onClick: () => useAuthStore.getState().noticeApiKeyIssue('invalid') }}
        />
      </View>
    )
  }

  const selectedHeader = (
    <View testID="character-manage-selected">
      <View className="flex-row items-center justify-between px-4 pb-[5px] pt-3">
        <SectionLabel>선택된 캐릭터</SectionLabel>
        <Text className="text-xs font-bold text-primary-ink">{manage.selectedOcids.length}개</Text>
      </View>
      {maintenance && manage.selectedViews.some((view) => view.imageUrl === null && !view.unavailable) && (
        <View className="px-4 pb-1">
          <Text className="text-xs text-text-muted">{MAINTENANCE_CHARACTER_TEXT}</Text>
        </View>
      )}
    </View>
  )

  const candidateHeader = (
    <View className="gap-1.5 px-3 pb-[3px] pt-3">
      {manage.isAccountsLoading && manage.accounts.length === 0 ? (
        <Waiting label="메이플 ID 를 불러오고 있어요" />
      ) : manage.accounts.length === 0 ? (
        <AccountsError manage={manage} place={place} />
      ) : (
        <View className="gap-2">
          {manage.selectedAccountId !== null && (
            <AccountSelect
              accounts={manage.accounts}
              groupOf={manage.accountGroups}
              selectedAccountId={manage.selectedAccountId}
              portraitByAccountId={manage.portraitByAccountId}
              inactiveMapleIds={manage.inactiveMapleIds}
              onSelect={manage.selectAccount}
            />
          )}
          <View className="px-1 pt-1.5">
            <SectionLabel>캐릭터 추가</SectionLabel>
          </View>
        </View>
      )}
    </View>
  )

  const candidateNotice = (
    <View testID="character-manage-candidates" className="px-3 pb-3 pt-[3px]">
      <CandidateNotice manage={manage} place={place} />
    </View>
  )

  const gridProps = {
    representativeOcid: manage.representativeOcid,
    onOrderChange: manage.replaceSelection,
    onAdd: manage.addCharacter,
    onRemove: manage.removeCharacter,
    onSelectRepresentative: manage.setRepresentative,
  }

  if (isTablet) {
    return (
      <View testID="character-manage-body" className="flex-row items-start gap-3">
        <View testID="character-manage-selected-column" className="min-w-0 flex-1 rounded-[14px] bg-surface">
          {selectedHeader}
          <CharacterLayerGrid
            {...gridProps}
            views={manage.selectedViews}
            candidates={[]}
            separator={<View style={{ height: SELECTED_COLUMN_TAIL_PX }} />}
          />
        </View>
        <View testID="character-manage-candidates-column" className="min-w-0 flex-1 rounded-[14px] bg-surface">
          <CharacterLayerGrid {...gridProps} views={[]} candidates={manage.candidates} separator={candidateHeader} />
          {candidateNotice}
        </View>
      </View>
    )
  }

  return (
    <div ref={root} data-testid="character-manage-body" className="rn-view">
      <CardBackdrop headerHeight={frame.headerHeight} separatorTop={frame.separatorTop} />
      {selectedHeader}
      <CharacterLayerGrid
        {...gridProps}
        views={manage.selectedViews}
        candidates={manage.candidates}
        separator={
          <View testID="character-manage-divider">
            <View style={{ height: UPPER_CARD_TAIL + CARD_GAP }} />
            {candidateHeader}
          </View>
        }
      />
      {candidateNotice}
    </div>
  )
}
