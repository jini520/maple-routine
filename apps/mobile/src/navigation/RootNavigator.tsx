import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { useAppEntryStore } from '@maple-routine/core/features/app-entry/store'

import { DropHistoryScreen } from '../app/boss-profit/DropHistoryScreen'
import { DropPriceScreen } from '../app/boss-profit/DropPriceScreen'
import { PartyTimeScreen } from '../app/party-appointments/PartyTimeScreen'
import { TradeHistoryScreen } from '../app/trade-history/TradeHistoryScreen'
import { ContentManageScreen } from '../app/content-scheduler/ContentManageScreen'
import { SignInScreen } from '../app/auth/SignInScreen'
import { CharacterSetupScreen } from '../app/character-setup/CharacterSetupScreen'
import { DataStartDateScreen } from '../app/data-start-date/DataStartDateScreen'
import { MvpGradeConfirmScreen, MvpGradePickScreen } from '../app/mvp-grade/MvpGradeOnboarding'
import { SettingsAboutScreen } from '../app/settings/SettingsAboutScreen'
import { SettingsAccountDetailScreen } from '../app/settings/SettingsAccountDetailScreen'
import { SettingsAccountsScreen } from '../app/settings/SettingsAccountsScreen'
import { SettingsCharactersScreen } from '../app/settings/SettingsCharactersScreen'
import { BossManageScreen } from '../app/boss-scheduler/BossManageScreen'
import { SettingsNoticeDetailScreen } from '../app/settings/SettingsNoticeDetailScreen'
import { SettingsNoticesScreen } from '../app/settings/SettingsNoticesScreen'
import { SettingsNoticeAlertsScreen } from '../app/settings/SettingsNoticeAlertsScreen'
import { SettingsBarOrderScreen } from '../app/settings/SettingsBarOrderScreen'
import { SettingsTextSizeScreen } from '../app/settings/SettingsTextSizeScreen'
import { SettingsThemeScreen } from '../app/settings/SettingsThemeScreen'
import { SettingsMvpGradeScreen } from '../app/settings/SettingsMvpGradeScreen'
import { SettingsMvpGradeHistoryScreen } from '../app/settings/SettingsMvpGradeHistoryScreen'
import { AppSettingsScreen } from '../app/settings/AppSettingsScreen'
import { SettingsReleaseNotesScreen } from '../app/settings/SettingsReleaseNotesScreen'
import { ItemSplitScreen } from '../app/utility/ItemSplitScreen'
import { MaspiItemScreen } from '../app/utility/MaspiItemScreen'
import { MaspiScreen } from '../app/utility/MaspiScreen'
import { BossProfitCalculatorScreen } from '../app/utility/BossProfitCalculatorScreen'
import { BossProfitCalculatorRecordsScreen } from '../app/utility/BossProfitCalculatorRecordsScreen'
import { ScreenBackdrop } from '../components/templates/ThemeBackdrop/ScreenBackdrop'
import { LayerStack } from './LayerStack'
import { PUSH_SCREEN_OPTIONS } from './push-screen-options'
import { STACK_ROUTE_NAMES, type RootStackParamList, type StackRouteName } from './routes'
import { ScreenQuerySubscription } from './ScreenQuerySubscription'

const Stack = createNativeStackNavigator<RootStackParamList>()

/**
 * 하위 페이지 표.
 *
 * 표가 `Partial` 이 아니라 `Record<StackRouteName, …>` 인 것이 계약이다. 하나라도 빠뜨리면
 * 컴파일이 안 된다. 자리표시자로 조용히 떨어지는 길이 실제로 설정 탭을 통째로 삼킨 적이 있다.
 */
const STACK_SCREENS = {
  ContentManage: ContentManageScreen,
  DropHistory: DropHistoryScreen,
  DropPrice: DropPriceScreen,
  PartyTime: PartyTimeScreen,
  TradeHistory: TradeHistoryScreen,
  SettingsReleaseNotes: SettingsReleaseNotesScreen,
  SettingsAbout: SettingsAboutScreen,
  SettingsCharacters: SettingsCharactersScreen,
  SettingsAccounts: SettingsAccountsScreen,
  SettingsAccountDetail: SettingsAccountDetailScreen,
  BossManage: BossManageScreen,
  SettingsTheme: SettingsThemeScreen,
  SettingsTextSize: SettingsTextSizeScreen,
  SettingsBarOrder: SettingsBarOrderScreen,
  SettingsNotices: SettingsNoticesScreen,
  SettingsNoticeAlerts: SettingsNoticeAlertsScreen,
  SettingsMvpGrade: SettingsMvpGradeScreen,
  SettingsMvpGradeHistory: SettingsMvpGradeHistoryScreen,
  AppSettings: AppSettingsScreen,
  SettingsNoticeDetail: SettingsNoticeDetailScreen,
  UtilityItemSplit: ItemSplitScreen,
  UtilityMaspi: MaspiScreen,
  UtilityMaspiItem: MaspiItemScreen,
  UtilityBossProfitCalculator: BossProfitCalculatorScreen,
  UtilityBossProfitCalculatorRecords: BossProfitCalculatorRecordsScreen,
} as const satisfies Record<StackRouteName, React.ComponentType>

/**
 * 라우트 이름 → 화면. 자리표시자 폴백이 없다.
 *
 * `Partial` + 폴백은 화면 하나를 빠뜨려도 타입도 테스트도 통과한 채 그 탭만 자리표시자로 뜬다.
 * `Record<StackRouteName, …>` 는 하나라도 빠뜨리면 컴파일이 안 된다.
 *
 * 반환 타입을 넓게 두는 것은 화면 목록을 데이터에서 돌리기 위한 대가다. `<Stack.Screen>` 의
 * `component` 타입은 그 자리의 `name` 리터럴에 묶이는데 여기서는 이름이 유니온이라 하나로
 * 안 좁혀진다. 화면마다 손으로 적으면 타입은 맞지만 화면 목록이 두 벌이 된다. 진짜 화면이 받는
 * 프롭은 `route`·`navigation` 뿐이고 그것들은 훅으로 읽는다. 공지 상세만 예외로 `route` 를
 * 프롭으로 받는다(`noticeId` 하나).
 */
function screenFor(name: StackRouteName): React.ComponentType<Record<string, never>> {
  return STACK_SCREENS[name] as React.ComponentType<Record<string, never>>
}

/**
 * 루트 스택. `LayerStack` 하나 + 그 위에 쌓이는 하위 페이지들.
 *
 * 하위 페이지가 `LayerStack` 안이 아니라 위인 것은 밀려나는 덩어리가 `LayerStack` 전체이기 때문이다. 층
 * 스택과 바가 그 안에 함께 살아, 이 스택에 쌓으면 밀려나는 것이 층 화면 + 바가 된다.
 *
 * 층(그룹 행 ↔ 하위 행)은 `LayerStack` 안쪽 스택이 진다. 두 스택이 같은 `animation`·`gestureEnabled`
 * 를 쓰므로 **하위 페이지처럼 열린다** 가 값이 아니라 구조로 성립한다.
 *
 * 진입 게이트는 리다이렉트가 아니라 화면 목록 자체가 갈린다. 딥링크가 없어 주소로 들어올 경로가
 * 없으므로 라우트마다 문을 잠글 이유가 없다. 앱을 아직 못 열면 온보딩 화면 다섯만 있고, 열리면 탭과
 * 하위 페이지로 통째로 바뀐다. 앱이 열린 뒤에는 온보딩으로 되돌아갈 히스토리가 없다.
 *
 * 온보딩 다섯은 한 스택에 함께 등록한다. 화면이 다음 화면을 밀고 뒤로가기가 빼내서, 기기 뒤로가기가
 * 하위 페이지와 같이 된다. 첫 화면은 늘 로그인이고, 부팅이 온보딩 중간을 찾으면 로그인 화면이 그
 * 단계까지 다시 쌓는다(`resumeTo`).
 */
export function RootNavigator(): React.JSX.Element {
  const stage = useAppEntryStore((state) => state.stage)

  return (
    <Stack.Navigator
      // 모든 화면이 자기 테마 배경 이미지를 들고 다닌다. 안드로이드에서 화면이 불투명해야 전환 중 두 화면이
      // 서로 비치지 않고, 그러면 배경 이미지를 화면이 들어야 한다. iOS 에서는 이 래퍼가 자식을 그대로
      // 통과시킨다(`ScreenBackdrop`).
      screenLayout={({ children, navigation }) => (
        // 하위 페이지가 덮으면 그 아래 화면은 안 보인다. 기기 DB 쿼리의 구독을 끊어 다시 보일 때 읽게 한다.
        <ScreenBackdrop>
          <ScreenQuerySubscription navigation={navigation}>{children}</ScreenQuerySubscription>
        </ScreenBackdrop>
      )}
      screenOptions={PUSH_SCREEN_OPTIONS}
    >
      {stage === 'ready' ? (
        <Stack.Group>
          <Stack.Screen name="Main" component={LayerStack} />
          {STACK_ROUTE_NAMES.map((name) => (
            <Stack.Screen key={name} name={name} component={screenFor(name)} />
          ))}
        </Stack.Group>
      ) : (
        // 분기 테스트가 쓰는 `screen-<라우트 이름>` testID 는 각 화면의 루트가 든다.
        <Stack.Group>
          <Stack.Screen name="SignIn" component={SignInScreen} />
          <Stack.Screen name="CharacterSetup" component={CharacterSetupScreen} />
          <Stack.Screen name="MvpGradePick" component={MvpGradePickScreen} />
          <Stack.Screen name="MvpGradeConfirm" component={MvpGradeConfirmScreen} />
          <Stack.Screen name="DataStartDate" component={DataStartDateScreen} />
        </Stack.Group>
      )}
    </Stack.Navigator>
  )
}
