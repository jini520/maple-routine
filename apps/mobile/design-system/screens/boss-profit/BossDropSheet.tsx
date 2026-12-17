/**
 * 보스 드롭 기록 시트의 브라우저 판. 난이도 배지 · 장비와 소비 타일 · 읽기 전용 고정 드롭 · 기록 뒤의 가격 확인 줄과, 상자 타일이 여는 상자
 * 결과 고르기를 그린다.
 *
 * 앱은 드롭 연출 토글을 전역 스토어에서 읽고, 가격 확인 줄의 단추가 가격 입력 카드를 연다. 브라우저 판은 토글의 처음 값을 `effectEnabled` 로
 * 받고 그 단추는 카드를 열지 않는다. 처음부터 상자 결과 고르기를 연 장면은 브라우저 판에만 있는 `openBox` 로 그린다. 타일 · 고정 드롭 · 상자
 * 내용 · 확인 줄의 문구를 가르는 것은 앱과 같은 core 함수다
 */
import { useState } from 'react'

import {
  NO_BOX_PICK,
  boxPickStatus,
  dropDifficultyOptionsOf,
  dropTilesOf,
  findBoxDrop as findBoxDropIn,
  findNormalDrop as findNormalDropIn,
  keepObtainableDrops,
  toggleNormalDrop,
  withBoxResult,
  withoutBoxResult,
  type BoxPick,
} from '@maple-routine/core/features/boss-profit/drop-picks'
import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'
import { appImage, dropItemIconOf } from '@maple-routine/core/lib/assets/asset-lookup'
import { getAccessoryBoxContents, getRingBoxContents, isBoxItem } from '@maple-routine/core/lib/boss/boss-drops'
import { bossNameOf } from '@maple-routine/core/lib/boss/bosses'
import { dropItemNameOf, isValuableDropItem } from '@maple-routine/core/lib/drop/drop-items'
import { dropPayoutMeso, formatMesoCompact } from '@maple-routine/core/lib/drop/drop-price'
import { dropPromptOf } from '@maple-routine/core/lib/drop/drop-prompt'
import { getFixedDropIcons, type FixedDropIconSpec } from '@maple-routine/core/lib/drop/fixed-drops'
import type { BossDifficulty } from '@maple-routine/core/types'
import type { DropCandidate, DropCategory, RecordedDrop, SelectableDropCategory } from '@maple-routine/core/types/drops'

import { pickedTileColor } from '../../../src/app/boss-profit/drop-tile-row'
import type { ShareValue } from '../../../src/components/organisms/InputCard/InputCard'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { useSceneNow } from '../../clock'
import { imageUri } from '../../image'
import { Pressable, View } from '../../native'
import { Badge } from '../../parts/atoms/Badge'
import { ChevronLeftIcon, FlaskConicalIcon, PackageOpenIcon, PinIcon, QuestionMarkIcon, SwordIcon } from '../../parts/atoms/Icon'
import { Switch } from '../../parts/atoms/Switch'
import { Text } from '../../parts/atoms/Text'
import { DifficultyExpander } from '../../parts/molecules/DifficultyExpander'
import { EmptyState } from '../../parts/molecules/EmptyState'
import { BottomSheet, SheetActionButton } from '../../parts/organisms/BottomSheet'
import { DropEffectOverlay } from '../../parts/organisms/DropEffectOverlay'
import { useThemeAppearance } from '../../theme'
import { DropTileRow } from './DropTileRow'

/** 드롭 타일 머리의 분류. 장비 · 소비는 고르는 줄이고 고정은 읽기 전용 줄이다 */
type DropTileCategory = SelectableDropCategory | 'fixed'

/** 분류 머리의 라벨과 아이콘 */
const CATEGORY_META: Record<DropTileCategory, { label: string; Icon: typeof SwordIcon }> = {
  equipment: { label: '장비', Icon: SwordIcon },
  consumable: { label: '소비', Icon: FlaskConicalIcon },
  fixed: { label: '고정', Icon: PinIcon },
}

/** 드롭 기록 시트가 받는 값. 앱의 props 에 브라우저 판에만 있는 처음 값 둘을 더했다 */
export interface BossDropSheetProps {
  /** 보스 key. 드롭 표를 찾고, 머리의 이름은 보스 표에서 찾는다 */
  readonly bossKey: string
  /** 수익 목록 행의 난이도. 완료면 그 난이도만 서고, 미완료면 난이도 펼침의 처음 값이다 */
  readonly difficulty: BossDifficulty
  /** 그 행의 기간. 그 기간에 나오는 아이템과 고정 보상만 선다 */
  readonly periodKey: string
  /** 수익 목록 행이 완료인지 */
  readonly isComplete: boolean
  readonly initialDrops: RecordedDrop[]
  readonly onSave: (drops: RecordedDrop[]) => void
  readonly onClose: () => void
  /** 시트 안에서 가격까지 매기는지. 없으면 가격 확인 줄과 타일의 금액 알약이 서지 않는다 */
  readonly pricing?: { defaultShare: ShareValue; characterName: string; ocid: string }
  /** 드롭 연출 토글의 처음 값. 앱은 전역 스토어에서 읽는다 */
  readonly effectEnabled?: boolean
  /** 처음부터 열어 둔 상자 결과 고르기와 그 안에서 고른 것 */
  readonly openBox?: { readonly key: string; readonly pick: BoxPick }
}

function noop(): void {}

/** 타일이 자기 상태를 말하는 알약. 값을 매겼으면 내 몫을, 기록 안함이면 그 결정을 그림 아래에 덮는다 */
function TileLabel(props: { drop: RecordedDrop | undefined }): React.JSX.Element | null {
  const { drop } = props
  if (drop === undefined || drop.priceState === undefined) return null

  const entered = drop.priceState === 'entered'
  return (
    <View
      role="img"
      aria-label={entered ? '가격 입력됨' : '기록 안함'}
      // 기록 안함은 강조색을 쓰지 않는다. 둘 다 강조색이면 어두운 테마에서 두 알약이 같은 얼굴이 된다
      className={`absolute -bottom-1.5 h-[15px] max-w-full justify-center rounded-full px-1.5 ${entered ? 'bg-primary' : 'bg-surface-2'}`}
    >
      <Text
        numberOfLines={1}
        className={`text-9 font-bold leading-none ${entered ? 'text-on-primary' : 'text-text-muted'}`}
        style={entered ? TABULAR_NUMS : undefined}
      >
        {entered ? formatMesoCompact(dropPayoutMeso(drop)) : '기록 안함'}
      </Text>
    </View>
  )
}

/** 아이템 그림 한 칸. 반지 결과면 그림 위쪽에 레벨 배지가 선다 */
function ItemThumb(props: { itemKey: string | null; level?: number }): React.JSX.Element {
  const url = dropItemIconOf(props.itemKey)
  return (
    <View className="h-9 w-9">
      {url !== null ? (
        <img src={imageUri(url)} alt="" className="h-9 w-9" style={{ objectFit: 'contain' }} />
      ) : (
        <View className="h-9 w-9 rounded-lg bg-surface-2" aria-hidden />
      )}
      {props.level !== undefined && (
        <View testID="drop-tile-ring-level" className="absolute -right-1 -top-1 rounded-full bg-primary px-1 py-px">
          <Text className="text-9 font-bold leading-none text-on-primary">lv{props.level}</Text>
        </View>
      )}
    </View>
  )
}

/**
 * 고정 보상 그림 하나와 그 아래 가운데의 `N개` 배지. 읽기 전용이라 버튼이 아니다
 * @example <FixedDropIcon icon={{ imageKey: null, itemKey: 'distorted_desire_crystal', count: 5 }} />
 */
export function FixedDropIcon(props: { icon: FixedDropIconSpec }): React.JSX.Element {
  const { icon } = props
  const url = icon.imageKey !== null ? appImage(icon.imageKey) : dropItemIconOf(icon.itemKey)
  const name = dropItemNameOf(icon.itemKey, icon.itemKey)
  return (
    <View className="h-8 w-8">
      {url !== null ? (
        <img src={imageUri(url)} alt={name} className="h-8 w-8" style={{ objectFit: 'contain' }} />
      ) : (
        <View className="h-8 w-8 rounded-md bg-surface-2" role="img" aria-label={name} />
      )}
      {/* 왼쪽 · 오른쪽을 함께 정해 그림보다 넓은 자리를 준다. 한쪽만 정하면 배지 폭이 그림 폭으로 묶여 긴 수가 두 줄로 나뉜다 */}
      <View testID="fixed-drop-count" className="absolute -bottom-1 -left-4 -right-4 items-center">
        <View className="rounded-full bg-primary px-1 py-px">
          <Text numberOfLines={1} className="text-9 font-bold leading-none text-on-primary" style={TABULAR_NUMS}>
            {icon.count}개
          </Text>
        </View>
      </View>
    </View>
  )
}

/**
 * 드롭 분류 한 줄의 머리. 분류 아이콘 칸과 라벨이다
 * @example <DropCategoryHeader category="consumable" />
 */
export function DropCategoryHeader(props: { category: DropTileCategory }): React.JSX.Element {
  const { label, Icon } = CATEGORY_META[props.category]
  return (
    <View className="mb-2 flex-row items-center gap-2">
      <View className="h-6 w-6 items-center justify-center rounded-lg bg-third-tint">
        <Icon className="h-3.5 w-3.5 text-third-ink" aria-hidden />
      </View>
      <Text className="text-xs font-bold text-text-muted">{label}</Text>
    </View>
  )
}

/**
 * 드롭 후보 타일 하나. 고른 것은 강조색 바탕이고, 상자는 결과를 고르기 전까지 물음표 표식이 서며 결과를 고르면 그 아이템이 선다
 * @example <DropTile candidate={candidate} drop={findNormalDrop(selected, candidate.key)} onPress={() => toggle(candidate)} />
 */
export function DropTile(props: { candidate: DropCandidate; drop: RecordedDrop | undefined; onPress: () => void }): React.JSX.Element {
  const { candidate, drop } = props
  const pickedColor = pickedTileColor(useThemeAppearance().definition)
  const box = isBoxItem(candidate.key)
  const on = drop !== undefined
  // 상자 타일에는 나온 내용물이 선다
  const displayName = box && drop !== undefined ? dropItemNameOf(drop.itemKey, drop.itemName) : candidate.name
  const thumbKey = box && drop !== undefined ? drop.itemKey : candidate.key
  return (
    <Pressable
      role="button"
      aria-label={displayName}
      aria-selected={on}
      onPress={props.onPress}
      className={`w-[72px] items-center gap-1 rounded-[10px] p-2 pt-4${on ? '' : ' bg-card-inset'}`}
      style={on ? { backgroundColor: pickedColor } : undefined}
    >
      {/* 바깥 상자가 타일 여백을 되먹어 금액 알약이 68 폭을 쓴다 */}
      <View className="-mx-1.5 items-center">
        <ItemThumb itemKey={thumbKey} level={box ? drop?.ringLevel : undefined} />
        {/* 열어 봐야 무엇이 나오는지 아는 상자다. 결과를 고르면 그 아이템 그림이 서므로 사라진다 */}
        {box && drop === undefined && (
          <View
            testID={`drop-tile-box-mark-${candidate.key}`}
            aria-hidden
            className="absolute -bottom-[5px] -right-[5px] h-4 w-4 items-center justify-center rounded-full bg-primary-tint"
          >
            <QuestionMarkIcon className="h-2 w-2 text-primary-ink" aria-hidden />
          </View>
        )}
        <TileLabel drop={drop} />
      </View>
      <View className="h-8 w-full items-center justify-center">
        <Text numberOfLines={2} className={`text-center text-10 leading-tight text-text${on ? ' font-bold' : ''}`}>
          {displayName}
        </Text>
      </View>
    </Pressable>
  )
}

/**
 * 기록 뒤에 값을 매길지 묻는 확인 줄. 고른 것이 없으면 서지 않는다. 남은 미입력이 있으면 단추가 `가격 입력`, 다 정했으면 `가격 수정` 이다
 * @example <DropPricePrompt drops={selected} onPress={openPriceCard} />
 */
export function DropPricePrompt(props: { drops: readonly RecordedDrop[]; onPress: () => void }): React.JSX.Element | null {
  const prompt = dropPromptOf([...props.drops])
  if (prompt === null) return null
  const unpriced = props.drops.some((drop) => drop.priceState === undefined)
  return (
    // 시트 바닥 줄과 같은 층이라 그림자 없이 평평하다
    <View testID="drop-price-prompt" className="mb-2.5 flex-row items-center gap-2 rounded-[14px] bg-surface px-3 py-2">
      <View className="min-w-0 flex-1">
        <Text numberOfLines={1} className="text-xs font-semibold leading-tight text-text">
          {prompt.title}
        </Text>
        {prompt.detail !== '' && (
          <Text numberOfLines={1} className="text-xs leading-tight text-text-muted">
            {prompt.detail}
          </Text>
        )}
      </View>
      <Pressable role="button" onPress={props.onPress} className="shrink-0 rounded-full bg-primary px-3 py-1.5">
        <Text className="text-xs font-semibold text-on-primary">{unpriced ? '가격 입력' : '가격 수정'}</Text>
      </Pressable>
    </View>
  )
}

/** 드롭 연출 토글. 시트 머리의 작은 줄이라 `sm` 이다 */
function EffectToggle(props: { on: boolean; onToggle: () => void }): React.JSX.Element {
  return (
    <Switch size="sm" on={props.on} label="드롭 연출" onToggle={props.onToggle} className="ml-auto gap-1.5">
      <Text className="text-xs text-text-muted">드롭 연출</Text>
    </Switch>
  )
}

export function BossDropSheet(props: BossDropSheetProps): React.JSX.Element {
  const nowMs = useSceneNow()
  const [selected, setSelected] = useState<RecordedDrop[]>(props.initialDrops)
  // 표시할 난이도. 저장 키는 늘 행 난이도라 이 값은 표시 · 거르기에만 쓴다
  const [selectedDifficulty, setSelectedDifficulty] = useState<BossDifficulty>(props.difficulty)
  const tiles = dropTilesOf(props.bossKey, selectedDifficulty, props.periodKey, new Date(nowMs))
  const difficultyOptions = dropDifficultyOptionsOf(props.bossKey, props.difficulty)
  const [activeBox, setActiveBox] = useState<{ key: string; name: string; category: SelectableDropCategory } | null>(() => {
    if (props.openBox === undefined) return null
    const { key } = props.openBox
    const category = tiles.categories.find((group) => group.candidates.some((candidate) => candidate.key === key))?.category ?? 'consumable'
    return { key, name: dropItemNameOf(key, key), category }
  })
  const [boxPick, setBoxPick] = useState<BoxPick>(props.openBox?.pick ?? NO_BOX_PICK)
  const [effect, setEffect] = useState<{ itemKey: string } | null>(null)
  const [effectEnabled, setEffectEnabled] = useState(props.effectEnabled ?? true)

  function selectDifficulty(next: BossDifficulty): void {
    if (next === selectedDifficulty) return
    setSelected((prev) => keepObtainableDrops(prev, props.bossKey, next, props.periodKey))
    setSelectedDifficulty(next)
  }

  function toggleNormal(candidate: DropCandidate): void {
    const isAdding = findNormalDropIn(selected, candidate.key) === undefined
    setSelected((prev) => toggleNormalDrop(prev, candidate))
    if (isAdding && effectEnabled && isValuableDropItem(candidate.key)) setEffect({ itemKey: candidate.key })
  }

  function applyBoxResult(box: { key: string; name: string }, category: DropCategory, itemKey: string, ringLevel?: number): void {
    setSelected((prev) => withBoxResult(prev, box, category, itemKey, ringLevel))
    setActiveBox(null)
    if (effectEnabled && isValuableDropItem(itemKey)) setEffect({ itemKey })
  }

  function handleTileTap(candidate: DropCandidate): void {
    if (!isBoxItem(candidate.key)) {
      toggleNormal(candidate)
      return
    }
    // 결과가 정해진 상자를 다시 누르면 고르기를 열지 않고 결과를 지운다
    if (findBoxDropIn(selected, candidate.key) !== undefined) {
      setSelected((prev) => withoutBoxResult(prev, candidate.key))
      return
    }
    setBoxPick(NO_BOX_PICK)
    setActiveBox({ key: candidate.key, name: candidate.name, category: candidate.category })
  }

  const bossName = bossNameOf(props.bossKey, props.bossKey)
  const header = (
    <View>
      <View className="flex-row items-center gap-2 pb-1 pt-1">
        <Text className="text-base font-bold text-text">{bossName}</Text>
        <EffectToggle on={effectEnabled} onToggle={() => setEffectEnabled(!effectEnabled)} />
      </View>
      <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1.5 pb-3">
        <Text className="text-xs text-text-muted">획득한 아이템을 선택하세요</Text>
        <View className="ml-auto">
          {props.isComplete ? (
            <Badge variant={props.difficulty}>{DIFFICULTY_NAME[props.difficulty]}</Badge>
          ) : (
            <DifficultyExpander label={bossName} difficulties={difficultyOptions} value={selectedDifficulty} onChange={selectDifficulty} align="end" />
          )}
        </View>
      </View>
    </View>
  )

  const footer = (
    // 다른 시트의 바닥 줄처럼 구분선이 없다. 확인 줄이 테두리 없는 카드라 그것이 내용과 가른다
    <View>
      {props.pricing !== undefined && <DropPricePrompt drops={selected} onPress={noop} />}
      <SheetActionButton
        label={`추가 완료${selected.length > 0 ? ` · ${selected.length}개` : ''}`}
        onPress={() => {
          props.onSave(selected)
          props.onClose()
        }}
      />
    </View>
  )

  return (
    <>
      <BottomSheet
        onClose={props.onClose}
        testId="boss-drop-sheet"
        label="드롭 아이템 기록"
        footer={
          activeBox === null ? (
            footer
          ) : (
            <BoxConfirmButton
              boxKey={activeBox.key}
              pick={boxPick}
              onConfirm={(itemKey, ringLevel) => applyBoxResult(activeBox, activeBox.category, itemKey, ringLevel)}
            />
          )
        }
        header={activeBox === null ? header : undefined}
      >
        {activeBox !== null ? (
          <BoxDrillDown boxKey={activeBox.key} boxName={activeBox.name} pick={boxPick} onPick={setBoxPick} onBack={() => setActiveBox(null)} />
        ) : tiles.isEmpty ? (
          <View className="px-4 pb-4">
            <EmptyState
              icon={PackageOpenIcon}
              title="이 보스의 드롭 데이터가 아직 없습니다"
              description="드롭 목록이 준비되면 여기에서 바로 입력할 수 있습니다"
            />
          </View>
        ) : (
          <View>
            {tiles.categories.map(({ category, candidates }) => (
              <View key={category} className="px-4 pb-3">
                <DropCategoryHeader category={category} />
                {/* 한 줄로 굴린다. 분류마다 몇 개인지가 시트 높이를 정하지 않게 하려는 것이다 */}
                <DropTileRow testID={`drop-tile-row-${category}`}>
                  {candidates.map((candidate) => (
                    <DropTile
                      key={candidate.key}
                      candidate={candidate}
                      drop={isBoxItem(candidate.key) ? findBoxDropIn(selected, candidate.key) : findNormalDropIn(selected, candidate.key)}
                      onPress={() => handleTileTap(candidate)}
                    />
                  ))}
                </DropTileRow>
              </View>
            ))}

            {tiles.fixedGroups.length > 0 && (
              <View className="px-4 pb-3">
                <DropCategoryHeader category="fixed" />
                {/* 고정 드롭은 난이도마다 값이 달라 난이도별 칸으로 읽기 전용 표시한다. 1 · 2 · 4개는 한 줄에 둘, 3개는 마지막이 전폭이다 */}
                <View className="flex-row flex-wrap rounded-[14px] bg-surface p-1">
                  {tiles.fixedGroups.map((group, index) => (
                    <View
                      key={group.difficulty}
                      className={
                        tiles.fixedGroups.length === 1 || (tiles.fixedGroups.length === 3 && index === 2) ? 'w-full p-0.5' : 'w-1/2 p-0.5'
                      }
                    >
                      {/* 난이도 배지는 자리를 먹지 않고 좌상단에 얹혀서, 드롭 목록이 칸 전체 폭에서 가운데로 선다 */}
                      <View testID={`fixed-drop-row-${group.difficulty}`} className="rounded-[10px] bg-card-inset px-2 py-4">
                        <View testID={`fixed-drop-badge-${group.difficulty}`} className="absolute left-2 top-2">
                          <Badge variant={group.difficulty}>{DIFFICULTY_NAME[group.difficulty]}</Badge>
                        </View>
                        <View
                          testID={`fixed-drop-items-${group.difficulty}`}
                          className="flex-row flex-wrap items-center justify-center gap-x-2 gap-y-2.5"
                        >
                          {group.items.flatMap((item) =>
                            getFixedDropIcons(item).map((icon, i) => <FixedDropIcon key={`${item.key}-${icon.imageKey ?? 'item'}-${i}`} icon={icon} />),
                          )}
                        </View>
                      </View>
                    </View>
                  ))}
                </View>
              </View>
            )}
          </View>
        )}
      </BottomSheet>

      {effect !== null && <DropEffectOverlay itemKey={effect.itemKey} onClose={() => setEffect(null)} />}
    </>
  )
}

/** 상자 결과 고르기의 바닥 줄 단추. 고른 것이 모자라면 꺼져 있다 */
function BoxConfirmButton(props: { boxKey: string; pick: BoxPick; onConfirm: (itemKey: string, ringLevel?: number) => void }): React.JSX.Element {
  const { canConfirm, needsLevel } = boxPickStatus(props.boxKey, props.pick)
  return (
    <SheetActionButton
      label="이 결과로 기록"
      disabled={!canConfirm}
      onPress={() => {
        if (props.pick.item !== null) props.onConfirm(props.pick.item, needsLevel ? (props.pick.level ?? undefined) : undefined)
      }}
    />
  )
}

/** 상자 결과 고르기. 반지 상자는 반지와 등급 두 축이고 칠흑 장신구 상자는 한 축이다 */
function BoxDrillDown(props: { boxKey: string; boxName: string; pick: BoxPick; onPick: (pick: BoxPick) => void; onBack: () => void }): React.JSX.Element {
  const pickedColor = pickedTileColor(useThemeAppearance().definition)
  const ring = getRingBoxContents(props.boxKey)
  const accessory = ring === null ? getAccessoryBoxContents(props.boxKey) : null
  const { pick } = props
  const { levelDisabled } = boxPickStatus(props.boxKey, pick)

  return (
    <View>
      <View className="flex-row items-center gap-2 px-4 pb-3 pt-1">
        <Pressable role="button" onPress={props.onBack} aria-label="뒤로">
          <ChevronLeftIcon className="h-6 w-6 text-text" aria-hidden />
        </Pressable>
        <Text className="text-base font-bold text-text">{props.boxName}</Text>
      </View>

      {/* 반지 종류를 먼저 고른다. 카드 하나 안에 칸이 한 줄에 넷이다 */}
      <View className="px-4 pb-3">
        <Text className="mb-2 text-xs font-bold text-text-muted">{ring !== null ? '반지' : '장신구'}</Text>
        <View className="flex-row flex-wrap rounded-[14px] bg-surface p-1">
          {(ring?.rings ?? accessory ?? []).map((entry) => {
            const on = pick.item === entry.key
            return (
              <View key={entry.key} className="w-1/4 p-0.5">
                <Pressable
                  role="button"
                  aria-label={entry.name}
                  aria-selected={on}
                  onPress={() => props.onPick({ ...pick, item: entry.key })}
                  className={`w-full items-center gap-1 rounded-[10px] px-1 pb-2 pt-3${on ? '' : ' bg-card-inset'}`}
                  style={on ? { backgroundColor: pickedColor } : undefined}
                >
                  <ItemThumb itemKey={entry.key} />
                  <View className="h-8 w-full items-center justify-center">
                    <Text numberOfLines={2} className={`text-center text-10 leading-tight text-text${on ? ' font-bold' : ''}`}>
                      {entry.name}
                    </Text>
                  </View>
                </Pressable>
              </View>
            )
          })}
        </View>
      </View>

      {/* 그다음 등급. 늘 보이되 연마석을 고르면 꺼진다 */}
      {ring !== null && (
        <View className="px-4 pb-3">
          <Text className="mb-2 text-xs font-bold text-text-muted">등급</Text>
          {/* 반지 칸과 같은 짜임이다. 고르기 전에는 아무것도 골라져 있지 않아야 해서 세그먼트를 쓰지 않는다 */}
          <View className={`flex-row rounded-[14px] bg-surface p-1${levelDisabled ? ' opacity-40' : ''}`}>
            {ring.levels.map((level) => {
              const on = !levelDisabled && pick.level === level
              return (
                <View key={level} className="flex-1 p-0.5">
                  <Pressable
                    role="button"
                    aria-label={`${level}레벨`}
                    aria-selected={on}
                    disabled={levelDisabled}
                    onPress={() => props.onPick({ ...pick, level })}
                    className={`h-10 items-center justify-center rounded-[10px]${on ? '' : ' bg-card-inset'}`}
                    style={on ? { backgroundColor: pickedColor } : undefined}
                  >
                    <Text className={`text-sm text-text${on ? ' font-semibold' : ''}`}>{level}레벨</Text>
                  </Pressable>
                </View>
              )
            })}
          </View>
        </View>
      )}
    </View>
  )
}
