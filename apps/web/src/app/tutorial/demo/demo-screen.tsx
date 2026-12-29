import { GivenMvpGrades } from '@maple-routine/core/features/mvp-grade/store'
import { DEMO_MVP_GRADES, DEMO_SAVED_TOAST } from '@maple-routine/core/features/tutorial/demo/bosses'
import { appointments, bossProfit, calculator, cashbook, type DemoScene } from '@maple-routine/core/features/tutorial/demo/scenes'
import { TUTORIAL_EXIT_ROW } from '@maple-routine/core/features/tutorial/placement'
import { useMemo, type CSSProperties, type ReactNode, type Ref } from 'react'

import { SCROLLBAR_GAP_PROPERTY } from '../../../components/organisms/ModalFrame'
import { ToastList } from '../../../components/organisms/ToastStack'
import { useFrame } from '../../../frame/use-frame'
import { DemoStage } from '../../../lib/demo-stage'
import type { ViewportSize } from '../../../lib/use-viewport-size'
import { AccountsDemo, AppSettingsDemo } from './accounts-demo'
import {
  BossManagePageDemo,
  BossManageWindowDemo,
  BossProfitDemo,
  CalculatorDemo,
  CalculatorRecordsDemo,
  DropRecordDemo,
  MenuDrawerDemo,
  PartySizeDemo,
  UtilityDemo,
} from './boss-demo'
import { CashbookDemo, CellMenuDemo, IncomeSheetDemo, InventoryPageDemo, InventoryWindowDemo, SaleSheetDemo } from './cashbook-demo'
import { DemoPage } from './demo-page'
import { noop } from './demo-props'
import { AppointmentsDemo, AppointmentSheetDemo, PartyTimeDemo } from './party-demo'
import { MoreDemo, TodayDemo } from './today-demo'

/** 장면 하나의 그림 */
interface DemoView {
  /** 페이지의 이름. 같은 이름이 이어지면 스크롤한 위치가 그대로다 */
  readonly page: string
  readonly under: ReactNode
  /** 페이지 위에 연 창과 메뉴 */
  readonly over?: ReactNode
}

function viewOf(scene: DemoScene, phone: boolean, now: Date, size: ViewportSize | null): DemoView {
  switch (scene.screen) {
    case 'today':
      return { page: 'today', under: <TodayDemo now={now} />, over: scene.drawer ? <MenuDrawerDemo pathname="/today" /> : null }
    case 'more':
      return { page: 'more', under: <MoreDemo /> }
    case 'accounts':
      return { page: 'settings', under: <AppSettingsDemo now={now} />, over: <AccountsDemo scene={scene} /> }
    case 'boss-profit':
      return {
        page: 'profit',
        under: <BossProfitDemo scene={scene} now={now} />,
        over: (
          <>
            {scene.modal === null ? null : <PartySizeDemo partySize={scene.modal} now={now} />}
            {scene.sheet === null ? null : <DropRecordDemo picked={scene.sheet === 'picked'} now={now} />}
          </>
        ),
      }
    case 'boss-manage': {
      const partySize = scene.modal === null ? null : <PartySizeDemo partySize={scene.modal} now={now} />
      if (phone) return { page: 'boss-manage', under: <BossManagePageDemo scene={scene} now={now} />, over: partySize }
      return {
        page: 'profit',
        under: <BossProfitDemo scene={bossProfit({ partySize: 2 })} now={now} />,
        over: (
          <>
            <BossManageWindowDemo scene={scene} now={now} />
            {partySize}
          </>
        ),
      }
    }
    case 'utility':
      if (!phone) return { page: 'utility', under: <UtilityDemo /> }
      return {
        page: 'profit',
        under: <BossProfitDemo scene={bossProfit({ open: false, partySize: 2, otherCleared: true })} now={now} />,
        over: <MenuDrawerDemo pathname="/profit" />,
      }
    case 'calculator':
      return { page: 'calculator', under: <CalculatorDemo scene={scene} now={now} />, over: scene.saved ? <ToastList toasts={[DEMO_SAVED_TOAST]} onDismiss={noop} /> : null }
    case 'calculator-records':
      return {
        page: 'calculator',
        under: <CalculatorDemo scene={calculator({ filled: 2, second: true })} now={now} />,
        over: <CalculatorRecordsDemo now={now} />,
      }
    case 'appointments': {
      const sheet = scene.sheet === null ? null : <AppointmentSheetDemo sheet={scene.sheet} now={now} />
      if (phone && sheet !== null) return { page: 'party', under: <DemoPage pathname="/appointments">{sheet}</DemoPage> }
      return { page: 'appointments', under: <AppointmentsDemo scene={scene} now={now} />, over: sheet }
    }
    case 'party-time': {
      const sheet = <PartyTimeDemo scene={scene} now={now} />
      if (phone) return { page: 'party', under: <DemoPage pathname="/appointments">{sheet}</DemoPage> }
      return { page: 'appointments', under: <AppointmentsDemo scene={appointments({ repeated: true, saved: true, decided: scene.decided })} now={now} />, over: sheet }
    }
    case 'cashbook':
      return {
        page: 'cashbook',
        under: <CashbookDemo scene={scene} now={now} />,
        over: scene.sheet === null ? null : <IncomeSheetDemo scene={scene} now={now} />,
      }
    case 'inventory': {
      const opened = (
        <>
          {scene.menu ? <CellMenuDemo /> : null}
          {scene.sheet ? <SaleSheetDemo /> : null}
        </>
      )
      if (phone) return { page: 'inventory', under: <InventoryPageDemo scene={scene} />, over: opened }
      return {
        page: 'cashbook',
        under: <CashbookDemo scene={cashbook({ sold: true })} now={now} inventoryOpen />,
        over: (
          <>
            {size === null ? null : <InventoryWindowDemo scene={scene} size={size} />}
            {opened}
          </>
        ),
      }
    }
  }
}

/** 종료 줄 아래의 상자. `transform` 이 있어 화면에 붙는 창과 단추도 이 상자를 기준으로 선다. 데모에는 스크롤 막대가 없어 그 폭을 비우지 않는다 */
const BELOW_EXIT_ROW = { top: TUTORIAL_EXIT_ROW, transform: 'translateZ(0)', [SCROLLBAR_GAP_PROPERTY]: '0px' } as CSSProperties

/**
 * 튜토리얼이 보여 주는 데모 화면. 장면 하나를 실제 페이지가 쓰는 부품으로 그린다.
 *
 * 누름은 튜토리얼 층이 받고 이 상자는 `inert` 라 눌리지도 초점을 받지도 않는다. 창 · 메뉴가 화면 기준으로 놓여서 화면 전체를 덮는 층 안에
 * 두어야 한다.
 *
 * @param props.boxRef 안에서 가리킬 곳을 찾을 상자
 * @param props.now 데모의 지금. `demoNowOf` 로 구한 하나를 끝까지 준다
 * @param props.size 층의 크기. 재기 전에는 `null` 이다
 * @param props.moves 거짓이면(움직임 줄이기) 페이지가 바로 바뀐다
 * @example <DemoScreen boxRef={demo} scene={run.moves[run.index]!.scene} now={now} size={size} moves={moves} />
 */
export function DemoScreen({
  boxRef,
  scene,
  now,
  size,
  moves,
}: {
  readonly boxRef?: Ref<HTMLDivElement>
  readonly scene: DemoScene
  readonly now: Date
  readonly size: ViewportSize | null
  readonly moves: boolean
}) {
  const frame = useFrame()
  const stage = useMemo(() => ({ nowMs: now.getTime() }), [now])
  const box = size === null ? null : { ...size, height: size.height - TUTORIAL_EXIT_ROW }
  const { page, under, over } = viewOf(scene, frame === 'phone', now, box)
  return (
    <div ref={boxRef} data-tutorial-demo="" data-frame={frame} inert className="absolute inset-x-0 bottom-0 isolate" style={BELOW_EXIT_ROW}>
      <div key={page} className={moves ? 'animate-tutorial-page' : undefined}>
        <DemoStage.Provider value={stage}>
          <GivenMvpGrades.Provider value={DEMO_MVP_GRADES}>
            {under}
            {over}
          </GivenMvpGrades.Provider>
        </DemoStage.Provider>
      </div>
    </div>
  )
}
