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

import { DropPriceButton } from '../../../components/molecules/DropPriceButton'
import { BossManageContent, BossManageWindow, useBossManage, type BossManageSource } from '../../../components/organisms/BossManageModal'
import { PartySizeModal } from '../../../components/organisms/PartySizeModal'
import { WebMenuDrawer } from '../../../components/organisms/WebMenuDrawer'
import { BossManageBody } from '../../../components/templates/BossManageBody'
import { UtilityHomeBody } from '../../../components/templates/UtilityHomeBody'
import { ProfitView } from '../../profit/profit-view'
import { BossProfitCalculatorView } from '../../utility/boss-profit-calculator/boss-profit-calculator-view'
import { DemoPage } from './demo-page'
import { noop } from './demo-props'

const EVEN_SHARES = { crystalMyShare: null, crystalSharesTotal: null, splitFeePercent: null } as const

/** 인원을 고치는 보스의 인원 창 */
export function PartySizeDemo({ partySize, now }: { readonly partySize: DemoPartySize; readonly now: Date }) {
  const { row } = demoBossProfit(bossProfit(), now)
  return (
    <PartySizeModal
      // 창은 받은 인원을 처음에만 읽는다.
      key={partySize}
      bossKey={row.bossKey}
      bossName={row.bossName}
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

export function BossProfitDemo({ scene, now }: { readonly scene: BossProfitScene; readonly now: Date }) {
  const { periodKey, groups, partyPlans } = demoBossProfit(scene, now)
  return (
    <DemoPage pathname="/profit">
      <ProfitView
        faq={null}
        fetchedAt={now.toISOString()}
        now={now}
        tab="weekly"
        periodKey={periodKey}
        status="cards"
        groups={groups}
        dropsByRowKey={{}}
        partyPlans={partyPlans}
        issues={{}}
        monthlyCrystals={null}
        mapleIds={null}
        canGoPrevious
        selectedOcid={KANG_EUNHO.ocid}
        isOpen={(ocid) => scene.open && ocid === KANG_EUNHO.ocid}
        dropPrice={<DropPriceButton unpriced={0} onClick={noop} />}
        onSelectTab={noop}
        onPrevious={noop}
        onNext={noop}
        onCurrent={noop}
        onRetry={noop}
        onSelectCard={noop}
        onToggleCard={noop}
        onOpenManage={noop}
        onEditParty={noop}
        onOpenDrops={noop}
      />
    </DemoPage>
  )
}

/** 데모의 보스 관리가 읽는 값. 자동 모드는 등록한 난이도를 보여서, 고른 난이도로 등록한 것으로 준다 */
function useManageSource(scene: BossManageScene, now: Date): BossManageSource {
  const mode = useTrackingModeStore((state) => state.mode)
  const { characters, items, partySizes, difficulty } = demoBossManage(scene, now)
  return {
    characters: characters.map((character) => ({
      ...character,
      weeklyBosses: character.weeklyBosses.map((boss) => (boss.bossKey === DEMO_BOSS_KEY ? { ...boss, difficulty } : boss)),
    })),
    mode,
    gradeContext: null,
    partySizes: { ...partySizes },
    partyShares: {},
    manualTrackedByOcid: { [KANG_EUNHO.ocid]: [...items] },
    saveBossManageDraft: async () => ({ status: 'saved' }),
  }
}

function useDemoManage(scene: BossManageScene, now: Date) {
  const source = useManageSource(scene, now)
  const { content } = useBossManage(KANG_EUNHO.ocid, source)
  return { characters: source.characters, content: { ...content, openKey: scene.picking ? DEMO_BOSS_KEY : null } }
}

/** 넓음 · 중간 폭에서 보스 수입 위에 여는 보스 관리 창 */
export function BossManageWindowDemo({ scene, now }: { readonly scene: BossManageScene; readonly now: Date }) {
  const { content } = useDemoManage(scene, now)
  return <BossManageWindow {...content} canSave={scene.dirty} saving={false} onSave={noop} onClose={noop} />
}

/** 좁은 폭에서 본문 자리에 서는 보스 관리 */
export function BossManagePageDemo({ scene, now }: { readonly scene: BossManageScene; readonly now: Date }) {
  const { characters, content } = useDemoManage(scene, now)
  return (
    <DemoPage pathname="/profit">
      <BossManageBody
        faq={null}
        state={{
          kind: 'ready',
          characters: characters.map((character) => ({
            ocid: character.ocid,
            name: character.characterName,
            level: character.level ?? null,
            imageUrl: character.imageUrl ?? null,
            worldKey: character.worldKey ?? null,
            unavailable: false,
          })),
          selectedOcid: KANG_EUNHO.ocid,
          onSelect: noop,
          panel: <BossManageContent {...content} />,
          save: { canSave: scene.dirty, saving: false, onSave: noop },
        }}
        onBack={noop}
      />
    </DemoPage>
  )
}

/** 넓음 · 중간 폭에서 상단 바에 도구 칸이 펴져 있는 유틸리티 페이지 */
export function UtilityDemo() {
  return (
    <DemoPage pathname="/utility">
      <UtilityHomeBody faq={null} />
    </DemoPage>
  )
}

/** 좁은 폭에서 보스 수입 위에 여는 메뉴 서랍 */
export function MenuDrawerDemo() {
  return <WebMenuDrawer pathname="/profit" signedIn onClose={noop} onSignInPress={noop} />
}

export function CalculatorDemo({ scene, now }: { readonly scene: CalculatorScene; readonly now: Date }) {
  const board = demoCalculatorBoard(scene, now)
  return (
    <DemoPage pathname="/utility/boss-profit-calculator">
      <BossProfitCalculatorView
        faq={null}
        board={board}
        selected={board.selected!}
        menuOpened={scene.menu}
        onOpenRecords={noop}
        onSave={noop}
        onOpenPicker={noop}
        onImport={noop}
        onReset={noop}
        onChangeDifficulty={noop}
        onChangePartySize={noop}
        onOpenParty={noop}
      />
    </DemoPage>
  )
}
