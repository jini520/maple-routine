/**
 * 튜토리얼이 보여 주는 데모 화면. 장면 하나를 실제 화면이 쓰는 부품으로 그린다.
 *
 * 누름은 튜토리얼 층이 받고, 여기 부품에는 아무 일도 하지 않는 함수를 준다. 창 기준으로 놓이는 부품이 있어 창 전체를 덮어야 한다.
 */
import { useMemo, useState, type ReactNode } from 'react'
import { StyleSheet, View } from 'react-native'

import { GivenMvpGrades } from '@maple-routine/core/features/mvp-grade/store'
import { DEMO_MVP_GRADES } from '@maple-routine/core/features/tutorial/demo/bosses'
import { demoNowOf } from '@maple-routine/core/features/tutorial/demo/characters'
import type { DemoScene } from '@maple-routine/core/features/tutorial/demo/scenes'

import { ThemeBackdrop } from '../../../components/templates/ThemeBackdrop/ThemeBackdrop'
import { DemoStage } from '../../../lib/demo-stage'
import { AnimatedView } from '../../../lib/nativewind-interop'
import { APPEAR_PAGE } from '../tutorial-motion'
import { AccountsDemo } from './AccountsDemo'
import { BossManageDemo, BossProfitDemo, CalculatorDemo, CalculatorRecordsDemo, UtilityDemo } from './BossDemo'
import { CashbookDemo, InventoryDemo } from './CashbookDemo'
import { demoTargetsOf } from './demo-targets'
import { AppointmentsDemo, PartyTimeDemo } from './PartyDemo'
import { MoreDemo, TodayDemo } from './TodayDemo'

function pageOf(scene: DemoScene, now: Date): ReactNode {
  switch (scene.screen) {
    case 'today':
      return <TodayDemo now={now} />
    case 'more':
      return <MoreDemo />
    case 'accounts':
      return <AccountsDemo scene={scene} />
    case 'boss-profit':
      return <BossProfitDemo scene={scene} now={now} />
    case 'boss-manage':
      return <BossManageDemo scene={scene} now={now} />
    case 'utility':
      return <UtilityDemo />
    case 'calculator':
      return <CalculatorDemo scene={scene} now={now} />
    case 'calculator-records':
      return <CalculatorRecordsDemo now={now} />
    case 'appointments':
      return <AppointmentsDemo scene={scene} now={now} />
    case 'party-time':
      return <PartyTimeDemo scene={scene} now={now} />
    case 'cashbook':
      return <CashbookDemo scene={scene} now={now} />
    case 'inventory':
      return <InventoryDemo scene={scene} now={now} />
  }
}

/**
 * @param props.rises 시트가 이번 장면에서 처음 열리나
 * @param props.moves 거짓이면(움직임 줄이기) 페이지가 바로 바뀐다
 */
export function TutorialDemo({ scene, rises, moves }: { scene: DemoScene; rises: boolean; moves: boolean }): React.JSX.Element {
  const [now] = useState(() => demoNowOf(new Date()))
  const stage = useMemo(() => ({ nowMs: now.getTime(), targets: demoTargetsOf(scene, now), rises }), [scene, now, rises])

  return (
    <View testID="tutorial-demo" aria-hidden pointerEvents="none" className="bg-bg" style={StyleSheet.absoluteFill}>
      <ThemeBackdrop />
      <AnimatedView key={scene.screen} style={[StyleSheet.absoluteFill, moves && APPEAR_PAGE]}>
        <DemoStage.Provider value={stage}>
          <GivenMvpGrades.Provider value={DEMO_MVP_GRADES}>{pageOf(scene, now)}</GivenMvpGrades.Provider>
        </DemoStage.Provider>
      </AnimatedView>
    </View>
  )
}
