/**
 * 위젯 열의 표의 브라우저 판. 존재 · 폭 · 목적지가 앱 판과 같고, 그림만 브라우저 판 위젯을 가리킨다. 격자는 배치(`layout.ts`)의 id 로
 * 이 표에서 그림을 찾는다
 */

import type { WidgetDefinition, WidgetId } from '../../../../src/app/today/widgets/types'
import { CrystalLimitWidget } from './CrystalLimitWidget'
import { MaspiWidget } from './MaspiWidget'
import { NextPartyScheduleWidget } from './NextPartyScheduleWidget'
import { QuickLinksWidget } from './QuickLinksWidget'
import { RemainingScheduleWidget } from './RemainingScheduleWidget'
import { RepresentativeCharacterWidget } from './RepresentativeCharacterWidget'
import { ResetCountdownWidget } from './ResetCountdownWidget'
import { SharedContentsWidget } from './SharedContentsWidget'
import { TopValuableItemWidget } from './TopValuableItemWidget'
import { UnpricedDropsWidget } from './UnpricedDropsWidget'
import { WeeklyIncomeWidget } from './WeeklyIncomeWidget'

export const WIDGETS: readonly WidgetDefinition[] = [
  { id: 'representative-character', width: 4, Component: RepresentativeCharacterWidget },
  // 칸마다 갈 곳이 달라 타일 전체는 누를 수 없다.
  { id: 'quick-links', width: 4, Component: QuickLinksWidget },
  { id: 'maspi', width: 4, target: 'UtilityMaspi', Component: MaspiWidget },
  { id: 'shared-contents', width: 4, Component: SharedContentsWidget },
  { id: 'remaining-schedule', width: 4, Component: RemainingScheduleWidget },
  // 위젯 안에서 세그먼트와 캐릭터 줄을 누르므로 타일 전체는 누를 수 없다.
  { id: 'weekly-income', width: 4, Component: WeeklyIncomeWidget },
  { id: 'top-valuable-item', width: 2, target: 'DropPrice', Component: TopValuableItemWidget },
  { id: 'crystal-limit', width: 2, target: 'Profit', Component: CrystalLimitWidget },
  { id: 'reset-countdown', width: 2, Component: ResetCountdownWidget },
  { id: 'unpriced-drops', width: 2, target: 'DropPrice', Component: UnpricedDropsWidget },
  {
    id: 'next-party-schedule',
    width: 4,
    // 보여 줄 회차가 없으면 맨 아래 줄로 내려가 새 스케줄 등록 칸을 그린다. 이번 주 시간을 정할 파티가 있으면 그 일이 보이도록
    // 제자리에 남는다.
    placeLast: (data) => data.nextParty.length === 0 && data.undecidedParties.length === 0,
    Component: NextPartyScheduleWidget,
  },
]

export const WIDGET_BY_ID: Readonly<Record<WidgetId, WidgetDefinition>> = Object.fromEntries(
  WIDGETS.map((widget) => [widget.id, widget]),
) as Record<WidgetId, WidgetDefinition>

/** 검증이 읽는 폭 표. 손으로 적으면 같은 목록이 두 벌이 되어 표에서 파생시킨다 */
export const WIDGET_WIDTH_BY_ID: Readonly<Record<WidgetId, number>> = Object.fromEntries(
  WIDGETS.map((widget) => [widget.id, widget.width]),
) as Record<WidgetId, number>
