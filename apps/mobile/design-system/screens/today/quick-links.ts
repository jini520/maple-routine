/**
 * 빠른 이동의 가는 곳 · 아이콘 · 칸 색의 브라우저 판. 칸은 모두 열 수 있는 것으로 그리고, 누르면 아무 일도 없는 멈춘 장면
 */
import type { IconProps } from '../../../src/components/atoms/Icon/icon-base'
import type { RootStackParamList, StackRouteName, TabRouteName } from '../../../src/navigation/routes'
import type { IncomeCategoryKey } from '@maple-routine/core/lib/cashbook/categories'
import { withAlpha } from '@maple-routine/core/lib/color'
import type { QuickLinkId } from '@maple-routine/core/types/quick-links'

import {
  BackpackIcon,
  BellRingIcon,
  CalculatorIcon,
  CalendarClockIcon,
  ChartNoAxesCombinedIcon,
  CrosshairIcon,
  CrownIcon,
  DivideIcon,
  GearIcon,
  GemIcon,
  HammerIcon,
  IdCardIcon,
  ListChecksIcon,
  MegaphoneIcon,
  PaletteIcon,
  ProfitIcon,
  ReceiptTextIcon,
  SlidersHorizontalIcon,
  SwordsIcon,
  TrendingUpIcon,
  UserRoundIcon,
  WalletIcon,
} from '../../parts/atoms/Icon'
import { useThemeAppearance } from '../../theme'

/** 인자 없이 열리는 하위 페이지 */
type ParamlessRoute = { [K in StackRouteName]: undefined extends RootStackParamList[K] ? K : never }[StackRouteName]

/** `income` 은 가계부 탭으로 가서 그 분류의 새 수입 폼을 여는 곳 */
export type QuickLinkTarget =
  | { kind: 'tab'; page: TabRouteName }
  | { kind: 'push'; route: ParamlessRoute }
  | { kind: 'income'; category: IncomeCategoryKey }

export const QUICK_LINK_TARGETS: Readonly<Record<QuickLinkId, QuickLinkTarget>> = {
  appointments: { kind: 'tab', page: 'Appointments' },
  content: { kind: 'tab', page: 'Content' },
  boss: { kind: 'tab', page: 'Boss' },
  profit: { kind: 'tab', page: 'Profit' },
  cashbook: { kind: 'tab', page: 'Cashbook' },
  'trade-history': { kind: 'push', route: 'TradeHistory' },
  stats: { kind: 'tab', page: 'Stats' },
  inventory: { kind: 'tab', page: 'Inventory' },
  utility: { kind: 'tab', page: 'Utility' },
  'income-hunting': { kind: 'income', category: 'hunting' },
  'income-hunt-loot-sale': { kind: 'income', category: 'hunt_loot_sale' },
  'boss-manage': { kind: 'push', route: 'BossManage' },
  characters: { kind: 'push', route: 'SettingsCharacters' },
  accounts: { kind: 'push', route: 'SettingsAccounts' },
  maspi: { kind: 'push', route: 'UtilityMaspi' },
  'item-split': { kind: 'push', route: 'UtilityItemSplit' },
  'boss-profit-calculator': { kind: 'push', route: 'UtilityBossProfitCalculator' },
  'mvp-grade': { kind: 'push', route: 'SettingsMvpGrade' },
  notices: { kind: 'push', route: 'SettingsNotices' },
  'notice-alerts': { kind: 'push', route: 'SettingsNoticeAlerts' },
  theme: { kind: 'push', route: 'SettingsTheme' },
  'app-settings': { kind: 'push', route: 'AppSettings' },
}

export const QUICK_LINK_ICONS: Readonly<Record<QuickLinkId, React.ComponentType<IconProps>>> = {
  appointments: CalendarClockIcon,
  content: ListChecksIcon,
  boss: SwordsIcon,
  profit: ProfitIcon,
  cashbook: WalletIcon,
  'trade-history': ReceiptTextIcon,
  stats: TrendingUpIcon,
  inventory: BackpackIcon,
  utility: HammerIcon,
  'income-hunting': CrosshairIcon,
  'income-hunt-loot-sale': GemIcon,
  'boss-manage': SlidersHorizontalIcon,
  characters: UserRoundIcon,
  accounts: IdCardIcon,
  maspi: ChartNoAxesCombinedIcon,
  'item-split': DivideIcon,
  'boss-profit-calculator': CalculatorIcon,
  'mvp-grade': CrownIcon,
  notices: MegaphoneIcon,
  'notice-alerts': BellRingIcon,
  theme: PaletteIcon,
  'app-settings': GearIcon,
}

/** 칸의 원 바탕과 아이콘이 쓰는 `primary` 투명도. 어두운 바탕에서는 같은 투명도가 더 흐려 보여 더 올린다 */
const QUICK_LINK_ALPHA = {
  light: { tint: 0.06, ink: 0.55 },
  dark: { tint: 0.08, ink: 0.7 },
} as const

export function useQuickLinkColors(): { tint: string; ink: string } {
  const { definition } = useThemeAppearance()
  const alpha = QUICK_LINK_ALPHA[definition.mode]
  return { tint: withAlpha(definition.primary, alpha.tint), ink: withAlpha(definition.primary, alpha.ink) }
}

/** 칸을 지금 열 수 있는지 가르는 함수. 멈춘 장면은 모든 칸을 그린다 */
export function useCanOpenQuickLink(): (id: QuickLinkId) => boolean {
  return () => true
}

/** 칸 하나를 누를 때 부르는 함수. 멈춘 장면이라 아무 화면도 열지 않는다 */
export function useOpenQuickLink(): (id: QuickLinkId) => void {
  return () => {}
}
