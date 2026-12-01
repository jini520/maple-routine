/**
 * 보스 드롭 기록 시트.
 *
 * 시트 껍데기는 `components/organisms/BottomSheet` 가 이미 소유한다. 이 파일이 갖는 것은
 * 무엇을 고르게 할 것인가다. 난이도 필터, 장비·소비 타일, 읽기 전용 고정 드롭, 상자 드릴다운,
 * 그리고 기록 직후의 가격 물음.
 */
import { SheetActionButton } from '../../components/organisms/BottomSheet/SheetActionButton'
import type { FeesValue, ShareValue } from '../../components/organisms/InputCard/InputCard'
import { dropFeeFields, dropFeeSeeds } from '@maple-routine/core/features/boss-profit/drop-fees'
import { autoFeeFrom, useMvpGradeContext } from '@maple-routine/core/features/mvp-grade/store'
import { periodStartDateKey } from '@maple-routine/core/lib/boss/boss-profit-period'
import { useEffect, useState } from 'react'
import { Image, Pressable, View } from 'react-native'

import {
  dropTileKey,
  getAccessoryBoxContents,
  getBossDifficulties,
  getBossDropCandidates,
  getBossFixedDrops,
  getObtainableTileKeys,
  getRingBoxContents,
  isBoxItem,
} from '@maple-routine/core/lib/boss/boss-drops'
import { useDropEffectStore } from '@maple-routine/core/features/drop-effect/store'
import { holdReviewRequest } from '@maple-routine/core/features/app-review/request'
import { getFixedDropIcons, type FixedDropIconSpec } from '@maple-routine/core/lib/drop/fixed-drops'
import { appImage, dropItemIconOf } from '@maple-routine/core/lib/assets/asset-lookup'
import { dropItemNameOf, isValuableDropItem } from '@maple-routine/core/lib/drop/drop-items'
import { dropPromptOf } from '@maple-routine/core/lib/drop/drop-prompt'
import { confirmLabels } from '@maple-routine/core/lib/drop/price-card-labels'
import { cardPayoutMeso, dropPayoutMeso, dropShareFieldsOf, formatMesoCompact } from '@maple-routine/core/lib/drop/drop-price'
import { bossNameOf, getMaxPartySize } from '@maple-routine/core/lib/boss/bosses'
import { BOSS_DIFFICULTIES, type BossDifficulty } from '@maple-routine/core/types'
import type { DropCandidate, DropCategory, RecordedDrop, SelectableDropCategory } from '@maple-routine/core/types/drops'

import {
  Badge,
  ChevronLeftIcon,
  FlaskConicalIcon,
  PackageOpenIcon,
  PinIcon,
  QuestionMarkIcon,
  SwordIcon,
  Switch,
  Text,
} from '../../components/atoms'
import { DifficultyExpander } from '../../components/molecules/DifficultyExpander/DifficultyExpander'
import { EmptyState } from '../../components/molecules/EmptyState/EmptyState'
import { BottomSheet } from '../../components/organisms/BottomSheet/BottomSheet'
import { DropEffectOverlay } from '../../components/organisms/DropEffectOverlay/DropEffectOverlay'
import { TABULAR_NUMS } from '../../constants/style/text-styles'
import { DIFFICULTY_NAME } from '@maple-routine/core/constants/domain/boss-difficulty'
import { MESO_QUICK_ADDS } from '@maple-routine/core/constants/domain/meso-quick-adds'
import { closeInputCard, openInputCard } from '@maple-routine/core/features/input-card/store'
import { mesoTextOf, mesoValueOf } from '@maple-routine/core/lib/meso-input/meso-pad'
import { useThemeAppearance } from '../../theme/context'
import { DropTileRow } from './DropTileRow'
import { pickedTileColor } from './drop-tile-row'

// 선택 가능한 카테고리(장비·소비)의 라벨과 아이콘(노란 점 대신 아이콘). 고정은
// 읽기 전용 별도 섹션이라 여기 없다.
const CATEGORY_META: Record<
  SelectableDropCategory,
  { label: string; Icon: React.ComponentType<{ className?: string; 'aria-hidden'?: boolean }> }
> = {
  equipment: { label: '장비', Icon: SwordIcon },
  consumable: { label: '소비', Icon: FlaskConicalIcon },
}
// 값나가는 장비를 소비보다 먼저 노출한다.
const DISPLAY_ORDER: SelectableDropCategory[] = ['equipment', 'consumable']

interface BossDropSheetProps {
  /** 보스 key. 드롭 표를 찾고, 머리의 이름은 보스 표에서 찾는다. */
  bossKey: string
  // 수익 리스트 행의 난이도. 미완료면 시트 안 난이도 토글의 기본값, 완료면 그 난이도만 표시한다.
  difficulty: BossDifficulty
  /** 그 행의 기간. 그 기간에 나오는 아이템과 고정 보상만 선다. */
  periodKey: string
  // 완료 여부(수익 리스트 행 기준). true면 난이도 토글 없이 완료 난이도만 표시, false면 토글 노출.
  isComplete: boolean
  initialDrops: RecordedDrop[]
  onSave: (drops: RecordedDrop[]) => void
  onClose: () => void
  /**
   * 이 시트 안에서 가격까지 매길 수 있게 할지. 넘기지 않으면 기록 직후의 확인 줄도 타일의
   * 수익 배지도 뜨지 않는다. 가격 개념이 없는 호출부에 누를 수 없는 표식을 만들지 않는다.
   */
  pricing?: { defaultShare: ShareValue; characterName: string; ocid: string }
}

/**
 * 타일이 자기 상태를 말하는 알약. 그림 아래를 덮는다.
 *
 * 정한 것에만 붙는다. 값을 매겼으면 **내 몫이 얼마인지**, 기록 안함이면 **그 결정**을 적는다.
 * 아직 안 정한 것은 비어 있고, 그 빈 자리가 곧 `남았다` 는 말이다.
 *
 * **판매 총액이 아니라 `dropPayoutMeso` 다.** 총액을 적으면 같은 드롭이 보스 수익 화면과 다른
 * 수를 말한다. 100억에 팔고 4인이 나눴으면 여기가 `100억`, 그 화면이 `25억` 이었다.
 *
 * 그림 위에 겹치는 것은 게임 인벤토리가 수량을 얹는 자리와 같아서 낯익다. 폭은 글자만큼이다.
 * 못박으면 `1억` 에는 빈자리가 남고 긴 금액은 넘친다.
 */
function TileLabel(props: { drop: RecordedDrop | undefined }): React.JSX.Element | null {
  const { drop } = props
  if (drop === undefined || drop.priceState === undefined) return null

  const 값 = drop.priceState === 'entered'
  return (
    <View
      role="img"
      aria-label={값 ? '가격 입력됨' : '기록 안함'}
      /*
        기록 안함은 **강조색을 안 쓴다**. 둘 다 강조색이면 어두운 테마에서 두 알약이 같은 얼굴이
        된다(실기 화면에서 잡았다). 값을 매긴 것만 색을 갖고, 안 매기기로 한 것은 조용한 칩이다.
      */
      className={`absolute -bottom-1.5 h-[15px] max-w-full justify-center rounded-full px-1.5 ${
        값 ? 'bg-primary' : 'bg-surface-2'
      }`}
    >
      <Text
        numberOfLines={1}
        className={`text-9 font-bold leading-none ${값 ? 'text-on-primary' : 'text-text-muted'}`}
        style={값 ? TABULAR_NUMS : undefined}
      >
        {값 ? formatMesoCompact(dropPayoutMeso(drop)) : '기록 안함'}
      </Text>
    </View>
  )
}

/** 한 연쇄 안에서 매긴 값. 상태가 갈아 끼워져도 이전으로 돌아가면 이 값이 보인다. */
interface PriceEdit {
  meso: number
  share: ShareValue
  fees?: FeesValue
}

function ItemThumb(props: { itemKey: string | null; level?: number }): React.JSX.Element {
  const url = dropItemIconOf(props.itemKey)
  return (
    <View className="h-9 w-9">
      {url !== null ? (
        <Image source={url} resizeMode="contain" className="h-9 w-9" />
      ) : (
        <View className="h-9 w-9 rounded-lg bg-surface-2" aria-hidden />
      )}
      {/* 그림 **위쪽**이다. 아래는 금액 띠가 덮는다. */}
      {props.level !== undefined && (
        <View className="absolute -right-1 -top-1 rounded-full bg-primary px-1 py-px">
          <Text className="text-9 font-bold leading-none text-on-primary">lv{props.level}</Text>
        </View>
      )}
    </View>
  )
}

// 고정 드롭 아이콘 하나(일반 아이템 1개 또는 솔 에르다 단위 1개). 읽기 전용 표시라 버튼이
// 아니다. 수량은 이미지 우측 하단 배지(`N개`)로 표시한다.
function FixedDropIcon(props: { icon: FixedDropIconSpec }): React.JSX.Element {
  const { icon } = props
  const url = icon.imageKey !== null ? appImage(icon.imageKey) : dropItemIconOf(icon.itemKey)
  const name = dropItemNameOf(icon.itemKey, icon.itemKey)
  return (
    <View className="h-8 w-8">
      {url !== null ? (
        <Image source={url} accessibilityLabel={name} resizeMode="contain" className="h-8 w-8" />
      ) : (
        <View className="h-8 w-8 rounded-md bg-surface-2" role="img" aria-label={name} />
      )}
      <View className="absolute -bottom-1 -right-1 rounded-full bg-primary px-1 py-px">
        <Text className="text-9 font-bold leading-none text-on-primary" style={TABULAR_NUMS}>
          {icon.count}개
        </Text>
      </View>
    </View>
  )
}

// 드롭 연출 토글. 활성(ON) = 연출을 표시한다. 라벨이 긍정형이라 스토어의 positive 모델
// (enabled)을 반전 없이 그대로 그린다. 부정형 라벨은 토글과 겹쳐 이중 부정이 된다. 값은 전역
// 스토어라 시트 밖에서도 공유·영구 저장된다.
//
// 크기가 `sm` 인 것은 여기가 시트 머리의 작은 줄이라 그 줄의 글자와 키가 맞아야 해서다.
function EffectToggle(props: { on: boolean; onToggle: () => void }): React.JSX.Element {
  return (
    <Switch size="sm"
      on={props.on}
      label="드롭 연출"
      onToggle={props.onToggle}
      className="ml-auto gap-1.5"
    >
      <Text className="text-xs text-text-muted">드롭 연출</Text>
    </Switch>
  )
}

export function BossDropSheet(props: BossDropSheetProps): React.JSX.Element {
  const [selected, setSelected] = useState<RecordedDrop[]>(props.initialDrops)
  const gradeContext = useMvpGradeContext()
  // 표시할 난이도. 기본값은 행 난이도(props.difficulty). 완료면 고정, 미완료면 토글로 변경한다.
  // 저장 키는 항상 행 난이도(display-only 필터)라 이 값은 표시·필터에만 쓴다.
  const [selectedDifficulty, setSelectedDifficulty] = useState<BossDifficulty>(props.difficulty)
  const [activeBox, setActiveBox] = useState<{ key: string; name: string; category: SelectableDropCategory } | null>(
    null,
  )
  // 상자 결과 고르기 화면에서 고른 것. 확인 버튼이 시트 바닥 줄에 서서 시트가 쥔다.
  const [boxPick, setBoxPick] = useState<BoxPick>(NO_BOX_PICK)
  const pickedColor = pickedTileColor(useThemeAppearance().definition)
  // 고가 아이템을 새로 추가하면 전체화면 연출을 띄운다. 표시 여부는 전역 토글.
  const [effect, setEffect] = useState<{ itemKey: string } | null>(null)
  const effectEnabled = useDropEffectStore((state) => state.enabled)
  const setEffectEnabled = useDropEffectStore((state) => state.setEnabled)
  // 연출 위에 리뷰 팝업이 뜨면 연출을 가린다. 연출이 닫히거나 시트가 닫힐 때 푼다.
  const isEffectShown = effect !== null
  useEffect(() => (isEffectShown ? holdReviewRequest() : undefined), [isEffectShown])

  // 난이도별 표시: 장비·소비는 아이템 key 로 통합된 후보에서 현재 난이도만 필터, 고정은 현재
  // 난이도 그룹만. 통합 후보는 등장 난이도(difficulties)를 담고 있어 그대로 필터에 쓴다.
  // 패치가 기간 첫날 안에서 적용되는 날이 있어 시계를 넘긴다. 09-17 패치는 오전 10시다.
  const now = new Date()
  const allCandidates = getBossDropCandidates(props.bossKey, props.periodKey, now)
  const allFixedGroups = getBossFixedDrops(props.bossKey, props.periodKey, now)
  // 난이도 토글 후보 = 드롭 테이블에 있는 난이도 + 행 난이도(테이블에 없어도 기본값은 항상 노출).
  const tableDifficulties = getBossDifficulties(props.bossKey)
  const difficultyOptions = BOSS_DIFFICULTIES.filter(
    (difficulty) => tableDifficulties.includes(difficulty) || difficulty === props.difficulty,
  )

  const candidates = allCandidates.filter((candidate) => candidate.difficulties.includes(selectedDifficulty))
  const fixedGroups = allFixedGroups.filter((group) => group.difficulty === selectedDifficulty)
  const byCategory = new Map<SelectableDropCategory, DropCandidate[]>()
  for (const candidate of candidates) {
    const list = byCategory.get(candidate.category) ?? []
    list.push(candidate)
    byCategory.set(candidate.category, list)
  }
  const isEmpty = candidates.length === 0 && fixedGroups.length === 0

  // 드롭 결과 하나가 이 후보(일반 아이템/상자)와 일치하는지. 아이템 key 로 맞춘다.
  function isNormalDropOf(drop: RecordedDrop, key: string): boolean {
    return drop.itemKey === key && drop.boxOrigin === undefined
  }
  function findNormalDrop(key: string): RecordedDrop | undefined {
    return selected.find((drop) => isNormalDropOf(drop, key))
  }
  function findBoxDrop(boxKey: string): RecordedDrop | undefined {
    return selected.find((drop) => drop.boxOrigin !== undefined && drop.boxOriginKey === boxKey)
  }

  // 난이도 변경(미완료 전용). 이미 선택된 드롭 중 새 난이도에 존재하는 것만 유지하고 나머지는
  // 초기화한다. 상자 결과는 상자가 새 난이도 후보에 있으면 유지(타일 기준이 상자 key 라).
  // 타일 key 가 없는 옛 기록은 판정하지 않고 남긴다. 못 찾은 것이 못 먹은 것은 아니다.
  function selectDifficulty(next: BossDifficulty): void {
    if (next === selectedDifficulty) return
    const availableTileKeys = getObtainableTileKeys(props.bossKey, next, props.periodKey)
    setSelected((prev) =>
      prev.filter((drop) => {
        const tileKey = dropTileKey(drop)
        return tileKey === null || availableTileKeys.has(tileKey)
      }),
    )
    setSelectedDifficulty(next)
  }

  function toggleNormal(candidate: DropCandidate): void {
    const isAdding = findNormalDrop(candidate.key) === undefined
    const added: RecordedDrop = {
      // 새로 고른 드롭이다. 저장이 그 자리에서 식별자를 만든다.
      dropRecordId: null,
      category: candidate.category,
      itemKey: candidate.key,
      itemName: candidate.name,
      quantity: 1,
    }
    setSelected((prev) => {
      if (!isAdding) {
        return prev.filter((drop) => !isNormalDropOf(drop, candidate.key))
      }
      return [...prev, added]
    })
    if (isAdding && effectEnabled && isValuableDropItem(candidate.key)) {
      setEffect({ itemKey: candidate.key })
    }
  }

  function applyBoxResult(
    box: { key: string; name: string },
    category: DropCategory,
    itemKey: string,
    ringLevel?: number,
  ): void {
    const added: RecordedDrop = {
      dropRecordId: null,
      category,
      itemKey,
      itemName: dropItemNameOf(itemKey, itemKey),
      boxOriginKey: box.key,
      boxOrigin: box.name,
      ringLevel,
      quantity: 1,
    }
    setSelected((prev) => [...prev.filter((drop) => !(drop.boxOrigin !== undefined && drop.boxOriginKey === box.key)), added])
    setActiveBox(null)
    if (effectEnabled && isValuableDropItem(itemKey)) {
      setEffect({ itemKey })
    }
  }
  function removeBoxResult(boxKey: string): void {
    setSelected((prev) => prev.filter((drop) => !(drop.boxOrigin !== undefined && drop.boxOriginKey === boxKey)))
  }

  /**
   * 가격 필드만 갈아 끼우는 수정. 객체 정체(===)로 찾는다. 같은 보스에 같은 아이템을 두 개 먹은
   * 경우를 기록이 구분하지 않으므로 이름으로 찾으면 둘 다 바뀐다.
   */
  function applyPrice(target: RecordedDrop, patch: Partial<RecordedDrop>): void {
    setSelected((prev) => prev.map((drop) => (drop === target ? { ...drop, ...patch } : drop)))
  }

  /**
   * 가격 카드를 연다. `items` 는 이 연쇄가 도는 전부이고 `index` 는 지금 자리다.
   *
   * 앞뒤로 오갈 수 있어야 해서 남은 것을 잘라 나가지 않고 **자리 번호**로 돈다. `edits` 는 이
   * 연쇄 안에서 매긴 값이다. `applyPrice` 는 상태를 갈아 끼우지만 `items` 가 든 것은 열 때의
   * 모습이라, 이것이 없으면 이전으로 돌아갔을 때 방금 매긴 값이 안 보인다.
   *
   * 자리를 벗어나면 닫는다. 확인은 카드가 스스로 닫지만 기록 안함은 안 닫아서, 마지막 건을
   * 그것으로 끝내면 빈 카드가 남는다.
   */
  function openPriceCard(items: RecordedDrop[], index: number, edits = new Map<number, PriceEdit>()): void {
    const target = items[index]
    if (target === undefined || props.pricing === undefined) {
      closeInputCard()
      return
    }
    const { defaultShare, characterName, ocid } = props.pricing
    const edit = edits.get(index)
    const 마지막 = index === items.length - 1
    /** 값이 매겨질 개수. 지금 칸이 빈 채로 끝나는 경우와 채워 끝나는 경우가 다르다. */
    const 매긴것 = items.filter(
      (drop, at) => at !== index && (edits.has(at) || drop.priceState === 'entered'),
    ).length
    const 지금매김 = edit !== undefined || target.priceState === 'entered'

    /** 값을 쓰고 자리를 옮긴다. 빈 칸이나 0 이면 아무것도 안 쓴다. 0메소는 매긴 것이 아니다. */
    function move(to: number, next: string, share?: ShareValue, fees?: FeesValue): void {
      const 다음편집 = new Map(edits)
      const meso = next === '' ? 0 : mesoValueOf(next)
      if (meso > 0) {
        const 비율 = share ?? defaultShare
        applyPrice(target, {
          priceState: 'entered',
          priceMeso: meso,
          ...dropShareFieldsOf(비율),
          ...dropFeeFields(fees),
        })
        다음편집.set(index, { meso, share: 비율, fees })
      }
      openPriceCard(items, to, 다음편집)
    }

    const [saleSeed, splitSeed] = dropFeeSeeds(target, edit?.fees)

    openInputCard({
      // 머리가 그 아이템을 말한다. `판매 가격` 이라는 말은 이미 누른 버튼이 했다.
      label: dropItemNameOf(target.itemKey, target.itemName),
      context: `${characterName} · ${bossNameOf(props.bossKey, props.bossKey)}`,
      icon: dropItemIconOf(target.itemKey) ?? 'meso',
      unit: '메소',
      reading: true,
      unitKey: 'dropPrice',
      chips: MESO_QUICK_ADDS,
      value: mesoTextOf(edit?.meso ?? target.priceMeso ?? 0),
      share: {
        label: '분배 비율',
        // 열 때의 자리는 **적힌 방식**이 정한다. 숫자로 되짚으면 비율 33.3% 가 기본 3인으로 열린다.
        mode: edit?.share.mode ?? target.priceSplitMode ?? defaultShare.mode,
        // 인원과 비율은 **칸이 다르다**. 한 칸에서 둘을 뿌리면 비율에서 고친 합이 인원을 덮는다.
        partySize: edit?.share.partySize ?? target.pricePartySize ?? defaultShare.partySize,
        myShare: edit?.share.myShare ?? target.priceMyShare ?? defaultShare.myShare,
        sharesTotal: edit?.share.sharesTotal ?? target.priceShare ?? defaultShare.sharesTotal,
        maxPartySize: getMaxPartySize(props.bossKey, selectedDifficulty),
      },
      fees: {
        // 드롭에는 날짜 칸이 없어 기간 첫날의 등급으로 센다(다시 계산도 같은 날을 본다).
        autoFee: gradeContext === null ? null : autoFeeFrom(gradeContext, ocid, periodStartDateKey(props.periodKey)),
        sale: saleSeed,
        split: splitSeed,
      },
      // 저장 뒤 타일 알약에 적힐 값과 같은 셈이다.
      payout: { label: '받는 금액', of: cardPayoutMeso },
      // 버튼 글자가 **지금 누르면 무슨 일이 나는가**를 말한다. 저장과 다음을 두 버튼으로
      // 두었더니 어느 쪽이 값을 쓰는지가 안 읽혔다(사용자 지적).
      ...confirmLabels({ 하나: items.length === 1, 마지막, 자리: index, 전체: items.length, 매긴것, 지금매김 }),
      exclude: {
        label: '기록 안함',
        onPress: () => {
          applyPrice(target, {
            priceState: 'excluded',
            priceMeso: undefined,
            priceSplitMode: undefined,
            pricePartySize: undefined,
            priceShare: undefined,
            priceMyShare: undefined,
            ...dropFeeFields(undefined),
          })
          const 다음편집 = new Map(edits)
          다음편집.delete(index)
          openPriceCard(items, index + 1, 다음편집)
        },
      },
      prev:
        index > 0
          ? { label: `이전(${index}/${items.length})`, onPress: (next, share, fees) => move(index - 1, next, share, fees) }
          : undefined,
      onConfirm: (next, share, fees) => move(index + 1, next, share, fees),
    })
  }

  /** 아직 값도 기록 안함도 안 정한 것. `가격 입력` 이 여는 차례이고 카드의 확인이 잇는다. */
  const unpriced = selected.filter((drop) => drop.priceState === undefined)
  /** 확인 줄이 할 말. 경우가 다섯이라 `lib/drop/drop-prompt` 가 정한다. */
  const prompt = dropPromptOf(selected)

  function handleTileTap(candidate: DropCandidate): void {
    if (isBoxItem(candidate.key)) {
      // 이미 결과가 지정된 상자를 다시 탭하면 드릴다운을 열지 않고 선택을 제거한다(일반 아이템 토글과 동일).
      if (findBoxDrop(candidate.key) !== undefined) {
        removeBoxResult(candidate.key)
      } else {
        setBoxPick(NO_BOX_PICK)
        setActiveBox({ key: candidate.key, name: candidate.name, category: candidate.category })
      }
    } else {
      toggleNormal(candidate)
    }
  }

  const 드롭머리 = (
    <View>
    <View className="flex-row items-center gap-2 pb-1 pt-1">
      <Text className="text-base font-bold text-text">{bossNameOf(props.bossKey, props.bossKey)}</Text>
      <EffectToggle on={effectEnabled} onToggle={() => void setEffectEnabled(!effectEnabled)} />
    </View>
    <View className="flex-row flex-wrap items-center gap-x-2 gap-y-1.5 pb-3">
      <Text className="text-xs text-text-muted">획득한 아이템을 선택하세요</Text>
      {props.isComplete ? (
        // 완료: 완료된 난이도만 표시(선택 불가). 미완료 토글과 동일하게 오른쪽 끝 정렬.
        <View className="ml-auto">
          <Badge variant={props.difficulty}>
            {DIFFICULTY_NAME[props.difficulty]}
          </Badge>
        </View>
      ) : (
        // 미완료: 고른 난이도 배지 하나가 서고, 누르면 드롭 표의 난이도가 펼쳐진다. 줄 오른쪽 끝이라 왼쪽으로 펼친다.
        <View className="ml-auto">
          <DifficultyExpander
            label={bossNameOf(props.bossKey, props.bossKey)}
            difficulties={difficultyOptions}
            value={selectedDifficulty}
            onChange={selectDifficulty}
            align="end"
          />
        </View>
      )}
    </View>
    </View>
  )

  const 드롭저장줄 = (
    // 다른 시트의 바닥 줄처럼 구분선이 없다. 확인 줄이 테두리 없는 카드라 그것이 내용과 가른다.
    <View>
              {/* 기록 직후 그 아이템 하나에 대해 값을 매길지 묻는다. 흐름은 기록 → 확인 →
                  (입력 →) 복귀 이고 어느 경우든 타일 그리드로 돌아온다. 차단하지 않는다.
                  일반 아이템은 확인창 없이 탭 즉시 기록된다. 기록은 이미 끝났고 이 줄은 그 옆에
                  설 뿐이라 무시하고 다음 아이템을 계속 골라도 된다. */}
              {prompt !== null && props.pricing !== undefined && (
                // **평평하다**(사용자 지정). 시트 바닥에 붙어 있는데 그림자가 있으면 시트 위에 뜬
                // 또 하나의 판으로 읽힌다. 실제로는 아래 저장 줄과 같은 층이다.
                //
                // **고른 것이 있는 한 선다**(사용자 지정). 치우는 버튼을 안 둔다. 치우면 남은
                // 미입력 건으로 돌아갈 길이 시트 안에 없어진다.
                <View
                  testID="drop-price-prompt"
                  className="mb-2.5 flex-row items-center gap-2 rounded-[14px] bg-surface px-3 py-2"
                >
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
                  {/* 다 정했으면 여는 차례가 고른 것 전체다. 남은 것이 없으니 고치러 들어간다. */}
                  <Pressable
                    role="button"
                    onPress={() => openPriceCard(unpriced.length > 0 ? unpriced : selected, 0)}
                    className="shrink-0 rounded-full bg-primary px-3 py-1.5"
                  >
                    <Text className="text-xs font-semibold text-on-primary">
                      {unpriced.length > 0 ? '가격 입력' : '가격 수정'}
                    </Text>
                  </Pressable>
                </View>
              )}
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
        /*
          저장 줄은 **스크롤 밖**이다. 아이템 격자가 길어 낮은 화면에서는 늘 스크롤이 생기는데,
          줄이 내용 끝에 실려 있으면 다 고르고 나서 저장하러 또 내려가야 한다. 상자 드릴다운은
          자기 확인 버튼을 들고 있어 줄을 안 세운다.
        */
        footer={
          activeBox === null ? (
            드롭저장줄
          ) : (
            <BoxConfirmButton
              boxKey={activeBox.key}
              pick={boxPick}
              onConfirm={(itemKey, ringLevel) => applyBoxResult(activeBox, activeBox.category, itemKey, ringLevel)}
            />
          )
        }
        /*
          보스 이름 · 드롭 연출 토글 · `획득한 아이템을 선택하세요` · 난이도 배지까지가 머리다.
          고르는 동안 **무엇의 무슨 난이도를 고르고 있나**가 안 사라져야 한다. 상자 드릴다운은
          자기 제목을 들고 있어 머리를 안 세운다.
        */
        header={activeBox === null ? 드롭머리 : undefined}
      >
        {activeBox === null ? (
          <View>
            {isEmpty ? (
              <View className="px-4 pb-4">
                <EmptyState
                  icon={PackageOpenIcon}
                  title="이 보스의 드롭 데이터가 아직 없습니다"
                  description="드롭 목록이 준비되면 여기에서 바로 입력할 수 있습니다"
                />
              </View>
            ) : (
              <>
                {DISPLAY_ORDER.filter((category) => byCategory.has(category)).map((category) => {
                  const { label, Icon } = CATEGORY_META[category]
                  return (
                    <View key={category} className="px-4 pb-3">
                      <View className="mb-2 flex-row items-center gap-2">
                        <View className="h-6 w-6 items-center justify-center rounded-lg bg-third-tint">
                          <Icon className="h-3.5 w-3.5 text-third-ink" aria-hidden />
                        </View>
                        <Text className="text-xs font-bold text-text-muted">{label}</Text>
                      </View>
                      {/* 한 줄로 굴린다. 계열마다 몇 개인지가 시트 높이를 안 정하게 하려는 것이다. */}
                      <DropTileRow testID={`drop-tile-row-${category}`}>
                        {(byCategory.get(category) ?? []).map((candidate) => {
                          const box = isBoxItem(candidate.key)
                          const boxDrop = box ? findBoxDrop(candidate.key) : undefined
                          const normalDrop = box ? undefined : findNormalDrop(candidate.key)
                          const on = box ? boxDrop !== undefined : normalDrop !== undefined
                          // 상자 타일에는 나온 내용물이 선다.
                          const displayName =
                            boxDrop === undefined ? candidate.name : dropItemNameOf(boxDrop.itemKey, boxDrop.itemName)
                          const thumbKey = boxDrop === undefined ? candidate.key : boxDrop.itemKey
                          return (
                            <Pressable
                              key={candidate.key}
                              role="button"
                              aria-label={displayName}
                              aria-selected={on}
                              onPress={() => handleTileTap(candidate)}
                              className={`w-[72px] items-center gap-1 rounded-[10px] p-2 pt-4${on ? '' : ' bg-card-inset'}`}
                              style={on ? { backgroundColor: pickedColor } : undefined}
                            >
                              {/*
                                값을 매긴 타일은 그림 아래를 덮는 알약에 내 몫을 적는다. 게임 인벤토리가 수량을 얹는
                                자리와 같아서 낯익다. 금액은 축약 표기라 72 폭에 들어가고, 바깥 상자가 `-mx-1.5` 로 타일
                                여백을 되먹어 68 을 쓴다. 고르기만 한 것과 스킵은 기록된 가격이 아니라 알약이 없다.
                              */}
                              <View className="-mx-1.5 items-center">
                                <ItemThumb itemKey={thumbKey} level={boxDrop?.ringLevel} />
                                {/* 열어 봐야 무엇이 나오는지 아는 상자다. 결과를 고르면 그 아이템 그림이 서므로 사라진다. */}
                                {box && boxDrop === undefined && (
                                  <View
                                    testID={`drop-tile-box-mark-${candidate.key}`}
                                    aria-hidden
                                    className="absolute -bottom-[5px] -right-[5px] h-4 w-4 items-center justify-center rounded-full bg-primary-tint"
                                  >
                                    <QuestionMarkIcon className="h-2 w-2 text-primary-ink" aria-hidden />
                                  </View>
                                )}
                                <TileLabel drop={boxDrop ?? normalDrop} />
                              </View>
                              <View className="h-8 w-full items-center justify-center">
                                <Text
                                  numberOfLines={2}
                                  className={`text-center text-10 leading-tight text-text${on ? ' font-bold' : ''}`}
                                >
                                  {displayName}
                                </Text>
                              </View>
                            </Pressable>
                          )
                        })}
                      </DropTileRow>
                    </View>
                  )
                })}

                {fixedGroups.length > 0 && (
                  <View className="px-4 pb-3">
                    <View className="mb-2 flex-row items-center gap-2">
                      <View className="h-6 w-6 items-center justify-center rounded-lg bg-third-tint">
                        <PinIcon className="h-3.5 w-3.5 text-third-ink" aria-hidden />
                      </View>
                      <Text className="text-xs font-bold text-text-muted">고정</Text>
                    </View>
                    {/* 고정 드롭은 값이 난이도마다 달라 통합하지 않고 난이도별 카드로 읽기 전용
                        표시한다. 텍스트 대신 아이콘 + 수량, 솔 에르다는 단위별로 분해한다.
                        배치는 1→1열, 2·4→2열, 3→2열 + 마지막 1개 전폭. 카드 하나 안에 난이도마다
                        칸이다. 퍼센트 폭과 `gap` 을 섞으면 줄 끝 칸이 밀려서 사이는 자식 여백이 만든다. */}
                    <View className="flex-row flex-wrap rounded-[14px] bg-surface p-1">
                      {fixedGroups.map((group, index) => (
                        <View
                          key={group.difficulty}
                          className={
                            fixedGroups.length === 1 || (fixedGroups.length === 3 && index === 2)
                              ? 'w-full p-0.5'
                              : 'w-1/2 p-0.5'
                          }
                        >
                          {/*
                            **배지는 자리를 안 먹는다**(사용자 지정). 처음엔 자기 줄을 먹었고,
                            같은 줄로 합쳤더니 이번엔 가로를 먹어 드롭 목록이 오른쪽으로 밀렸다.
                            띄워서 좌상단에 얹는다.

                            그래서 드롭 목록은 **상자 전체 폭**에서 가운데로 선다. 위아래 여백은
                            아이템 기준으로 같고, 배지가 얹히는 자리를 벌어야 해서 예전보다 넓다.
                          */}
                          <View
                            testID={`fixed-drop-row-${group.difficulty}`}
                            className="rounded-[10px] bg-card-inset px-2 py-4"
                          >
                            <View testID={`fixed-drop-badge-${group.difficulty}`} className="absolute left-2 top-2">
                              <Badge variant={group.difficulty}>
                                {DIFFICULTY_NAME[group.difficulty]}
                              </Badge>
                            </View>
                            <View
                              testID={`fixed-drop-items-${group.difficulty}`}
                              className="flex-row flex-wrap items-center justify-center gap-x-2 gap-y-2.5"
                            >
                              {group.items.flatMap((item) =>
                                getFixedDropIcons(item).map((icon, i) => (
                                  <FixedDropIcon key={`${item.key}-${icon.imageKey ?? 'item'}-${i}`} icon={icon} />
                                )),
                              )}
                            </View>
                          </View>
                        </View>
                      ))}
                    </View>
                  </View>
                )}
              </>
            )}

          </View>
        ) : (
          <BoxDrillDown
            boxKey={activeBox.key}
            boxName={activeBox.name}
            pickedColor={pickedColor}
            pick={boxPick}
            onPick={setBoxPick}
            onBack={() => setActiveBox(null)}
          />
        )}
      </BottomSheet>

      {effect !== null && (
        <DropEffectOverlay itemKey={effect.itemKey} onClose={() => setEffect(null)} />
      )}
    </>
  )
}

/** 상자 결과 고르기에서 고른 아이템과 레벨. */
interface BoxPick {
  item: string | null
  level: number | null
}

const NO_BOX_PICK: BoxPick = { item: null, level: null }

/**
 * 고른 것으로 기록할 수 있는지와 레벨이 필요한지. 연마석처럼 레벨이 없는 결과를 고르면 레벨을 못 고르고 레벨 없이 기록한다.
 * 반지 상자가 아니면(칠흑 장신구) 레벨이 없다.
 */
function boxPickStatus(boxKey: string, pick: BoxPick): { canConfirm: boolean; needsLevel: boolean; levelDisabled: boolean } {
  const ring = getRingBoxContents(boxKey)
  const option = ring?.rings.find((entry) => entry.key === pick.item) ?? null
  const needsLevel = option?.hasLevel ?? false
  return {
    canConfirm: pick.item !== null && (!needsLevel || pick.level !== null),
    needsLevel,
    levelDisabled: option !== null && !option.hasLevel,
  }
}

/** 상자 결과 고르기의 바닥 줄 버튼. 고른 것이 모자라면 꺼져 있다. */
function BoxConfirmButton(props: {
  boxKey: string
  pick: BoxPick
  onConfirm: (itemKey: string, ringLevel?: number) => void
}): React.JSX.Element {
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

interface BoxDrillDownProps {
  boxKey: string
  boxName: string
  pickedColor: string
  pick: BoxPick
  onPick: (pick: BoxPick) => void
  onBack: () => void
}

// 랜덤 상자 결과 선택. 반지 상자=반지+등급 2축, 칠흑 장신구=1축. 확률 자동추정 없음.
// 이미 지정된 상자는 타일 재탭으로 제거하므로 이 화면은 항상 새 선택 전용. 제거 버튼 없음.
function BoxDrillDown(props: BoxDrillDownProps): React.JSX.Element {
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

      {/* 반지 종류 먼저 선택. 카드 하나 안에 칸이 한 줄에 넷이다. */}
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
                  style={on ? { backgroundColor: props.pickedColor } : undefined}
                >
                  <ItemThumb itemKey={entry.key} />
                  <View className="h-8 w-full items-center justify-center">
                    <Text
                      numberOfLines={2}
                      className={`text-center text-10 leading-tight text-text${on ? ' font-bold' : ''}`}
                    >
                      {entry.name}
                    </Text>
                  </View>
                </Pressable>
              </View>
            )
          })}
        </View>
      </View>

      {/* 그다음 레벨(등급). 항상 보이되 연마석을 고르면 꺼진다 */}
      {ring !== null && (
        <View className="px-4 pb-3">
          <Text className="mb-2 text-xs font-bold text-text-muted">등급</Text>
          {/* 반지 칸과 같은 짜임이다. 고르기 전에는 아무것도 골라져 있지 않아야 해서 세그먼트를 안 쓴다. */}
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
                    style={on ? { backgroundColor: props.pickedColor } : undefined}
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
