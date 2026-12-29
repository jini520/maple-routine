/**
 * 주간 보스 수입 계산기. 캐릭터마다 주간 보스를 골라 한 주에 얼마를 버는지 따져 본다.
 *
 * 보스 수익 화면은 실제로 잡은 보스만 세서 아직 안 잡은 주에는 0 이다. 그래서 유틸리티에 따로 둔 도구다.
 * 화면의 값은 웹 페이지와 같은 core `useCalculatorBoard` 가 내고, 상태와 기록은 `features/boss-profit-calculator` 가 든다.
 * 여기서 고친 값은 보스 관리에 쓰지 않는다.
 *
 * 폰은 고른 캐릭터의 합과 `결과 저장` 을 바닥에 고정한다. 태블릿은 바닥 고정 영역 없이 합을 보스 카드 맨 위에, `결과 저장` 을 제목 줄에 둔다.
 * 넓은 폭은 왼쪽 열에 합계 카드와 캐릭터 목록, 오른쪽에 보스 카드가 선다.
 */
import { useRef, useState } from 'react'
import { Pressable, View } from 'react-native'

import { Badge, Button, Card, EllipsisIcon, FileTextIcon, HistoryIcon, Spinner, Text } from '../../components/atoms'
import { BackButton } from '../../components/molecules/BackButton/BackButton'
import { CharacterAvatar } from '../../components/molecules/CharacterAvatar/CharacterAvatar'
import { ColumnGrid } from '../../components/molecules/ColumnGrid/ColumnGrid'
import { LoadingState } from '../../components/molecules/LoadingState/LoadingState'
import { AnchoredPopover } from '../../components/molecules/Popover/Popover'
import { CharacterRail, type CharacterRailEntry } from '../../components/organisms/CharacterRail/CharacterRail'
import { NoticeModal } from '../../components/organisms/NoticeModal/NoticeModal'
import { PartySizeModal } from '../../components/organisms/PartySizeModal/PartySizeModal'
import { PageHeader } from '../../components/templates/PageHeader/PageHeader'
import { PageHeaderTitleRow } from '../../components/templates/PageHeader/PageHeaderTitleRow'
import { FaqButton } from '../../components/organisms/FaqSheet/FaqButton'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import { ScreenScroll } from '../../components/templates/ScreenScroll/ScreenScroll'
import { TABULAR_NUMS } from '../../constants/style/text-styles'
import { saveCalculatorResult } from '@maple-routine/core/features/boss-profit-calculator/save'
import { useBossProfitCalculatorStore, type CalculatorSaveMode } from '@maple-routine/core/features/boss-profit-calculator/store'
import { useCalculatorBoard, type CalculatorBoard } from '@maple-routine/core/features/boss-profit-calculator/use-calculator-board'
import type { PopoverAnchorRect } from '../../hooks/useAnchoredPopover'
import { useScreenNavigation } from '../../hooks/useScreenNavigation'
import { bossPayoutMeso } from '@maple-routine/core/lib/boss/boss-profit-calculator'
import { currentCrystalPriceMeso } from '@maple-routine/core/lib/boss/boss-crystal-prices'
import {
  activeDifficultiesNow,
  bossShortNameOf,
  bossNameOf,
  bossPortraitAssetIdOf,
  getMaxPartySize,
  WEEKLY_BOSS_CLEAR_LIMIT,
} from '@maple-routine/core/lib/boss/bosses'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'
import { useBottomSafeAreaPx } from '../../lib/safe-area'
import { isTabletLayout, useScreenLayout } from '../../lib/screen-layout'
import { boxShadowOf, type ShadowLayer } from '@maple-routine/core/lib/shadow'
import { TutorialAnchor } from '../../lib/tutorial-anchor'
import { useThemeAppearance } from '../../theme/context'
import { useScreenTutorial } from '../tutorial/use-screen-tutorial'
import { BossRow } from './boss-profit-calculator/BossRow'
import { CalculatorBossPickerSheet } from './boss-profit-calculator/CalculatorBossPickerSheet'
import { CalculatorCharacterList } from './boss-profit-calculator/CalculatorCharacterList'
import { TotalCard } from './boss-profit-calculator/TotalCard'
import { CALCULATOR_SIDE_WIDTH_PX } from './tablet-columns'
import { TabletColumn } from './TabletColumn'
import { BOSS_PROFIT_CALCULATOR_TOOL_NAME } from './tool-names'

/** 바닥 고정 영역이 내용 위로 드리우는 그림자. 구분선 대신 이것이 둘을 가른다 */
const BAR_SHADOW: ShadowLayer = { opacity: 0.23, radius: 12, y: -10 }

/** 카드가 스스로 주는 좌우 여백(`mx-4`). 열의 폭에 더해 카드가 열 폭 그대로 서게 한다 */
const CARD_MARGIN_PX = 16

/** 고른 캐릭터의 얼굴 · 이름과 그 캐릭터의 주간 수입. 폰은 바닥 고정 영역에, 태블릿은 보스 카드 맨 위에 선다 */
function CharacterTotalRow(props: { name: string; imageUrl: string | null; total: number; className: string }): React.JSX.Element {
  return (
    <View className={`flex-row items-center gap-2 ${props.className}`}>
      <CharacterAvatar overFrame imageUrl={props.imageUrl} name={props.name} size={28} className="bg-surface-2" mirrored />
      <Text className="text-sm font-semibold text-text">{props.name} 주간 수입</Text>
      <Text
        testID="calculator-character-total"
        className={`ml-auto text-lg font-bold ${props.total === 0 ? 'text-text-disabled' : 'text-text'}`}
        style={TABULAR_NUMS}
      >
        {formatMesoUnits(props.total)}
      </Text>
    </View>
  )
}

export function BossProfitCalculatorScreen(): React.JSX.Element {
  const navigation = useScreenNavigation()
  const board = useCalculatorBoard()
  const { now, selected, autoFeeOf, autoFeePercentOf, selectedBosses } = board
  const calculator = useBossProfitCalculatorStore()
  const [pickerOpen, setPickerOpen] = useState(false)
  const [partyBossKey, setPartyBossKey] = useState<string | null>(null)
  const [askingSave, setAskingSave] = useState(false)
  /** 서버 답을 기다리는 저장을 누른 버튼. `direct` 는 묻지 않고 바로 남기는 `결과 저장`(폰은 바닥, 태블릿은 제목 줄) */
  const [saving, setSaving] = useState<CalculatorSaveMode | 'direct' | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const [menuAnchor, setMenuAnchor] = useState<PopoverAnchorRect | null>(null)

  const partyBoss = selectedBosses.find((boss) => boss.bossKey === partyBossKey) ?? null

  async function save(how: CalculatorSaveMode, pressed: CalculatorSaveMode | 'direct' = how): Promise<void> {
    setSaving(pressed)
    const outcome = await saveCalculatorResult(how, new Date())
    setSaving(null)
    // 서버가 받지 않았으면 묻는 창을 연 채로 둔다. 다른 기기 때문에 거절된 저장은 다시 눌러도 같은 답이라 닫는다.
    if (outcome !== 'failed') setAskingSave(false)
  }

  useScreenTutorial('calculator', { ready: board.loaded && selected !== null })

  const selectedName = selected === null ? '' : selected.characterName

  return (
    <>
      <BossProfitCalculatorView
        board={board}
        onBack={() => navigation.goBack()}
        onOpenRecords={() => navigation.navigate('UtilityBossProfitCalculatorRecords')}
        onOpenPicker={() => setPickerOpen(true)}
        onOpenMenu={(anchor) => {
          setMenuOpen(true)
          setMenuAnchor(anchor)
        }}
        onChangeBoss={calculator.updateBoss}
        onOpenParty={setPartyBossKey}
        saving={saving}
        onSave={() => {
          // 연 기록이 없으면 묻지 않는다. 덮을 것이 없다.
          if (calculator.openedId === null) void save('new', 'direct')
          else setAskingSave(true)
        }}
      />

      {pickerOpen && selected !== null && (
        <CalculatorBossPickerSheet
          character={{
            ocid: selected.ocid,
            name: selectedName,
            imageUrl: selected.imageUrl ?? null,
            worldKey: selected.worldKey,
          }}
          registered={board.registered}
          initial={selectedBosses}
          onApply={(bosses) => {
            calculator.setBosses(selected.ocid, bosses)
            setPickerOpen(false)
          }}
          onClose={() => setPickerOpen(false)}
        />
      )}

      {partyBoss !== null && selected !== null && (
        <PartySizeModal
          bossName={bossShortNameOf(partyBoss.bossKey, bossNameOf(partyBoss.bossKey, partyBoss.bossKey))}
          portraitAssetId={bossPortraitAssetIdOf(partyBoss.bossKey)}
          difficulties={activeDifficultiesNow(partyBoss.bossKey)}
          difficulty={partyBoss.difficulty}
          partySize={partyBoss.partySize}
          maxPartySize={getMaxPartySize(partyBoss.bossKey, partyBoss.difficulty)}
          shares={{
            crystalMyShare: partyBoss.shares.myShare,
            crystalSharesTotal: partyBoss.shares.sharesTotal,
            splitFeePercent: partyBoss.shares.splitFeePercent,
            // 계산기는 수수료 자동을 따로 두지 않고 요율이 빈 것으로 적는다.
            splitFeeAuto: partyBoss.shares.splitFeePercent === null,
          }}
          // 계산기와 같은 가격(이번 주)이다. 계산기 줄의 금액과 모달의 받는 금액이 같아야 한다.
          crystalPriceMeso={currentCrystalPriceMeso(partyBoss.bossKey, partyBoss.difficulty, 'weekly', now)}
          // 계산기 줄의 금액과 같은 요율이다. 그 캐릭터의 오늘 등급이다.
          autoFee={autoFeeOf(selected.ocid)}
          // 값만 받아 계산기에 넣는다. 보스 관리의 파티 설정에는 쓰지 않는다.
          // 난이도는 보스 줄의 고르개가 정한다. 그래서 모달은 난이도를 배지로만 보인다.
          onApply={(next) => {
            calculator.updateBoss(selected.ocid, partyBoss.bossKey, {
              partySize: next.partySize,
              shares: {
                myShare: next.shares.crystalMyShare,
                sharesTotal: next.shares.crystalSharesTotal,
                // 모달은 자동이면 등급 요율을 담아 내보낸다. 그 값을 담으면 손으로 고른 요율이 되므로 비운다.
                splitFeePercent: next.shares.splitFeeAuto === true ? null : next.shares.splitFeePercent,
              },
            })
            setPartyBossKey(null)
          }}
          onClose={() => setPartyBossKey(null)}
        />
      )}

      {menuOpen && selected !== null && (
        <CalculatorMenu
          anchor={menuAnchor}
          // 지울 보스가 없으면 초기화를 두지 않는다.
          clearable={selectedBosses.length > 0}
          onImport={() => calculator.importFromBossManage(selected.ocid, new Date(), autoFeePercentOf(selected.ocid))}
          onClear={() => calculator.clearCharacter(selected.ocid)}
          onClose={() => {
            setMenuOpen(false)
            setMenuAnchor(null)
          }}
        />
      )}

      {askingSave && (
        <NoticeModal
          testId="calculator-save-choice"
          icon={FileTextIcon}
          tone="primary"
          title="기존 저장된 기록에 덮어쓸까요?"
          description="새 기록으로 따로 남길 수도 있어요."
          action={{ label: '덮기', onPress: () => void save('overwrite'), busy: saving === 'overwrite', disabled: saving !== null }}
          secondaryAction={{ label: '새 기록으로', onPress: () => void save('new'), busy: saving === 'new', disabled: saving !== null }}
          closeDisabled={saving !== null}
          onClose={() => setAskingSave(false)}
        />
      )}
    </>
  )
}

export interface BossProfitCalculatorViewProps {
  board: CalculatorBoard
  onBack: () => void
  onOpenRecords: () => void
  onOpenPicker: () => void
  /** 보스 카드의 `⋯` 를 누름. 재기 전에 `null` 로 한 번, 잰 뒤에 그 위치로 한 번 부른다 */
  onOpenMenu: (anchor: PopoverAnchorRect | null) => void
  onChangeBoss: ReturnType<typeof useBossProfitCalculatorStore.getState>['updateBoss']
  onOpenParty: (bossKey: string) => void
  /** 서버 답을 기다리는 저장을 누른 버튼. `direct` 는 묻지 않고 바로 남기는 `결과 저장`(폰은 바닥, 태블릿은 제목 줄) */
  saving?: CalculatorSaveMode | 'direct' | null
  onSave: () => void
}

/** 값을 받아 그리기만 하는 계산기 화면. 실제 화면과 튜토리얼의 데모 화면이 함께 쓴다 */
export function BossProfitCalculatorView(props: BossProfitCalculatorViewProps): React.JSX.Element {
  const faq = useFaqSheet('utility-boss-profit-calculator')
  const { definition } = useThemeAppearance()
  const bottomSafeAreaPx = useBottomSafeAreaPx()
  const { board, saving = null } = props
  const { now, characters, selected, select, autoFeePercentOf, selectedBosses, selectedTotal, countedBosses } = board
  const [barHeight, setBarHeight] = useState(0)
  const layout = useScreenLayout()
  const tablet = isTabletLayout(layout)
  const wide = layout.kind === 'wide'
  const menuRef = useRef<View>(null)
  const selectedName = selected === null ? '' : selected.characterName
  const characterTotal = (className: string) => (
    <CharacterTotalRow name={selectedName} imageUrl={selected?.imageUrl ?? null} total={selectedTotal} className={className} />
  )
  const recordsButton = (
    <TutorialAnchor name="calculator-records">
      <Pressable
        role="button"
        aria-label="계산 기록"
        onPress={props.onOpenRecords}
        className="h-10 w-10 items-center justify-center"
      >
        <HistoryIcon className="h-[19px] w-[19px] text-text" strokeWidth={2} aria-hidden />
      </Pressable>
    </TutorialAnchor>
  )

  const railEntries: CharacterRailEntry[] = characters.map((character) => ({
    ocid: character.ocid,
    characterName: character.characterName,
    level: character.level ?? null,
    imageUrl: character.imageUrl ?? null,
    rings: [],
  }))

  return (
    <View className="flex-1">
      <ScreenScroll
        hasTabBar={false}
        header={
          <PageHeader>
            <PageHeaderTitleRow
              className="gap-2"
              trailing={
                tablet ? (
                  <View className="flex-row items-center gap-1">
                    {recordsButton}
                    {board.loaded && selected !== null && (
                      <TutorialAnchor name="calculator-save">
                        <Button variant="primary" size="sm" busy={saving === 'direct'} disabled={saving !== null} onPress={props.onSave}>
                          결과 저장
                        </Button>
                      </TutorialAnchor>
                    )}
                  </View>
                ) : (
                  recordsButton
                )
              }
            >
              <BackButton onPress={props.onBack} />
              <View className="flex-row items-center">
                <Text className="text-lg font-bold text-text">{BOSS_PROFIT_CALCULATOR_TOOL_NAME}</Text>
                <FaqButton sheet={faq} />
              </View>
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        <View testID="screen-UtilityBossProfitCalculator" style={{ paddingBottom: tablet ? 16 : barHeight }}>
          {!board.loaded ? (
            <View className="px-4 pb-4">
              <LoadingState size="page" message="불러오고 있어요" />
            </View>
          ) : selected === null ? (
            <View className="px-4 pb-4">
              <Text className="text-sm text-text-muted">
                캐릭터를 먼저 선택해주세요. 설정의 ‘캐릭터 관리’에서 추가할 수 있어요.
              </Text>
            </View>
          ) : (
            // 세로와 가로가 같은 상자를 쓴다. 상자가 다르면 화면을 돌릴 때 펼친 난이도 같은 줄의 상태가 사라진다.
            <TabletColumn testID="calculator-columns" className={wide ? 'flex-row items-start' : undefined}>
              <TabletColumn testID="calculator-side" width={wide ? CALCULATOR_SIDE_WIDTH_PX + CARD_MARGIN_PX * 2 : undefined}>
                <TutorialAnchor name="calculator-total" className="mx-4">
                  <TotalCard
                    characters={board.characterTotals}
                    bossCount={board.bossCount}
                    selectedOcid={selected.ocid}
                  />
                </TutorialAnchor>
                {wide ? (
                  <View className="px-4 pt-4">
                    <CalculatorCharacterList
                      characters={characters}
                      totals={board.characterTotals}
                      selectedOcid={selected.ocid}
                      onSelect={(ocid) => void select(ocid)}
                    />
                  </View>
                ) : (
                  <View className="pb-4 pt-3.5">
                    <CharacterRail
                      entries={railEntries}
                      selectedOcid={selected.ocid}
                      onSelect={(ocid) => void select(ocid)}
                    />
                  </View>
                )}
              </TabletColumn>

              <TabletColumn testID="calculator-main" className={wide ? '-ml-4 min-w-0 flex-1' : undefined}>
                <TutorialAnchor name="calculator-bosses" coveredBottom={tablet ? 0 : barHeight} className="mx-4">
                  <Card testID="calculator-boss-card" className="pb-1.5">
                    {tablet && characterTotal('px-4 pt-3.5')}
                    {/* 보스가 있든 없든 같은 머리로 시작한다. 빈 상태와 보스가 있는 상태가 같은 카드라 화면이 덜 바뀐다. */}
                    <View className="flex-row items-center gap-2 pb-2.5 pl-4 pr-3 pt-3.5">
                      <View className="flex-1 flex-row">
                        {selectedBosses.length === 0 ? (
                          <Text className="text-xs text-text-muted">이 캐릭터가 잡을 보스를 선택하세요</Text>
                        ) : (
                          <Badge testID="calculator-boss-count" variant="primary" style={TABULAR_NUMS}>
                            {`${countedBosses} / ${WEEKLY_BOSS_CLEAR_LIMIT}`}
                          </Badge>
                        )}
                      </View>
                      <Pressable
                        role="button"
                        aria-label="보스 선택"
                        onPress={props.onOpenPicker}
                        className="h-7 justify-center rounded-full bg-primary-tint px-[11px]"
                      >
                        <Text className="text-xs font-semibold text-primary-ink">보스 선택</Text>
                      </Pressable>
                      <TutorialAnchor name="calculator-menu">
                        <Pressable
                          ref={menuRef}
                          role="button"
                          aria-label="더 보기"
                          onPress={() => {
                            props.onOpenMenu(null)
                            menuRef.current?.measureInWindow((left, top, width, height) => props.onOpenMenu({ left, top, width, height }))
                          }}
                          className="h-7 w-7 items-center justify-center rounded-full bg-bg"
                        >
                          <EllipsisIcon className="h-3.5 w-3.5 text-text-muted" strokeWidth={2.5} aria-hidden />
                        </Pressable>
                      </TutorialAnchor>
                    </View>
                    <ColumnGrid testID="calculator-boss-grid" columns={tablet ? 2 : 1} gapPx={0}>
                      {selectedBosses.map((boss) => (
                        <BossRow
                          key={boss.bossKey}
                          boss={boss}
                          payoutMeso={bossPayoutMeso(boss, now, autoFeePercentOf(selected.ocid))}
                          onChangeDifficulty={(difficulty) =>
                            props.onChangeBoss(selected.ocid, boss.bossKey, {
                              difficulty,
                              // 난이도마다 최대 인원이 다르다. 넘는 인원은 그 난이도의 최대로 내린다.
                              partySize: Math.min(boss.partySize, getMaxPartySize(boss.bossKey, difficulty)),
                            })
                          }
                          onChangePartySize={(partySize) => props.onChangeBoss(selected.ocid, boss.bossKey, { partySize })}
                          onOpenParty={() => props.onOpenParty(boss.bossKey)}
                        />
                      ))}
                    </ColumnGrid>
                  </Card>
                </TutorialAnchor>
              </TabletColumn>
            </TabletColumn>
          )}
        </View>
      </ScreenScroll>

      {/* 스크롤 뷰의 형제이자 절대 배치라 굴러가지 않는다. 잰 높이만큼 내용 아래를 비운다. */}
      {!tablet && board.loaded && selected !== null && (
        <View
          testID="calculator-save-bar"
          className="absolute inset-x-0 bottom-0 gap-2.5 bg-bg px-4 pt-3"
          style={{ paddingBottom: bottomSafeAreaPx + 12, boxShadow: boxShadowOf(definition.shadowColor, BAR_SHADOW) }}
          onLayout={(event) => setBarHeight(event.nativeEvent.layout.height)}
        >
          {/* 어느 캐릭터의 카드를 보고 있든 그 캐릭터의 합이 늘 같은 자리에 보인다. */}
          {characterTotal('px-1 py-2')}
          <TutorialAnchor name="calculator-save">
            <Pressable
              role="button"
              aria-label="결과 저장"
              aria-busy={saving === 'direct'}
              disabled={saving !== null}
              onPress={props.onSave}
              className="h-[52px] items-center justify-center rounded-full bg-primary"
            >
              {/* 글자를 지우지 않고 가린다. 스크린리더는 글자를 그대로 읽는다 */}
              <Text className={`text-base font-bold text-on-primary ${saving === 'direct' ? 'opacity-0' : ''}`}>결과 저장</Text>
              {saving === 'direct' && (
                <View testID="calculator-save-busy" className="absolute inset-0 items-center justify-center">
                  <Spinner size={16} className="text-on-primary" inButton />
                </View>
              )}
            </Pressable>
          </TutorialAnchor>
        </View>
      )}
    </View>
  )
}

/** 보스 카드의 `⋯` 가 여는 메뉴 */
export function CalculatorMenu(props: {
  anchor: PopoverAnchorRect | null
  clearable: boolean
  onImport: () => void
  onClear: () => void
  onClose: () => void
}): React.JSX.Element {
  return (
    <AnchoredPopover
      testID="calculator-boss-menu"
      ariaLabel="보스 카드 메뉴"
      closeLabel="메뉴 닫기"
      anchor={props.anchor}
      onClose={props.onClose}
      width={184}
      className="p-1.5"
    >
      <TutorialAnchor name="calculator-import">
        <Pressable
          role="menuitem"
          aria-label="스케줄러 데이터 가져오기"
          onPress={() => {
            props.onImport()
            props.onClose()
          }}
          className="h-10 justify-center rounded-[10px] px-3 active:bg-bg"
        >
          <Text className="text-xs font-semibold text-text">스케줄러 데이터 가져오기</Text>
        </Pressable>
      </TutorialAnchor>
      {props.clearable && (
        <Pressable
          role="menuitem"
          aria-label="초기화"
          onPress={() => {
            props.onClear()
            props.onClose()
          }}
          className="h-10 justify-center rounded-[10px] px-3 active:bg-bg"
        >
          <Text className="text-xs font-semibold text-error-ink">초기화</Text>
        </Pressable>
      )}
    </AnchoredPopover>
  )
}
