/**
 * 사용 로그에 적는 화면 이름. 앱 경로 표의 같은 주소에 있는 라우트 이름이라, 관리 화면의 화면별 표가 같은 화면을 앱과 한 줄로 센다.
 *
 * 비로그인 홈(`/`)과 넥슨 로그인에서 돌아오는 주소, 공지 · 개발 노트 · 자주 묻는 질문의 글 주소와 `/settings/faq` 는 앱에 없는 화면이라
 * 넣지 않는다. 앱 경로 표는 앱에만 있어, 같은지는 루트의 `__tests__/web-routes.test.ts` 가 본다.
 */
export const USAGE_SCREENS: ReadonlyMap<string, string> = new Map([
  ['/appointments', 'Appointments'],
  ['/boss', 'Boss'],
  ['/boss/manage', 'BossManage'],
  ['/cashbook', 'Cashbook'],
  ['/cashbook/trades', 'TradeHistory'],
  ['/content', 'Content'],
  ['/inventory', 'Inventory'],
  ['/profit', 'Profit'],
  ['/settings', 'Settings'],
  ['/settings/app', 'AppSettings'],
  ['/settings/notices', 'SettingsNotices'],
  ['/settings/release-notes', 'SettingsReleaseNotes'],
  ['/stats', 'Stats'],
  ['/today', 'Today'],
  ['/utility', 'Utility'],
  ['/utility/boss-profit-calculator', 'UtilityBossProfitCalculator'],
  ['/utility/item-split', 'UtilityItemSplit'],
  ['/utility/maspi', 'UtilityMaspi'],
])
