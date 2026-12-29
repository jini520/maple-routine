/**
 * 라우트 표. 화면 목록을 데이터로 두는 자리.
 *
 * 내비게이터를 손으로 적으면 화면 목록이 두 벌이 되고 하나를 빠뜨려도 아무 데서도 안 드러난다.
 * `RootNavigator` 가 이 표에서 파생된 이름 목록으로 화면을 그리고, 테스트가 표의 행 수와 그
 * 이름들이 실제로 열리는지를 함께 본다.
 *
 * `path` 는 RN 에서 안 쓰인다. 대조용으로 남긴다.
 *
 * 딥링크(`linking`)를 두지 말 것. 설정을 두면 이 표가 문서에서 동작으로 바뀌어 없던 진입
 * 경로가 생긴다.
 */

import type { NavigatorScreenParams } from '@react-navigation/native'
import type { LayerRouteName, TabRouteName } from '@maple-routine/core/navigation/route-names'

import type { ScreenKind } from '@maple-routine/core/features/screen-kind/kind'
import type { CashbookTradeTarget } from '@maple-routine/core/features/trade-history/target'
import type { IncomeCategoryKey } from '@maple-routine/core/lib/cashbook/categories'
import type { NoticeKind } from '@maple-routine/core/types/notice'
import type { BossCycle } from '@maple-routine/core/types/scheduler'

// 바의 상태 계산(`bar-groups.ts`)이 쓰는 이름이라 core 에 있다. 화면 쪽은 이 파일에서 가져온다.
export type { LayerRouteName, TabRouteName }

export type TabParamList = {
  Today: undefined
  Content: undefined
  Boss: undefined
  Appointments: undefined
  Profit: undefined
  Cashbook: CashbookParams | undefined
  Stats: undefined
  Inventory: undefined
  Utility: undefined
  /**
   * 캐릭터 관리 피커를 열어 둔 채로 이 탭에 보내는 파라미터. 보내는 쪽은 셋이다. 보스 수익의
   * 캐릭터 선택하러 가기, 컨텐츠·보스 스케줄러의 빈 상태 CTA.
   *
   * 파라미터가 스택에 남는다. 탭을 떠났다 돌아오면 그대로 살아 있으므로 화면이 `setParams` 로
   * 지운다(`SettingsScreen`).
   */
  Settings: { openPicker?: boolean } | undefined
}


/** 그룹 층에 서는 화면. 하위가 없는 그룹의 페이지들이다. */
export type GroupLayerParamList = {
  Today: undefined
  Utility: undefined
  Settings: { openPicker?: boolean } | undefined
}

export type ScheduleSubsParamList = {
  Content: undefined
  Boss: undefined
  Appointments: undefined
}

export type LedgerSubsParamList = {
  Profit: undefined
  Cashbook: CashbookParams | undefined
  Stats: undefined
  Inventory: undefined
}

export type LayerParamList = {
  Groups: NavigatorScreenParams<GroupLayerParamList> | undefined
  ScheduleSubs: NavigatorScreenParams<ScheduleSubsParamList> | undefined
  LedgerSubs: NavigatorScreenParams<LedgerSubsParamList> | undefined
}

/** 층 화면 셋. `LayerStack` 이 이 목록으로 `<Stack.Screen>` 을 그린다. */
export const LAYER_ROUTE_NAMES: readonly LayerRouteName[] = ['Groups', 'ScheduleSubs', 'LedgerSubs']

/**
 * 공지 상세가 받는 파라미터.
 *
 * `noticeId` 하나다. 알림 탭이 이 값을 그대로 넘긴다. 본문은 안 넘긴다. 넘기면 알림에서 온
 * 경로와 목록에서 온 경로가 서로 다른 내용을 그릴 수 있다.
 */
export interface NoticeDetailParams {
  noticeId: string
}

/** 계정 상세가 받는 파라미터. 계정은 스토어가 들고 있어 그 계정의 `key` 만 넘긴다. */
export interface AccountDetailParams {
  accountKey: string
  /** 참이면 열자마자 `API 키 변경` 시트를 띄운다. 429 모달의 `다른 키 입력` 이 준다 */
  openKeySheet?: boolean
}

/** 캐릭터 관리가 받는 파라미터. */
export interface CharactersParams {
  /** 드롭다운에 골라 둘 메이플 ID. 새 계정을 등록한 계정 관리가 준다 */
  mapleId: string
}

/** MVP 등급 이력 상세가 받는 파라미터. 이력은 스토어가 들고 있어 ID 만 넘긴다. */
export interface MvpGradeHistoryParams {
  accountId: string
}

/**
 * 가계부 탭에 보내는 파라미터. 둘 다 `Settings` 의 `openPicker` 처럼 스택에 남으므로 화면이 `setParams` 로 지운다(`CashbookScreen`).
 */
export interface CashbookParams {
  /** 이 분류의 새 수입 폼을 열어 둔 채로 연다. today 빠른 이동의 가계부 분류 칸이 보낸다 */
  incomeCategory?: IncomeCategoryKey
  /** 이 기록의 날짜를 고르고 수정 시트(드롭은 가격 입력 카드)를 연다. 거래 내역의 `거래로 이동` 이 보낸다 */
  trade?: CashbookTradeTarget
}

/** MASPI 상세 하나. 반지는 레벨 줄의 key 다 */
export interface MarketItemParams {
  itemKey: string
}

/**
 * 아이템 가격 입력이 여는 주기와 기간.
 *
 * 보스 수익의 떠 있는 버튼이 보던 값을 넘기고, today 타일은 안 넘긴다. 없으면 화면이 열리는 순간의
 * 주간 · 이번 주를 센다. 보스 수익 스토어의 `periodKey` 를 읽지 않는 것은 그 값이 계산해 둔 날짜
 * 글자라 보스 수익 화면이 없을 때 낡을 수 있어서다.
 */
export interface DropPriceParams {
  cycle: BossCycle
  periodKey: string
}

/** 파티 시간 정하기가 여는 리셋 주의 첫날. 파티 스케줄의 버튼이 보고 있는 주를 넘기고, 없으면 이번 주다 */
export interface PartyTimeParams {
  weekStart: string
  /** 열자마자 시간 정하기 시트를 띄울 파티. today 위젯의 파티 줄이 넘긴다 */
  partyId?: string
}

export type RootStackParamList = {
  /**
   * 앱을 열기 전 화면 다섯. 탭과 배타로 그려지고 **한 스택에 함께** 쌓인다. 앞으로 가면 밀고 뒤로 가면 빼서, 기기 뒤로가기와
   * 머리 줄의 뒤로가기 버튼이 하위 페이지와 같이 된다. 부팅 때 어디까지 쌓을지는 `features/app-entry` 의 `EntryStage` 가 정한다.
   */
  SignIn: undefined
  CharacterSetup: undefined
  MvpGradePick: undefined
  MvpGradeConfirm: undefined
  DataStartDate: undefined
  /**
   * 탭 레이어를 대신하는 화면 하나. 안에 층 스택과 바가 형제로 산다.
   *
   * 이름이 `Tabs` 가 아닌 것은 이 자리가 탭 내비게이터가 아니라 스택이고 탭이 그 스택의 각 단
   * 안에 있기 때문이다. 하위 페이지는 이것 위로 밀려 들어와 `Main` 통째를 밀어낸다. 바가 그
   * 안에 있으므로 탭바가 아래 화면과 한 덩어리로 밀려 나간다.
   */
  Main: NavigatorScreenParams<LayerParamList> | undefined
  ContentManage: undefined
  DropHistory: undefined
  DropPrice: DropPriceParams | undefined
  /** 파티 시간 정하기. 파티 스케줄의 ＋ 위 버튼이 연다 */
  PartyTime: PartyTimeParams | undefined
  /** 거래 내역. 가계부 머리의 `거래 내역` 이 연다 */
  TradeHistory: undefined
  SettingsReleaseNotes: undefined
  SettingsAbout: undefined
  /**
   * 아이템 분배 계산기. 유틸리티의 첫 도구다.
   *
   * 이 자리가 유틸리티의 구조를 정한다. 도구는 유틸리티 화면 안의 카드가 아니라 루트 스택에
   * 쌓이는 하위 페이지이고, 뒤에 오는 도구들이 그대로 물려받는다.
   */
  UtilityItemSplit: undefined
  /** MASPI 목록. 유틸리티 `데이터` 분류의 도구이고 today 의 MASPI 위젯도 연다 */
  UtilityMaspi: undefined
  /** MASPI 상세. 목록의 아이템 줄이 연다 */
  UtilityMaspiItem: MarketItemParams
  /** 주간 보스 수입 계산기. 유틸리티의 둘째 도구다 */
  UtilityBossProfitCalculator: undefined
  /** 주간 보스 수입 계산기의 계산 기록. 기록을 누르면 계산기로 돌아간다 */
  UtilityBossProfitCalculatorRecords: undefined
  /**
   * 캐릭터 관리. 두 층 + 드롭다운 + 순서 + 대표가 385px 모달 본문에 안 들어가 하위 페이지가 됐다.
   */
  SettingsCharacters: CharactersParams | undefined
  /** 계정 관리 목록. 넥슨 계정마다 행 하나와 그 계정의 메이플 ID 이름. 앱 설정의 `계정 관리` 행이 연다 */
  SettingsAccounts: undefined
  /** 넥슨 계정 하나의 상세. 메이플 ID 이름 칸과 API 키 행. 목록의 계정 행과 429 모달의 `다른 키 입력` 이 연다 */
  SettingsAccountDetail: AccountDetailParams
  /** 보스 관리. 스케줄러 하위 탭이던 것이 설정에서 여는 하위 페이지가 됐다 */
  BossManage: undefined
  /** 테마. 고르면 이 페이지만 바뀌고 `적용` 으로 앱 전체에 적용한다 */
  SettingsTheme: undefined
  /** 글자 크기. 고르면 이 페이지만 바뀌고 `적용` 으로 앱 전체에 적용한다 */
  SettingsTextSize: undefined
  /** 하단 탭 순서. 끌어서 놓은 순서는 이 페이지에만 보이고 `적용` 으로 바에 반영한다 */
  SettingsBarOrder: undefined
  /**
   * 공지 목록. **분류를 받아 그것만 그린다.**
   *
   * 분류가 다섯이 되면서 한 목록에 다 담으면 점검 안내와 캐시아이템이 섞인다. 소식 카드의
   * 행마다 자기 분류를 넘긴다. 안 넘기면 전부다.
   */
  SettingsNotices: { kinds?: NoticeKind[]; title?: string } | undefined
  /** 소식 알림 스위치 넷. 목록에서 떼어 냈다 - 분류마다 목록이 생겨 스위치가 갈 곳이 없어졌다. */
  SettingsNoticeAlerts: undefined
  /** MVP 등급 목록. 메이플 ID 마다 지금 등급 한 줄과 매주 확인 스위치. 앱 설정의 `MVP 등급` 행이 연다. */
  SettingsMvpGrade: undefined
  /** 메이플 ID 하나의 등급 이력. 목록의 `이력 N건 보기` 가 연다. */
  SettingsMvpGradeHistory: MvpGradeHistoryParams
  /**
   * 앱 설정. 더보기 머리의 톱니바퀴가 연다.
   *
   * 더보기 본문에서 떼어 낸 것은 그 탭이 든 셋(소식·응원·설정)의 성질이 달라서다. 셋을 한
   * 화면에 세우면 매일 보는 소식이 가끔 쓰는 설정에 밀려 내려간다.
   */
  AppSettings: undefined
  /** 공지 상세. 알림 탭이 곧장 여는 자리이고 목록에서도 들어간다. */
  SettingsNoticeDetail: NoticeDetailParams
}

export type StackRouteName = Exclude<
  keyof RootStackParamList,
  'SignIn' | 'CharacterSetup' | 'MvpGradePick' | 'MvpGradeConfirm' | 'DataStartDate' | 'Main'
>

/**
 * 한 경로가 RN 의 어느 자리로 갔는가.
 *
 * - `initial`. 처음 서 있는 탭.
 * - `root`. 루트 스택의 화면이되 탭이 아닌 것(로그인 · 캐릭터 설정). 탭과 배타로 그려진다.
 * - `tab`. 탭 열.
 * - `push`. 탭 위로 밀려 들어오는 하위 페이지. 루트 스택에 쌓인다.
 */
export type RouteTarget =
  | { readonly kind: 'initial'; readonly route: TabRouteName }
  | { readonly kind: 'root'; readonly route: 'SignIn' | 'CharacterSetup' | 'MvpGradePick' | 'MvpGradeConfirm' | 'DataStartDate' }
  | { readonly kind: 'tab'; readonly route: TabRouteName }
  | { readonly kind: 'push'; readonly route: StackRouteName }

export interface RouteRow {
/** 대조용 경로 이름표. `origin: 'rn'` 이면 옛 앱에 없던 화면이다. */
  readonly path: string
  /** 그 경로가 그리던 화면. 두 행이 같은 값을 가질 수 있다. */
  readonly screen: string
  readonly target: RouteTarget
  /**
   * 서버에서 받는 때를 가르는 화면 종류. 화면을 더할 때 여기서 정한다. 같은 화면을 가리키는 행은 같은 값을 적는다.
   *
   * - `record`. 기기 사이에 맞춰지는 기록이나 설정을 적고 고치는 화면.
   * - `view`. 내 기록을 모아 보기만 하는 화면.
   * - `other`. 모두에게 같은 데이터를 보이거나 기기에만 두는 값을 다루는 화면.
   * - `entry`. 앱을 열기 전의 화면. 이 구분 밖이다.
   */
  readonly screenKind: ScreenKind
  /**
   * 이 행이 어디서 왔는가.
   *
   * - `web`. 앞선 앱에 실제로 있던 경로.
   * - `rn`. 이 앱에서 새로 생긴 화면. `path` 는 대조가 아니라 이름표다.
   */
  readonly origin: 'web' | 'rn'
}

/**
 * 경로 이름표 → RN 의 자리. 화면이 늘면 여기도 함께 움직인다. 경로가 겹치지 않는 것을 테스트가 본다.
 */
export const ROUTE_TABLE: readonly RouteRow[] = [
  { path: '/', screen: 'ContentScreen', target: { kind: 'initial', route: 'Content' }, screenKind: 'record', origin: 'web' },
  // `path` 는 웹 시절의 기록이라 안 바꾼다. 그 경로가 실제로
  // 하던 일이 키 입력이라 지금 가리키는 화면이 로그인이다.
  {
    path: '/onboarding',
    screen: 'SignInScreen',
    target: { kind: 'root', route: 'SignIn' },
    screenKind: 'entry',
    origin: 'web',
  },
  // 짝인 루트 화면. 웹에는 없던 자리라 `origin: 'rn'` 이고 `path` 는 이름표다.
  {
    path: '/character-setup',
    screen: 'CharacterSetupScreen',
    target: { kind: 'root', route: 'CharacterSetup' },
    screenKind: 'entry',
    origin: 'rn',
  },
  // 캐릭터 설정 다음의 온보딩 화면 둘. 웹에는 없던 자리라 `path` 는 이름표다.
  {
    path: '/onboarding/mvp-grade',
    screen: 'MvpGradePickScreen',
    target: { kind: 'root', route: 'MvpGradePick' },
    screenKind: 'entry',
    origin: 'rn',
  },
  {
    path: '/onboarding/mvp-grade/confirm',
    screen: 'MvpGradeConfirmScreen',
    target: { kind: 'root', route: 'MvpGradeConfirm' },
    screenKind: 'entry',
    origin: 'rn',
  },
  // 온보딩 마지막 단계. 웹에는 없던 자리라 `path` 는 이름표다.
  {
    path: '/onboarding/data-start-date',
    screen: 'DataStartDateScreen',
    target: { kind: 'root', route: 'DataStartDate' },
    screenKind: 'entry',
    origin: 'rn',
  },

  {
    path: '/content',
    screen: 'ContentScreen',
    target: { kind: 'tab', route: 'Content' },
    screenKind: 'record',
    origin: 'web',
  },
  {
    path: '/content/manage',
    screen: 'ContentManageScreen',
    target: { kind: 'push', route: 'ContentManage' },
    screenKind: 'record',
    origin: 'web',
  },

  { path: '/boss', screen: 'BossScreen', target: { kind: 'tab', route: 'Boss' }, screenKind: 'record', origin: 'web' },
  {
    path: '/boss/manage',
    screen: 'BossManageScreen',
    target: { kind: 'push', route: 'BossManage' },
    screenKind: 'record',
    origin: 'web',
  },

  {
    path: '/profit',
    screen: 'BossProfitScreen',
    target: { kind: 'tab', route: 'Profit' },
    screenKind: 'record',
    origin: 'web',
  },
  {
    path: '/profit/drops',
    screen: 'DropHistoryScreen',
    target: { kind: 'push', route: 'DropHistory' },
    screenKind: 'record',
    origin: 'web',
  },
  {
    path: '/profit/prices',
    screen: 'DropPriceScreen',
    target: { kind: 'push', route: 'DropPrice' },
    screenKind: 'record',
    origin: 'web',
  },

  {
    path: '/settings',
    screen: 'SettingsScreen',
    target: { kind: 'tab', route: 'Settings' },
    screenKind: 'other',
    origin: 'web',
  },
  {
    path: '/settings/release-notes',
    screen: 'SettingsReleaseNotesScreen',
    target: { kind: 'push', route: 'SettingsReleaseNotes' },
    screenKind: 'other',
    origin: 'web',
  },
  {
    path: '/settings/about',
    screen: 'SettingsAboutScreen',
    target: { kind: 'push', route: 'SettingsAbout' },
    screenKind: 'other',
    origin: 'web',
  },
  // 여기부터 RN 에서 새로 생긴 화면. `path` 는 대조용이 아니라 이름표다. 탭 셋은 전부 진짜
  // 화면이다. today 는 위젯 격자 · 유틸리티는 도구 목록 · 가계부는 캘린더. 하위 페이지 둘도
  // 진짜 화면이다.
  { path: '/today', screen: 'TodayScreen', target: { kind: 'tab', route: 'Today' }, screenKind: 'view', origin: 'rn' },
  {
    path: '/appointments',
    screen: 'AppointmentsScreen',
    target: { kind: 'tab', route: 'Appointments' },
    screenKind: 'record',
    origin: 'rn',
  },
  {
    path: '/appointments/parties',
    screen: 'PartyTimeScreen',
    target: { kind: 'push', route: 'PartyTime' },
    screenKind: 'record',
    origin: 'rn',
  },
  {
    path: '/cashbook',
    screen: 'CashbookScreen',
    target: { kind: 'tab', route: 'Cashbook' },
    screenKind: 'record',
    origin: 'rn',
  },
  {
    path: '/cashbook/trades',
    screen: 'TradeHistoryScreen',
    target: { kind: 'push', route: 'TradeHistory' },
    screenKind: 'record',
    origin: 'rn',
  },
  { path: '/stats', screen: 'StatsScreen', target: { kind: 'tab', route: 'Stats' }, screenKind: 'view', origin: 'rn' },
  {
    path: '/inventory',
    screen: 'InventoryScreen',
    target: { kind: 'tab', route: 'Inventory' },
    screenKind: 'record',
    origin: 'rn',
  },
  {
    path: '/utility',
    screen: 'UtilityScreen',
    target: { kind: 'tab', route: 'Utility' },
    screenKind: 'other',
    origin: 'rn',
  },
  {
    path: '/utility/maspi',
    screen: 'MaspiScreen',
    target: { kind: 'push', route: 'UtilityMaspi' },
    screenKind: 'other',
    origin: 'rn',
  },
  {
    path: '/utility/maspi/item',
    screen: 'MaspiItemScreen',
    target: { kind: 'push', route: 'UtilityMaspiItem' },
    screenKind: 'other',
    origin: 'rn',
  },
  {
    path: '/utility/item-split',
    screen: 'ItemSplitScreen',
    target: { kind: 'push', route: 'UtilityItemSplit' },
    screenKind: 'other',
    origin: 'rn',
  },
  {
    path: '/utility/boss-profit-calculator',
    screen: 'BossProfitCalculatorScreen',
    target: { kind: 'push', route: 'UtilityBossProfitCalculator' },
    screenKind: 'other',
    origin: 'rn',
  },
  {
    path: '/utility/boss-profit-calculator/records',
    screen: 'BossProfitCalculatorRecordsScreen',
    target: { kind: 'push', route: 'UtilityBossProfitCalculatorRecords' },
    screenKind: 'other',
    origin: 'rn',
  },
  {
    path: '/settings/characters',
    screen: 'SettingsCharactersScreen',
    target: { kind: 'push', route: 'SettingsCharacters' },
    screenKind: 'record',
    origin: 'rn',
  },
  {
    path: '/settings/theme',
    screen: 'SettingsThemeScreen',
    target: { kind: 'push', route: 'SettingsTheme' },
    screenKind: 'other',
    origin: 'rn',
  },
  {
    path: '/settings/text-size',
    screen: 'SettingsTextSizeScreen',
    target: { kind: 'push', route: 'SettingsTextSize' },
    screenKind: 'other',
    origin: 'rn',
  },
  {
    path: '/settings/bar-order',
    screen: 'SettingsBarOrderScreen',
    target: { kind: 'push', route: 'SettingsBarOrder' },
    screenKind: 'record',
    origin: 'rn',
  },
  {
    path: '/settings/notices',
    screen: 'SettingsNoticesScreen',
    target: { kind: 'push', route: 'SettingsNotices' },
    screenKind: 'other',
    origin: 'rn',
  },
  {
    path: '/settings/notices/alerts',
    screen: 'SettingsNoticeAlertsScreen',
    target: { kind: 'push', route: 'SettingsNoticeAlerts' },
    screenKind: 'other',
    origin: 'rn',
  },
  {
    path: '/settings/accounts',
    screen: 'SettingsAccountsScreen',
    target: { kind: 'push', route: 'SettingsAccounts' },
    screenKind: 'record',
    origin: 'rn',
  },
  {
    path: '/settings/accounts/detail',
    screen: 'SettingsAccountDetailScreen',
    target: { kind: 'push', route: 'SettingsAccountDetail' },
    screenKind: 'record',
    origin: 'rn',
  },
  {
    path: '/settings/mvp-grade',
    screen: 'SettingsMvpGradeScreen',
    target: { kind: 'push', route: 'SettingsMvpGrade' },
    screenKind: 'record',
    origin: 'rn',
  },
  {
    path: '/settings/mvp-grade/history',
    screen: 'SettingsMvpGradeHistoryScreen',
    target: { kind: 'push', route: 'SettingsMvpGradeHistory' },
    screenKind: 'record',
    origin: 'rn',
  },
  {
    path: '/settings/app',
    screen: 'AppSettingsScreen',
    target: { kind: 'push', route: 'AppSettings' },
    screenKind: 'record',
    origin: 'rn',
  },
  {
    path: '/settings/notices/detail',
    screen: 'SettingsNoticeDetailScreen',
    target: { kind: 'push', route: 'SettingsNoticeDetail' },
    screenKind: 'other',
    origin: 'rn',
  },
]

const SCREEN_KIND_BY_ROUTE: ReadonlyMap<string, ScreenKind> = new Map(ROUTE_TABLE.map((row) => [row.target.route, row.screenKind]))

/**
 * 화면 이름의 종류. 표에 없는 이름과 화면이 없을 때는 `null` 이다.
 *
 * @example setScreenKind(screenKindOfRoute(navigationRef.getCurrentRoute()?.name))
 */
export function screenKindOfRoute(name: string | undefined): ScreenKind | null {
  return (name === undefined ? undefined : SCREEN_KIND_BY_ROUTE.get(name)) ?? null
}

/** 하위 페이지 이름. `RootNavigator` 가 이 목록으로 `<Stack.Screen>` 을 그린다. */
export const STACK_ROUTE_NAMES: readonly StackRouteName[] = ROUTE_TABLE.flatMap((row) =>
  row.target.kind === 'push' ? [row.target.route] : [],
)

/**
 * 탭 내비게이터가 그리는 화면 이름 열. 표에서 파생한다.
 *
 * 라벨은 여기 없다. 라벨은 그룹과 함께 `bar-groups.ts` 의 `BAR_GROUPS` 가 갖는다. 바가 라벨을
 * 두 층(그룹 이름 · 하위 이름)으로 쓰기 때문에 여기에도 두면 같은 문구가 두 벌이 된다.
 */
export const TAB_ROUTE_NAMES: readonly TabRouteName[] = ROUTE_TABLE.flatMap((row) =>
  row.target.kind === 'tab' ? [row.target.route] : [],
)

/**
 * 처음 서 있는 탭. 표의 `/` 행과 갈렸다.
 *
 * 타입이 `TabRouteName` 이 아니라 `keyof GroupLayerParamList` 다. 앱은 탭 열 중 하나가
 * 아니라 그룹 층의 첫 화면에서 시작한다. 하위 층은 push 로만 열리므로, 여기에 하위 페이지를
 * 적을 수 있으면 앱을 켰는데 스택이 한 단 깊은 상태가 표현돼 버린다.
 *
 * 표의 `/` 행은 여전히 `Content` 를 가리킨다. 그것과 이 앱이 어디서 시작하는가 는 다른 축이라
 * `routes.test.ts` 가 양쪽을 함께 고정한다.
 */
export const INITIAL_TAB_ROUTE: keyof GroupLayerParamList = 'Today'

/**
 * 층 스택 내비게이터의 이름. `getParent` 로 **그 스택만** 짚는 데 쓴다.
 *
 * 이름이 필요한 이유는 `popToTop` 이 바닥에서 무동작이 아니기 때문이다. 라우터가 그 액션을
 * 처리하지 못하면 위로 전파되고, 아무도 안 받으면 개발 모드에서 `not handled by any navigator`
 * 경고가 뜬다(today 위젯 타일을 누를 때 실제로 났다). 층 스택의 깊이를 먼저 보고 부른다.
 */
export const LAYER_STACK_ID = 'LayerStack'
