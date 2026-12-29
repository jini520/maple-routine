/**
 * 주간 보스 수입 계산기의 브라우저 판. 합계 카드 · 캐릭터 레일 · 고른 캐릭터의 보스 카드, 바닥에 고른 캐릭터의 주간 수입과 `결과 저장` 이다.
 * 태블릿은 바닥 고정 영역 없이 `결과 저장` 이 제목 줄에 서고, 가로는 합계 카드와 캐릭터 목록이 왼쪽 열에 선다.
 *
 * 앱은 캐릭터 · 고른 보스 · 등급 요율을 core `useCalculatorBoard` 와 계산기 스토어가 든다. 브라우저 판은 그 값을 장면 값으로 받고, 금액은
 * 앱과 같은 core `totalPayoutMeso` · `bossPayoutMeso` 로 장면의 시각에 센다. 보스 선택 시트 · 메뉴 · 저장 물음 · 파티 인원 창은 장면이
 * 고른 하나만 연다
 */
import { useLayoutEffect, useRef, useState } from 'react'

import { BOSS_PROFIT_CALCULATOR_TOOL_NAME } from '@maple-routine/core/constants/tool-cards'
import type { TotalCharacter } from '@maple-routine/core/features/boss-profit-calculator/total-legend'
import { useFaqSheet } from '@maple-routine/core/features/faq/use-faq-sheet'
import type { AutoFee } from '@maple-routine/core/features/mvp-grade/store'
import type { PickerTile } from '@maple-routine/core/features/party-appointments/boss-picker'
import { currentCrystalPriceMeso } from '@maple-routine/core/lib/boss/boss-crystal-prices'
import { bossPayoutMeso, totalPayoutMeso, type CalculatorBoss } from '@maple-routine/core/lib/boss/boss-profit-calculator'
import {
  activeDifficultiesNow,
  bossNameOf,
  bossPortraitAssetIdOf,
  bossShortNameOf,
  getMaxPartySize,
  isSeasonBoss,
  WEEKLY_BOSS_CLEAR_LIMIT,
} from '@maple-routine/core/lib/boss/bosses'
import type { FeePercent } from '@maple-routine/core/lib/cashbook/item-split'
import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'
import { auctionFeePercentOf, type MvpGradeKey } from '@maple-routine/core/lib/mvp/grades'
import { boxShadowOf, type ShadowLayer } from '@maple-routine/core/lib/shadow'

import { CALCULATOR_SIDE_WIDTH_PX } from '../../../src/app/utility/tablet-columns'
import type { PopoverAnchorRect } from '../../../src/hooks/useAnchoredPopover'
import { TABULAR_NUMS } from '../../../src/constants/style/text-styles'
import { isTabletLayout } from '../../../src/lib/resolve-screen-layout'
import { useSceneNow } from '../../clock'
import type { DemoCharacter } from '../../demo'
import { DESIGN_BOTTOM_SAFE_AREA_PX, useDesignLayout } from '../../device'
import { Pressable, View } from '../../native'
import { Badge } from '../../parts/atoms/Badge'
import { Button } from '../../parts/atoms/Button'
import { Card } from '../../parts/atoms/Card'
import { EllipsisIcon, FileTextIcon, HistoryIcon } from '../../parts/atoms/Icon'
import { Text } from '../../parts/atoms/Text'
import { BackButton } from '../../parts/molecules/BackButton'
import { CharacterAvatar } from '../../parts/molecules/CharacterAvatar'
import { ColumnGrid } from '../../parts/molecules/ColumnGrid'
import { LoadingState } from '../../parts/molecules/LoadingState'
import { AnchoredPopover } from '../../parts/molecules/Popover'
import { CharacterRail } from '../../parts/organisms/CharacterRail'
import { FaqButton } from '../../parts/organisms/FaqSheet'
import { NoticeModal } from '../../parts/organisms/NoticeModal'
import { PartySizeModal } from '../../parts/organisms/PartySizeModal'
import { PageHeader, PageHeaderTitleRow } from '../../parts/templates/PageHeader'
import { ScreenScroll } from '../../parts/templates/ScreenScroll'
import { useThemeAppearance } from '../../theme'
import { TutorialAnchor } from '../../tutorial-anchor'
import { BossRow } from './boss-profit-calculator/BossRow'
import { CalculatorBossPickerSheet } from './boss-profit-calculator/CalculatorBossPickerSheet'
import { CalculatorCharacterList } from './boss-profit-calculator/CalculatorCharacterList'
import { TotalCard } from './boss-profit-calculator/TotalCard'
import { TabletColumn } from './TabletColumn'

/** 장면이 여는 창 하나 */
export type CalculatorOverlay = 'picker' | 'menu' | 'save' | { readonly partyBossKey: string }

/** 계산기 장면 하나의 값. 앱의 `useCalculatorBoard` 와 계산기 스토어가 드는 것이다 */
export interface CalculatorScene {
  /** 기록 목록을 읽고 빈 상태로 열었나 */
  readonly loaded: boolean
  /** 추적 차례의 캐릭터. 레일 차례다 */
  readonly characters: readonly DemoCharacter[]
  readonly selectedOcid: string
  /** 캐릭터마다 고른 보스. 보스 표 차례다 */
  readonly bossesByOcid: Readonly<Record<string, readonly CalculatorBoss[]>>
  /** 캐릭터들의 오늘 MVP 등급. 수수료 자동이 이 등급의 요율이다 */
  readonly mvpGrade: MvpGradeKey
  /** 보스 관리에 등록한 고른 캐릭터의 주간 보스. 보스 선택의 `스케줄러` 묶음이다 */
  readonly registered: readonly PickerTile[]
  readonly overlay?: CalculatorOverlay
}

/** 카드의 좌우 여백(`mx-4`) */
const CARD_MARGIN_PX = 16
/** 바닥 고정 영역이 내용 위로 드리우는 그림자. 구분선 대신 이것이 둘을 가른다 */
const BAR_SHADOW: ShadowLayer = { opacity: 0.23, radius: 12, y: -10 }

function noop(): void {}

/**
 * 메뉴 버튼의 자리. 화면 상자 왼쪽 위 끝에서 잰 앱 px 이다. 스크롤 셸이 굴러도 다시 잰다. 메뉴를 닫았으면 `null` 이다
 * @returns 화면 상자를 받을 ref 와 앵커
 */
function useMenuAnchor(open: boolean): { root: React.RefObject<HTMLDivElement | null>; anchor: PopoverAnchorRect | null } {
  const root = useRef<HTMLDivElement | null>(null)
  const [anchor, setAnchor] = useState<PopoverAnchorRect | null>(null)
  useLayoutEffect(() => {
    const box = root.current
    if (!open || box === null) return undefined
    const measure = (): void => {
      const trigger = box.querySelector<HTMLElement>('[aria-label="더 보기"]')
      if (trigger === null) return
      const outer = box.getBoundingClientRect()
      const inner = trigger.getBoundingClientRect()
      // 캔버스는 판을 키우고 줄여 그리므로, 화면에서 잰 값을 판의 배수로 나눠 앱의 px 로 돌린다
      const scale = box.offsetWidth === 0 ? 1 : outer.width / box.offsetWidth
      setAnchor({
        left: (inner.left - outer.left) / scale,
        top: (inner.top - outer.top) / scale,
        width: inner.width / scale,
        height: inner.height / scale,
      })
    }
    measure()
    box.addEventListener('scroll', measure, true)
    return () => box.removeEventListener('scroll', measure, true)
  }, [open])
  return { root, anchor }
}

/**
 * 계산기 화면
 * @example <BossProfitCalculatorScreen scene={scene} />
 */
export function BossProfitCalculatorScreen(props: { readonly scene: CalculatorScene }): React.JSX.Element {
  const { scene } = props
  const faq = useFaqSheet('utility-boss-profit-calculator')
  const { definition } = useThemeAppearance()
  const layout = useDesignLayout()
  const tablet = isTabletLayout(layout)
  const wide = layout.kind === 'wide'
  const now = new Date(useSceneNow())
  const feePercent = auctionFeePercentOf(scene.mvpGrade)
  const bar = useRef<HTMLDivElement | null>(null)
  const [barHeight, setBarHeight] = useState(0)
  const { root, anchor } = useMenuAnchor(scene.overlay === 'menu')
  useLayoutEffect(() => {
    if (bar.current !== null) setBarHeight(bar.current.offsetHeight)
  }, [])

  const selected = scene.characters.find((character) => character.ocid === scene.selectedOcid) ?? null
  const bossesOf = (ocid: string): readonly CalculatorBoss[] => scene.bossesByOcid[ocid] ?? []
  const selectedBosses = selected === null ? [] : bossesOf(selected.ocid)
  const characterTotals: TotalCharacter[] = scene.characters.map((character) => ({
    ocid: character.ocid,
    name: character.name,
    meso: totalPayoutMeso(bossesOf(character.ocid), now, feePercent),
  }))
  const bossCount = scene.characters.reduce((sum, character) => sum + bossesOf(character.ocid).length, 0)
  const selectedTotal = totalPayoutMeso(selectedBosses, now, feePercent)
  const countedBosses = selectedBosses.filter((boss) => !isSeasonBoss(boss.bossKey)).length
  const partyBossKey = typeof scene.overlay === 'object' ? scene.overlay.partyBossKey : null
  const selectedName = selected === null ? '' : selected.name
  /** 고른 캐릭터의 주간 수입 줄. 폰은 바닥 고정 영역, 태블릿은 보스 카드의 첫 줄이다 */
  const characterTotal = (className: string): React.JSX.Element => (
    <View className={`flex-row items-center gap-2 ${className}`}>
      <CharacterAvatar overFrame imageUrl={selected?.imageUrl ?? null} name={selectedName} size={28} className="bg-surface-2" mirrored />
      <Text className="text-sm font-semibold text-text">{selectedName} 주간 수입</Text>
      <Text
        testID="calculator-character-total"
        className={`ml-auto text-lg font-bold ${selectedTotal === 0 ? 'text-text-disabled' : 'text-text'}`}
        style={TABULAR_NUMS}
      >
        {formatMesoUnits(selectedTotal)}
      </Text>
    </View>
  )
  const recordsButton = (
    <Pressable role="button" aria-label="계산 기록" onPress={noop} className="h-10 w-10 items-center justify-center">
      <HistoryIcon className="h-[19px] w-[19px] text-text" strokeWidth={2} aria-hidden />
    </Pressable>
  )

  return (
    <div ref={root} className="rn-view flex-1">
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
                    {scene.loaded && selected !== null && (
                      <Button variant="primary" size="sm" onPress={noop}>
                        결과 저장
                      </Button>
                    )}
                  </View>
                ) : (
                  recordsButton
                )
              }
            >
              <BackButton onPress={noop} />
              <View className="flex-row items-center">
                <Text className="text-lg font-bold text-text">{BOSS_PROFIT_CALCULATOR_TOOL_NAME}</Text>
                <FaqButton sheet={faq} />
              </View>
            </PageHeaderTitleRow>
          </PageHeader>
        }
      >
        <View testID="screen-UtilityBossProfitCalculator" style={{ paddingBottom: tablet ? 16 : barHeight }}>
          {!scene.loaded ? (
            <View className="px-4 pb-4">
              <LoadingState size="page" message="불러오고 있어요" />
            </View>
          ) : selected === null ? (
            <View className="px-4 pb-4">
              <Text className="text-sm text-text-muted">캐릭터를 먼저 선택해주세요. 설정의 ‘캐릭터 관리’에서 추가할 수 있어요.</Text>
            </View>
          ) : (
            <TabletColumn testID="calculator-columns" className={wide ? 'flex-row items-start' : undefined}>
              <TabletColumn testID="calculator-side" width={wide ? CALCULATOR_SIDE_WIDTH_PX + CARD_MARGIN_PX * 2 : undefined}>
                <TotalCard characters={characterTotals} bossCount={bossCount} selectedOcid={selected.ocid} />
                {wide ? (
                  <View className="px-4 pt-4">
                    <CalculatorCharacterList characters={scene.characters} totals={characterTotals} selectedOcid={selected.ocid} />
                  </View>
                ) : (
                  <View className="pb-4 pt-3.5">
                    <CharacterRail
                      entries={scene.characters.map((character) => ({
                        ocid: character.ocid,
                        characterName: character.name,
                        level: character.level,
                        imageUrl: character.imageUrl,
                        rings: [],
                      }))}
                      selectedOcid={selected.ocid}
                      onSelect={noop}
                    />
                  </View>
                )}
              </TabletColumn>

              <TabletColumn testID="calculator-main" className={wide ? '-ml-4 min-w-0 flex-1' : undefined}>
                <Card testID="calculator-boss-card" className="mx-4 pb-1.5">
                  {tablet && characterTotal('px-4 pt-3.5')}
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
                    <Pressable role="button" aria-label="보스 선택" onPress={noop} className="h-7 justify-center rounded-full bg-primary-tint px-[11px]">
                      <Text className="text-xs font-semibold text-primary-ink">보스 선택</Text>
                    </Pressable>
                    <TutorialAnchor name="calculator-menu">
                      <Pressable role="button" aria-label="더 보기" onPress={noop} className="h-7 w-7 items-center justify-center rounded-full bg-bg">
                        <EllipsisIcon className="h-3.5 w-3.5 text-text-muted" strokeWidth={2.5} aria-hidden />
                      </Pressable>
                    </TutorialAnchor>
                  </View>
                  <ColumnGrid testID="calculator-boss-grid" columns={tablet ? 2 : 1} gapPx={0}>
                    {selectedBosses.map((boss) => (
                      <BossRow
                        key={boss.bossKey}
                        boss={boss}
                        payoutMeso={bossPayoutMeso(boss, now, feePercent)}
                        onChangeDifficulty={noop}
                        onChangePartySize={noop}
                        onOpenParty={noop}
                      />
                    ))}
                  </ColumnGrid>
                </Card>
              </TabletColumn>
            </TabletColumn>
          )}
        </View>
      </ScreenScroll>

      {/* 스크롤 셸의 형제이자 절대 배치라 굴러가지 않는다. 잰 높이만큼 내용 아래를 비운다 */}
      {!tablet && scene.loaded && selected !== null && (
        <div
          ref={bar}
          data-testid="calculator-save-bar"
          className="rn-view absolute inset-x-0 bottom-0 gap-2.5 bg-bg px-4 pt-3"
          style={{ paddingBottom: DESIGN_BOTTOM_SAFE_AREA_PX + 12, boxShadow: boxShadowOf(definition.shadowColor, BAR_SHADOW) }}
        >
          {characterTotal('px-1 py-2')}
          <Pressable role="button" aria-label="결과 저장" onPress={noop} className="h-[52px] items-center justify-center rounded-full bg-primary">
            <Text className="text-base font-bold text-on-primary">결과 저장</Text>
          </Pressable>
        </div>
      )}

      {scene.overlay === 'picker' && selected !== null && (
        <CalculatorBossPickerSheet
          character={{ ocid: selected.ocid, name: selectedName, imageUrl: selected.imageUrl, worldKey: selected.worldKey }}
          registered={scene.registered}
          initial={selectedBosses}
          onApply={noop}
          onClose={noop}
        />
      )}

      {partyBossKey !== null && <CalculatorPartyModal scene={scene} bossKey={partyBossKey} />}

      {scene.overlay === 'menu' && <CalculatorMenu anchor={anchor} clearable={selectedBosses.length > 0} />}

      {scene.overlay === 'save' && <CalculatorSaveNotice />}
    </div>
  )
}

/**
 * 보스 카드의 `⋯` 가 여는 메뉴
 * @example <CalculatorMenu anchor={anchor} clearable />
 */
export function CalculatorMenu(props: { readonly anchor: PopoverAnchorRect | null; readonly clearable: boolean }): React.JSX.Element {
  return (
    <AnchoredPopover
      testID="calculator-boss-menu"
      ariaLabel="보스 카드 메뉴"
      closeLabel="메뉴 닫기"
      anchor={props.anchor}
      onClose={noop}
      width={184}
      className="p-1.5"
    >
      <TutorialAnchor name="calculator-import">
        <Pressable role="menuitem" aria-label="스케줄러 데이터 가져오기" onPress={noop} className="h-10 justify-center rounded-[10px] px-3 active:bg-bg">
          <Text className="text-xs font-semibold text-text">스케줄러 데이터 가져오기</Text>
        </Pressable>
      </TutorialAnchor>
      {/* 지울 보스가 없으면 초기화를 두지 않는다 */}
      {props.clearable && (
        <Pressable role="menuitem" aria-label="초기화" onPress={noop} className="h-10 justify-center rounded-[10px] px-3 active:bg-bg">
          <Text className="text-xs font-semibold text-error-ink">초기화</Text>
        </Pressable>
      )}
    </AnchoredPopover>
  )
}

/**
 * 계산기의 보스 카드를 누르면 뜨는 파티 인원 모달. 고른 캐릭터가 고른 그 보스의 인원 · 몫으로 그린다. 앱은 화면 안에서 띄우고, 캔버스는 창 칸에
 * 따로 그린다
 * @example <CalculatorPartyModal scene={CALCULATOR} bossKey="verus_hilla" />
 */
export function CalculatorPartyModal(props: { readonly scene: CalculatorScene; readonly bossKey: string }): React.JSX.Element | null {
  const { scene, bossKey } = props
  const now = new Date(useSceneNow())
  const autoFee: AutoFee = { grade: scene.mvpGrade, percent: auctionFeePercentOf(scene.mvpGrade) as FeePercent }
  const selected = scene.characters.find((character) => character.ocid === scene.selectedOcid)
  const boss = selected === undefined ? undefined : (scene.bossesByOcid[selected.ocid] ?? []).find((one) => one.bossKey === bossKey)
  if (boss === undefined) return null

  return (
    <PartySizeModal
      bossName={bossShortNameOf(boss.bossKey, bossNameOf(boss.bossKey, boss.bossKey))}
      portraitAssetId={bossPortraitAssetIdOf(boss.bossKey)}
      difficulties={activeDifficultiesNow(boss.bossKey)}
      difficulty={boss.difficulty}
      partySize={boss.partySize}
      maxPartySize={getMaxPartySize(boss.bossKey, boss.difficulty)}
      shares={{
        crystalMyShare: boss.shares.myShare,
        crystalSharesTotal: boss.shares.sharesTotal,
        splitFeePercent: boss.shares.splitFeePercent,
        splitFeeAuto: boss.shares.splitFeePercent === null,
      }}
      // 계산기 줄의 금액과 모달의 받는 금액이 같도록 같은 가격(이번 주)이다
      crystalPriceMeso={currentCrystalPriceMeso(boss.bossKey, boss.difficulty, 'weekly', now)}
      autoFee={autoFee}
      onApply={noop}
      onClose={noop}
    />
  )
}

/**
 * 연 기록이 있을 때 `결과 저장` 을 누르면 뜨는 물음. 창 · 시트 섹션이 그리게 창만 따로 내보낸다
 * @example <CalculatorSaveNotice />
 */
export function CalculatorSaveNotice(): React.JSX.Element {
  return (
    <NoticeModal
      testId="calculator-save-choice"
      icon={FileTextIcon}
      tone="primary"
      title="기존 저장된 기록에 덮어쓸까요?"
      description="새 기록으로 따로 남길 수도 있어요."
      action={{ label: '덮기', onPress: noop }}
      secondaryAction={{ label: '새 기록으로', onPress: noop }}
      onClose={noop}
    />
  )
}
