/** 데모 화면 가운데 보스 수입 · 보스 관리 · 유틸리티 · 계산기 */
import { useTrackingModeStore } from '@maple-routine/core/features/tracking-mode/store'
import {
  DEMO_BOSS_KEY,
  demoAutoFee,
  demoBossManage,
  demoBossProfit,
  demoCalculatorBoard,
} from '@maple-routine/core/features/tutorial/demo/bosses'
import { KANG_EUNHO } from '@maple-routine/core/features/tutorial/demo/characters'
import {
  bossProfit,
  type BossManageScene,
  type BossProfitScene,
  type CalculatorScene,
  type DemoPartySize,
} from '@maple-routine/core/features/tutorial/demo/scenes'
import { partySizeKey } from '@maple-routine/core/features/boss-scheduler/store'
import { bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'

import { PartySizeModal } from '../../../components/organisms/PartySizeModal/PartySizeModal'
import type { BossProfitContextValue } from '../../boss-profit/boss-profit-context'
import { BossProfitView } from '../../boss-profit/BossProfitScreen'
import { BossManageView } from '../../boss-scheduler/BossManageScreen'
import { BossProfitCalculatorView, CalculatorMenu } from '../../utility/BossProfitCalculatorScreen'
import { UtilityView } from '../../utility/UtilityScreen'
import { DemoPage } from './DemoPage'
import { noop, noopAsync, useAnchorRect } from './demo-props'

const EVEN_SHARES = { crystalMyShare: null, crystalSharesTotal: null, splitFeePercent: null } as const

/** 인원을 고치는 보스의 인원 창 */
function DemoPartyModal({ partySize, now }: { partySize: DemoPartySize; now: Date }): React.JSX.Element {
  const { row } = demoBossProfit(bossProfit(), now)
  return (
    <PartySizeModal
      // 창은 받은 인원을 처음에만 읽는다.
      key={partySize}
      bossName={row.bossName}
      portraitAssetId={bossPortraitAssetIdOf(DEMO_BOSS_KEY)}
      difficulties={[row.difficulty]}
      difficulty={row.difficulty}
      partySize={partySize}
      maxPartySize={row.maxPartySize}
      shares={EVEN_SHARES}
      crystalPriceMeso={row.priceMeso}
      autoFee={demoAutoFee()}
      onApply={noop}
      onClose={noop}
    />
  )
}

export function BossProfitDemo({ scene, now }: { scene: BossProfitScene; now: Date }): React.JSX.Element {
  const { periodKey, groups, partyPlans } = demoBossProfit(scene, now)
  const context: BossProfitContextValue = {
    tab: 'weekly',
    periodKey,
    loadedTab: 'weekly',
    // 굴러가는 숫자가 이 값으로 앞 금액을 기억한다. 실제 화면과 같으면 데모의 금액에서 내 금액으로 굴러간다.
    loadedPeriodKey: 'tutorial',
    now,
    dropsByRowKey: {},
    partyPlans,
    characterIssues: {},
    openedBosses: null,
    setRowParty: noopAsync,
    setBossDrops: noopAsync,
    onRetryPeriod: noop,
  }
  return (
    <>
      <DemoPage page="Profit" root={scene.barRoot}>
        <BossProfitView
          context={context}
          groups={groups}
          state="loaded"
          pendingAggregation={false}
          isOnCurrentPeriod
          canGoPrevious
          canGoNext={false}
          monthlyCrystals={undefined}
          mapleIds={undefined}
          fetchedAt={now.toISOString()}
          totalIdentity="tutorial"
          openedOcid={scene.open ? KANG_EUNHO.ocid : undefined}
          onSelectTab={noop}
          onPrevious={noop}
          onNext={noop}
          onCurrent={noop}
          onOpenBossManage={noop}
          onOpenCharacterManage={noop}
        />
      </DemoPage>
      {scene.modal !== null && <DemoPartyModal partySize={scene.modal} now={now} />}
    </>
  )
}

export function BossManageDemo({ scene, now }: { scene: BossManageScene; now: Date }): React.JSX.Element {
  const mode = useTrackingModeStore((state) => state.mode)
  const { characters, items, partySizes } = demoBossManage(scene, now)
  return (
    <>
      <BossManageView
        fetchedAt={now.toISOString()}
        loading={false}
        characters={characters}
        selected={characters[0]!}
        mode={mode}
        showAllBosses={false}
        weeklyTrackedCount={items.length}
        difficultyOf={(bossKey) => items.flatMap((item) => (item.kind === 'boss' && item.bossKey === bossKey ? [item.difficulty] : []))[0] ?? null}
        partySettingOf={(bossKey, difficulty) => ({
          partySize: partySizes[partySizeKey(KANG_EUNHO.ocid, bossKey, difficulty)] ?? 1,
          shares: EVEN_SHARES,
        })}
        canSave={scene.dirty}
        saving={false}
        openedBossKey={scene.picking ? DEMO_BOSS_KEY : undefined}
        onBack={noop}
        onSelectCharacter={noop}
        onToggleShowAllBosses={noop}
        onToggleTracked={noop}
        onSelectDifficulty={noop}
        onOpenParty={noop}
        onSave={noop}
        onOpenCharacterManage={noop}
      />
      {scene.modal !== null && <DemoPartyModal partySize={scene.modal} now={now} />}
    </>
  )
}

export function UtilityDemo(): React.JSX.Element {
  return (
    <DemoPage page="Utility">
      <UtilityView onOpen={{ maspi: noop, itemSplit: noop, bossProfit: noop }} />
    </DemoPage>
  )
}

function DemoCalculatorMenu({ clearable }: { clearable: boolean }): React.JSX.Element {
  return <CalculatorMenu anchor={useAnchorRect('calculator-menu')} clearable={clearable} onImport={noop} onClear={noop} onClose={noop} />
}

export function CalculatorDemo({ scene, now }: { scene: CalculatorScene; now: Date }): React.JSX.Element {
  const board = demoCalculatorBoard(scene, now)
  return (
    <>
      <BossProfitCalculatorView
        board={board}
        onBack={noop}
        onOpenRecords={noop}
        onOpenPicker={noop}
        onOpenMenu={noop}
        onChangeBoss={noop}
        onOpenParty={noop}
        onSave={noop}
      />
      {scene.menu && <DemoCalculatorMenu clearable={board.selectedBosses.length > 0} />}
    </>
  )
}
