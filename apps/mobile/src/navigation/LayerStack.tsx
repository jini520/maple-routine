import { createBottomTabNavigator } from '@react-navigation/bottom-tabs'
import { StackActions, useNavigation } from '@react-navigation/native'
import { createNativeStackNavigator } from '@react-navigation/native-stack'
import { useEffect, useMemo } from 'react'
import { View } from 'react-native'

import { barFocus } from './bar-focus'
import { setCurrentPage } from './current-page'
import {
  barPagesOf,
  layerGestureCancelled,
  layerTransitionStarted,
  useClosingLayerKey,
  type LayerStateLike,
} from './layer-swipe'

import { BossProfitScreen } from '../app/boss-profit/BossProfitScreen'
import { AppointmentsScreen } from '../app/party-appointments/AppointmentsScreen'
import { BossScreen } from '../app/boss-scheduler/BossScreen'
import { CashbookScreen } from '../app/cashbook/CashbookScreen'
import { InventoryScreen } from '../app/inventory/InventoryScreen'
import { StatsScreen } from '../app/stats/StatsScreen'
import { ContentScreen } from '../app/content-scheduler/ContentScreen'
import { SettingsScreen } from '../app/settings/SettingsScreen'
import { TodayScreen } from '../app/today/TodayScreen'
import { UtilityScreen } from '../app/utility/UtilityScreen'
import { BottomBarOverlayHost } from '../components/organisms/BottomBar/BottomBarOverlay'
import { LedgerDataProvider } from '@maple-routine/core/features/ledger/LedgerDataProvider'
import { LedgerLoadingModal } from './LedgerLoadingModal'
import { TAB_LAYER_PROPS } from './tab-layer-props'
import { BottomBar, type BarNavigation } from '../components/organisms/BottomBar/BottomBar'
import { pageFromLayerState } from './page-from-layer-state'
import { PUSH_SCREEN_OPTIONS } from './push-screen-options'
import {
  INITIAL_TAB_ROUTE,
  LAYER_STACK_ID,
  type GroupLayerParamList,
  type LayerParamList,
  type LayerRouteName,
  type LedgerSubsParamList,
  type ScheduleSubsParamList,
  type TabRouteName,
} from './routes'

const Layer = createNativeStackNavigator<LayerParamList>()
const GroupTabs = createBottomTabNavigator<GroupLayerParamList>()
const ScheduleTabs = createBottomTabNavigator<ScheduleSubsParamList>()
const LedgerTabs = createBottomTabNavigator<LedgerSubsParamList>()

/**
 * 층 안의 화면들은 탭이다. 그래서 옆걸음에 전환이 없고 서로 언마운트하지 않는다. 바는 이
 * 내비게이터들이 그리지 않는다(`tabBar` 가 아무것도 안 낸다). 층 스택의 `layout` 이 한 벌만 그린다.
 *
 * `backBehavior="none"` 이다. `"history"` 는 모든 탭 전환을 쌓는다. 층을 오르내리는 일은
 * 바깥 스택이 진다.
 */

function GroupLayer(): React.JSX.Element {
  return (
    <GroupTabs.Navigator initialRouteName={INITIAL_TAB_ROUTE} {...TAB_LAYER_PROPS}>
      <GroupTabs.Screen name="Today" component={TodayScreen} />
      <GroupTabs.Screen name="Utility" component={UtilityScreen} />
      <GroupTabs.Screen name="Settings" component={SettingsScreen} />
    </GroupTabs.Navigator>
  )
}

function ScheduleLayer(): React.JSX.Element {
  return (
    <ScheduleTabs.Navigator {...TAB_LAYER_PROPS}>
      <ScheduleTabs.Screen name="Appointments" component={AppointmentsScreen} />
      <ScheduleTabs.Screen name="Content" component={ContentScreen} />
      <ScheduleTabs.Screen name="Boss" component={BossScreen} />
    </ScheduleTabs.Navigator>
  )
}

/**
 * 두 하위가 **같은 데이터**를 본다. 그래서 그 소유자를 여기 둔다.
 *
 * 자식마다 조립하던 때 결함이 셋 났고 전부 같은 물음에서 났다. 누가 부르나 · 언제 끝나나 ·
 * 누가 결과를 받나. 이 층은 두 하위가 떠 있는 동안 마운트를 유지하므로 그 답을 한 자리에
 * 둘 수 있다. 당겨서 새로고침도 여기 하나가 뜻을 정한다.
 */
function LedgerLayer(): React.JSX.Element {
  return (
    <LedgerDataProvider>
      <LedgerTabs.Navigator {...TAB_LAYER_PROPS}>
        <LedgerTabs.Screen name="Profit" component={BossProfitScreen} />
        {/* 껍데기 둘(사냥 수익·지출)이 있던 자리. 가계부 하나로 합쳐졌다. */}
        <LedgerTabs.Screen name="Cashbook" component={CashbookScreen} />
        <LedgerTabs.Screen name="Stats" component={StatsScreen} />
        <LedgerTabs.Screen name="Inventory" component={InventoryScreen} />
      </LedgerTabs.Navigator>
      {/* 불러오는 중도 층이 말한다. 하위 화면은 자기 스피너를 갖지 않는다. */}
      <LedgerLoadingModal />
    </LedgerDataProvider>
  )
}

/**
 * 층이 가장자리 스와이프로 닫히기 시작하고 취소되는 것을 바에 알리는 리스너. 네이티브는 화면이 다 빠진 뒤에야 층을 상태에서
 * 빼므로, 이 알림이 없으면 바는 화면 전환이 끝난 뒤에야 아래 층의 행으로 바뀐다.
 */
const LAYER_SWIPE_LISTENERS = ({
  navigation,
  route,
}: {
  navigation: { isFocused: () => boolean }
  route: { key: string }
}) => ({
  transitionStart: (event: { data?: { closing: boolean } }) =>
    layerTransitionStarted(route.key, event.data?.closing === true, navigation.isFocused()),
  gestureCancel: () => layerGestureCancelled(route.key),
})

const LAYER_SCREENS = {
  Groups: GroupLayer,
  ScheduleSubs: ScheduleLayer,
  LedgerSubs: LedgerLayer,
} as const satisfies Record<LayerRouteName, React.ComponentType>

/**
 * 탭 레이어를 대신하는 화면 하나. 층 스택 + 그 위에 뜬 바.
 *
 * 루트 스택에서의 **라우트 이름은 `Main`** 이다. 컴포넌트 이름과 다른 것은 그 문자열이
 * `navigate('Main', …)` 로 화면들에 퍼져 있는 계약이라서다. 이 파일이 무엇인지는 층 스택이고,
 * 루트 스택에서 그것이 맡은 자리가 `Main` 이다.
 *
 * 그룹 행 → 하위 행이 진짜 push 라 `animation`·`gestureEnabled` 가 하위 페이지 열하나와 같은
 * 값을 같은 경로로 받는다. 형제 탭 전환이면 되돌아갈 단이 없어 iOS 가장자리 스와이프가 걸릴
 * 자리 자체가 없다.
 *
 * 바가 `layout` 안에 있는 것은 `layout` 이 내비게이터의 내용 전체를 감싸기 때문이다. 화면
 * 하나가 아니다. 그래서 여기 둔 바는 층이 밀려도 안 움직이고, 층 스택의 `state`·`navigation`
 * 을 그대로 받는다.
 *
 * 하위 페이지는 이 `LayerStack` 통째를 밀어내므로 바가 함께 나간다. 바를 앱 층으로 끌어올리면
 * 하위 페이지에서는 언제 숨기나 라는 판정이 새로 생긴다.
 */
export function LayerStack(): React.JSX.Element {
  // 설정 같은 위 화면에서 돌아오면 렌즈 항목 줄을 다시 뜨게 한다. 가려진 동안 뜬 그림은 비어 있을 수 있다.
  const rootNavigation = useNavigation()
  useEffect(() => rootNavigation.addListener('focus', () => barFocus.onFocus?.()), [rootNavigation])

  return (
    <Layer.Navigator
      // `useOpenTab` 이 이 이름으로 층 깊이를 본다(`popToTop` 을 헛치지 않으려고).
      id={LAYER_STACK_ID}
      // 테마 배경 이미지는 여기가 아니라 탭 쪽이다. 이 스택의 화면은 셋 다 탭 내비게이터이고 그 탭들이
      // 자기 화면을 불투명하게 칠하므로 여기 깐 배경 이미지는 어차피 덮인다. 두 겹 마운트하지 않도록
      // `TAB_LAYER_PROPS` 한 곳에만 둔다.
      layout={({ children, state, navigation }) => (
        <View className="flex-1">
          {children}
          <ConnectedBottomBar state={state} navigation={navigation} />
          {/* 바 뒤가 곧 바 위다. 화면이 소유한 오버레이가 여기 뜬다. 같은 상자라 하위 페이지가
              `LayerStack` 을 밀어낼 때 바와 함께 나간다. */}
          <BottomBarOverlayHost />
        </View>
      )}
      // 루트 스택과 **같은 상수**다. 그래서 **다른 하위 페이지처럼 열린다** 가 우연이 아니다.
      screenOptions={PUSH_SCREEN_OPTIONS}
      screenListeners={LAYER_SWIPE_LISTENERS}
    >
      {(Object.keys(LAYER_SCREENS) as LayerRouteName[]).map((name) => (
        <Layer.Screen key={name} name={name} component={LAYER_SCREENS[name]} />
      ))}
    </Layer.Navigator>
  )
}

interface ConnectedBottomBarProps {
  state: LayerStateLike
  navigation: {
    navigate: (...args: never[]) => void
    dispatch: (action: ReturnType<typeof StackActions.popTo>) => void
    goBack: () => void
  }
}

/**
 * 층 스택의 `state`·`navigation` 을 바가 아는 두 가지로 옮긴 값.
 *
 * 바는 내비게이션을 두 메서드로만 안다(`BarNavigation`). 층 화면 이름과 중첩 파라미터 모양이
 * 여기서 끝나므로 구조를 바꿀 때 바가 함께 움직이지 않는다.
 */
function ConnectedBottomBar({ state, navigation }: ConnectedBottomBarProps): React.JSX.Element | null {
  const page = pageFromLayerState(state)
  // 바는 스와이프로 닫히는 층 아래를 그린다. 지금 페이지는 층이 실제로 빠질 때 바뀐다.
  const bar = barPagesOf(state, useClosingLayerKey())
  // 탭 화면들이 페이지를 떠났는지 이 값으로 가른다(`PageVisitBoundary`). 바와 같은 값을 읽어야 둘이 다른 페이지를 말하지 않는다.
  useEffect(() => setCurrentPage(page), [page])

  const layerNames = state.routes.map((route) => route.name)
  const topLayer = layerNames[state.index ?? layerNames.length - 1]
  /** 의존성으로 쓸 수 있게 배열을 한 문자열로 접은 키. 층 이름은 짧고 개수도 셋뿐이다. */
  const layerKey = layerNames.join('|')

  const barNavigation: BarNavigation = useMemo(
    () => ({
      openLayer: (layer: LayerRouteName, target: TabRouteName) => {
        // 같은 층이 스택에 두 번 서지 않는다. 이미 아래에 있으면 그리로 되돌아간다.
        // react-navigation 7 부터 `navigate` 는 되돌아가지 않고 한 단 더 쌓으므로(그 몫이
        // `popTo` 로 갈라졌다) 되돌아갈지를 여기서 정한다.
        //
        // 되돌아간 뒤에 안쪽 탭을 지정한다. `popTo` 의 파라미터는 그 라우트에 얹힐 뿐이고
        // 이미 마운트된 중첩 내비게이터의 탭을 바꾸지는 않는다.
        if (layer !== topLayer && layerKey.split('|').includes(layer)) {
          navigation.dispatch(StackActions.popTo(layer))
        }
        // 층 이름이 유니온이라 `navigate` 의 파라미터가 하나로 안 좁혀진다. 좁히려면 층 이름마다 손으로
        // 적어야 하고 그러면 층 표가 두 벌이 된다. `RootNavigator.screenFor` 와 같은 대가다.
        ;(navigation.navigate as (name: string, params: { screen: string }) => void)(layer, {
          screen: target,
        })
      },
      goBack: () => navigation.goBack(),
    }),
    [navigation, topLayer, layerKey],
  )

  return <BottomBar page={bar.page} pageBelow={bar.pageBelow} navigation={barNavigation} />
}
