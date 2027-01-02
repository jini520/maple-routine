import { usePageLeave } from '@maple-routine/core/features/page-visit/page-state'
import { useInDemo } from '../../../lib/demo-stage'
import { useScreenLayout } from '../../../lib/screen-layout'
import {
  FADE_MASK_LOCATIONS,
  FADE_MASK_OPAQUE,
  fadeMaskColors,
  resolveSafeAreaFade,
} from './safe-area-fade'
import { Platform, RefreshControl, ScrollView, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native'
import { useBottomSafeAreaPx, useTopSafeAreaPx } from '../../../lib/safe-area'

import { LinearGradient } from '../../../lib/nativewind-interop'
/**
 * **이 라이브러리는 패치해서 쓴다**(`patches/` + 저장소 루트 `pnpm-workspace.yaml` 의 `patchedDependencies`).
 * 안드로이드 구현은 마스크를 `getChildAt(0)` 으로 찾는데, 하위 페이지에서 **뒤로가기**를 하면
 * React 가 서브트리를 언마운트해 자식이 `mChildren` 에서 빠지고 `getChildAt(0)` 이 **null** 이
 * 된다. 화면은 아직 밀려 나가는 중이라 Android 는 그 자식들을 **disappearing child** 로 계속
 * 그린다. `INVISIBLE` 플래그도 무시하고. 마스크를 못 알아보니 아래 불투명 판이 평범한 그림으로
 * 깔려 전환 내내 화면이 검어진다. 패치는 마스크를 참조로 기억하고 `drawChild` 에서 막는다.
 */
import MaskedView from '@react-native-masked-view/masked-view'
import type { ScrollView as ScrollViewType } from 'react-native'
import { resolveBottomBarSpace } from '../../../lib/bottom-bar-metrics'
import { resolvePullIndicatorOffset } from './pull-indicator-offset'
import { resolveScreenBottomInset } from './bottom-inset'
import { useCallback, useRef } from 'react'
import { useBarBottomEdge } from '../../../hooks/useBarBottomEdge'
import { usePullRefresh } from '../../../hooks/usePullRefresh'
import { TutorialScroller } from '../../../lib/tutorial-anchor-registry'
import { useSafeAreaInsets } from 'react-native-safe-area-context'
import { useScrollToTopTarget } from '../../../hooks/useScrollToTop'
import { useScrollIndicatorStyle } from '../../../theme/context'
import { useThemeAppearance } from '../../../theme/context'

// 화면 스크롤 셸. 스크롤의 소유자는 문서가 아니라 화면이다.
//
// RN 에는 문서가 없고 스크롤 상태는 `ScrollView` 라는 뷰에 붙으므로 화면과 함께 태어나고 함께
// 죽는다. 계승할 오프셋이 존재하지 않는다.
//
// 대신 브라우저가 문서 스크롤에 공짜로 해 주던 처리 셋 중 둘은 우리 몫이다.
//
// | | 우리 몫인가 |
// |---|---|
// | 인디케이터 색 | 그렇다. `indicatorStyle` |
// | 상단 인셋 | 헤더가 먹는다 |
// | 탭바를 잰다 | 아니다. 탭 내비게이터가 이미 뺀 상자를 준다 |
//
// 상단. 이 셸은 위를 건드리지 않는다. RN 에서 헤더는 스크롤 뷰의 첫 자식이라
// 자기 안전영역 패딩으로 노치를 직접 먹는다. 다만 스크롤포트 자체는 화면 맨 위에서 시작한다.
// 노치를 비우는 것이 상자가 아니라 헤더의 패딩이라 굴리면 그 패딩이 함께
// 올라가 콘텐츠가 상태바 밑으로 지나간다. 그 처방이 아래 안전영역 페이드다. 지나가는 것을 막지
// 않고 지나가는 자리에서 투명해지게 한다.
//
// 하단은 `hasTabBar` 와 플랫폼에 따라 갈리고 그 판정은 `bottom-inset.ts` 가 갖는다.
//
// 안전영역 페이드는 덮지 않고 깎는다. 위아래 모두 콘텐츠가 크롬과 겹치는데(상태바 밑 · 홈
// 인디케이터 자리) 겹치는 만큼을 마스크로 깎아 알파를 0 으로 보낸다. 배경색을 덮는 스크림이
// 아니다. 덮으면 배경 이미지가 있는 테마에서 정지 상태에도 띠가 보인다. 마스크 상자는 스크롤포트를 담는
// 상자여야 하고 위아래의 갈림을 이미 여기서 알고 있다. 값과 곡선은 `safe-area-fade.ts` 가 갖는다.
//
// 옮기지 않은 것 둘.
//
// ① `overscroll-behavior-y: none`. 스크롤 체이닝은 문서가 없어 일어날 수 없고, 러버밴드는
//    실기기에서 확인한 원하는 동작이다. `bounces={false}` 를 걸면 그것을 없애는 셈이 된다.
// ② 배경색. 칠하지 않는다. 불투명 배경은 테마 배경 이미지를 가린다.
//
// 당겨서 새로고침은 `RefreshControl` 이다. 안드로이드에는 당김 거리 신호 자체가 없어(iOS 는
// `bounces` 로 `contentOffset.y` 가 음수가 되지만 안드로이드 `ScrollView` 는 콘텐츠를 안
// 움직이고 글로우만 그린다) 커스텀 마크를 고르면 그 플랫폼에서는 제스처 계층을 처음부터 새로
// 만들어야 한다.
//
// 배선은 **셸이 갖는다**. 화면은 `onRefresh` 로 자기 재조회 함수만 준다. 화면마다 조립하면
// 같은 배선이 당김을 쓰는 화면 수만큼 생기고, 그중 하나가 테마 색을 빠뜨려도 아무도 모른다.
//
// 내비게이터로는 못 올린다. `RefreshControl` 은 컴포넌트가 아니라 `ScrollView` 의 프롭이라
// 제스처도 인디케이터도 스크롤 컨테이너 안에 산다. 층 스택에는 그 컨테이너가 없다.
//
// 층에 레지스트리를 두고 화면이 등록하는 방식도 안 된다. 층 안의 화면은 탭이고 형제가 서로
// 언마운트하지 않아, 셋이 한 슬롯에 등록하면 마지막 등록자가 이기고 `refreshing` 하나를 나눠
// 써 한쪽의 당김이 다른 쪽 인디케이터를 연다. 프롭으로 받으면 그 상태가 인스턴스마다 하나다.
//
// `progressViewOffset` 은 인디케이터가 바로 위 안전영역 페이드에 함께 깎이기 때문에 얹는다
// (두 플랫폼 다 마스크 안이다. iOS 는 스크롤 뷰의 서브뷰, 안드로이드는 `ScrollView` 를 감싸는
// `AndroidSwipeRefreshLayout`). 값은 플랫폼마다 다르고 계산은 `pull-indicator-offset.ts` 가 갖는다.

export interface ScreenScrollProps {
  children: React.ReactNode
  /**
   * 스크롤 내용의 맨 앞에 놓이는 헤더. 보통 `PageHeader` 다. 상단 안전영역은 헤더가 자기 `paddingTop` 으로
   * 먹고 셸은 비우지 않는다. 제목 줄을 자식에 두면 헤더 바로 아래에 서는 배너가 제목 위로 올라간다.
   */
  header: React.ReactNode
  /**
   * 스크롤 뷰 자체의 ref.
   * RN 에서는 **당김 판정에 쓰이지 않는다**(스크롤 컨테이너가 제스처를 소유한다).
   * 프로그램적 스크롤이 필요한 화면(보스 수익의 최상단 이동)과, 오프셋을 워클릿에서 읽는 화면
   * (캐릭터 관리의 끌기 자동 스크롤)이 쓴다.
   */
  ref?: React.Ref<ScrollViewType>
  /**
   * 당겨서 새로고침이 부르는 재조회. **헤더 새로고침 버튼과 같은 것**이어야 한다.
   *
   * 셸이 받는 것은 함수 하나뿐이다. 인디케이터를 만들고 색을 입히고 당긴 회차만 돌게 하는 일은
   * 셸이 진다. 안 주면 당김이 없는 화면이다. 가르는 축은 화면의 계열이 아니라 **재조회할 것이
   * 있는가** 다. 더보기와 소식 목록은 소식을 받게 되면서 당김을 갖는다.
   */
  onRefresh?: () => Promise<void>
  /**
   * 스크롤 이벤트를 매 프레임 흘릴 것인가. **끌어서 순서 바꾸기의 자동 스크롤만** 켠다.
   *
   * 그 화면은 목록이 화면보다 길 때 페이지째 굴려야 하는데(고정 영역이 없다) 굴린 만큼을 끌기
   * 좌표에 되더해야 행이 손가락 밑에 남는다. 오프셋을 읽는 것은 `ref` 를 받은 워클릿이고, 이
   * 프롭은 그 워클릿이 읽을 값이 얼마나 자주 갱신되는가를 정한다.
   *
   * ⚠️ 안 켜면 **iOS 는 스크롤이 멈출 때 한 번만** 보낸다(안드로이드는 프레임마다 보낸다).
   * 그래도 기본이 꺼짐인 것은 스크롤하는 화면이 모두 이 셸을 쓰기 때문이다.
   */
  tracksScrollOffset?: boolean
  /**
   * 스크롤할 때 받는 알림. 주면 프레임마다 흘린다(`tracksScrollOffset` 와 같은 간격).
   *
   * 통계 화면이 그래프가 화면에 들어오는 순간을 알려고 받는다.
   */
  onScroll?: (event: NativeSyntheticEvent<NativeScrollEvent>) => void
  /**
   * 아래에 탭바가 있는가. 하단 인셋 처리만 가른다(`bottom-inset.ts`).
   *
   * **하위 페이지는 `false` 다.** 스택 위로 올라간 화면에는 탭바가 없다(
   * 탭바는 아래 화면과 한 덩어리로 밀려 나간다).
   */
  hasTabBar?: boolean
  /**
   * 입력 칸이 있는 화면인가. 켜면 `EntryScroll` 과 같은 키보드 프롭 둘을 넘긴다. 키보드가 뜬 동안
   * 첫 탭이 버튼에 닿고, iOS 는 키보드에 덮인 칸까지 굴릴 수 있다.
   */
  keyboardAware?: boolean
}

/** 위는 화면 끝에서 드러나고, 아래는 그 반대다. 색을 만드는 규칙은 `safe-area-fade.ts` 가 갖는다. */
const FADE_IN_COLORS = fadeMaskColors('in')
const FADE_OUT_COLORS = fadeMaskColors('out')

/** 데모 화면에서 위쪽이 드러나는 구간. 그 위에는 `튜토리얼 종료하기` 가 서 있어 굴러 올라온 내용이 비치면 안 된다 */
const DEMO_FADE_PX = 8

export function ScreenScroll({
  children,
  header,
  ref,
  onRefresh,
  tracksScrollOffset = false,
  keyboardAware = false,
  onScroll,
  hasTabBar = true,
}: ScreenScrollProps): React.JSX.Element {
  const insets = useSafeAreaInsets()
  const { definition } = useThemeAppearance()
  // 셸도 스크롤 뷰를 잡는다(최상단 이동). 화면이 준 `ref` 는 그대로 살아야 하므로 덮지 않고
  // 둘 다에 넣는다. 보스 수익의 기간 이동이 그 참조로 스크롤을 되돌린다.
  const scrollerRef = useRef<ScrollViewType | null>(null)
  const holdScroller = useCallback(
    (node: ScrollViewType | null) => {
      scrollerRef.current = node
      if (typeof ref === 'function') ref(node)
      else if (ref !== undefined && ref !== null) ref.current = node
    },
    [ref],
  )
  useScrollToTopTarget(scrollerRef)
  usePageLeave(() => scrollerRef.current?.scrollTo({ y: 0, animated: false }))
  // 훅이라 조건부로 못 부른다. 당김이 없는 화면에서는 아무도 이 값을 안 읽는다.
  const pull = usePullRefresh(onRefresh ?? (() => Promise.resolve()))
  // 위아래 **둘 다 인셋이 아니라 하한이 깔린 값**이다.
  // 위는 헤더(`PageHeader`)와 페이드가 같은 값을 봐야 제목 윗변과 페이드 끝선이 한 선에 있고,
  // 아래는 떠 있는 바(`BottomBar`)와 같은 값을 봐야 마지막 카드가 캡슐 뒤로 안 들어간다.
  //
  // 인셋 자체도 여전히 필요하다. 하위 페이지에서 스크롤포트가 비우는 몫은 **내비바가 실제로
  // 차지하는 자리** 라 하한이 아니라 인셋이다(그 갈림은 `bottom-inset.ts` 가 갖는다).
  const topSafeAreaPx = useTopSafeAreaPx()
  const bottomSafeAreaPx = useBottomSafeAreaPx()
  const indicatorStyle = useScrollIndicatorStyle()
  // 바가 먹는 세로는 **기기 폭의 함수**다. 바와 여기가 같은 함수를 봐야
  // 콘텐츠가 바 뒤로 들어가거나 바닥에 빈 띠를 남기지 않는다. 오른쪽 레일 화면은 바가 옆에 서서 몫이 0 이고,
  // 대신 위아래 여백(`edgeGapPx`)을 콘텐츠 끝과 페이드에 더한다.
  const layout = useScreenLayout()
  const bar = resolveBottomBarSpace(layout, useBarBottomEdge())
  const bottom = resolveScreenBottomInset({
    hasTabBar,
    insetBottomPx: insets.bottom,
    bottomSafeAreaPx,
    barSpacePx: bar.spacePx,
    platform: Platform.OS,
    edgeGapPx: layout.edgeGapPx,
  })
  const fade = resolveSafeAreaFade({
    hasTabBar,
    topSafeAreaPx,
    bottomSafeAreaPx,
    barHeightPx: bar.heightPx,
    barLiftPx: bar.liftPx,
    portBottomPx: bottom.portBottomPx,
    edgeGapPx: layout.edgeGapPx,
  })
  const topFadePx = useInDemo() ? Math.min(DEMO_FADE_PX, fade.topPx) : fade.topPx
  const indicatorOffsetPx = resolvePullIndicatorOffset({
    fadeTopPx: fade.topPx,
    platform: Platform.OS,
  })

  // 스크롤포트를 "실제로 보이는 영역"에 맞추는 값. **콘텐츠 패딩이 아니라
  // 상자의 마진**이어야 한다. 인디케이터는 콘텐츠가 아니라 스크롤포트 위에 겹쳐 그려진다.
  // 오른쪽 레일 화면에서는 콘텐츠가 레일을 비운다. 0 이면 안 줘서 다른 화면의 스타일을 바꾸지 않는다.
  const port = {
    marginBottom: bottom.portBottomPx,
    ...(layout.railWidthPx === 0 ? null : { marginRight: layout.railWidthPx }),
  }

  // 태블릿은 화면마다 주는 16 밖을 더 비워 본문을 한 폭에 세운다. 바형 폰의 콘텐츠 상자는 바꾸지 않는다.
  const bodyInset = layout.bodyInsetPx === 0 ? null : { paddingLeft: layout.bodyInsetPx, paddingRight: layout.bodyInsetPx }

  const scroller = (
    <ScrollView
      ref={holdScroller}
      testID="screen-scroll"
      // 우리가 그리지 않는 크롬의 색은 **알려 줘야** 한다. 안 걸면
      // 때 라이트 테마에 흰 인디케이터가 나왔고(실기기), RN 의 기본값 `'default'` 도
      // 같은 종류의 실패다: 그 값은 OS 설정을 따라가지 우리 테마를 따라가지 않는다.
      indicatorStyle={indicatorStyle}
      // 인디케이터는 아래 마스크 안에 있다. iOS 는 스크롤 뷰의 서브뷰이고 안드로이드는
      // `ScrollView` 를 감싸는 `AndroidSwipeRefreshLayout` 이라 어느 쪽이든 마스크를 지난다.
      // 상단 페이드 구간은 알파가 0 에서 시작하므로 그대로 두면 당김 자리에 열리는 것이
      // 인디케이터가 아니라 빈 띠다. 얼마나 내릴지는 옆 파일이 갖는다.
      refreshControl={
        onRefresh === undefined ? undefined : (
          <RefreshControl
            refreshing={pull.refreshing}
            onRefresh={pull.onRefresh}
            // 0 이면 안 준다. 그 화면의 스크롤 뷰 프롭을 한 개도 바꾸지 않기 위해서다.
            progressViewOffset={indicatorOffsetPx === 0 ? undefined : indicatorOffsetPx}
            tintColor={definition.primaryInk}
            colors={[definition.primaryInk]}
            progressBackgroundColor={definition.surface}
          />
        )
      }
      // 조건부 전개다. 안 켠 화면의 스크롤 뷰 프롭을 한 개도 바꾸지 않는다.
      {...(tracksScrollOffset || onScroll !== undefined ? { scrollEventThrottle: 16 } : null)}
      {...(keyboardAware
        ? {
            keyboardShouldPersistTaps: 'handled' as const,
            // 안드로이드는 창이 줄어 저절로 해결되므로 iOS 만 OS 가 인셋을 넣게 한다.
            automaticallyAdjustKeyboardInsets: Platform.OS === 'ios',
          }
        : null)}
      onScroll={onScroll}
      className="flex-1"
      style={port}
      // 헤더와 콘텐츠 사이, 그리고 콘텐츠 블록끼리의 간격을 **이 한 값**이 낸다. 래퍼 뷰가 따로
      // 필요 없이 콘텐츠 컨테이너가 그 역할을 겸한다.
      //
      // NativeWind 는 이 클래스를 자식 뷰가 아니라 `contentContainerStyle` 프롭으로 컴파일해
      // 아래 명시 스타일과 합친다. 렌더 트리를 훑어도 안 보이니 값을 의심할 땐 그 프롭을 볼 것.
      contentContainerClassName="gap-2"
      contentContainerStyle={{ paddingBottom: bottom.contentBottomPx, ...bodyInset }}
    >
      {/* 헤더가 스크롤 뷰 안에 있다. 첫 자식이라 목록과 함께 흘러 올라간다.

          안전영역은 여전히 헤더가 먹는다(자기 `paddingTop`). 스크롤 0 에서 노치를 비우고
          굴리면 그 패딩째 올라간다. */}
      <TutorialScroller value={scrollerRef}>
        {header}
        {children}
      </TutorialScroller>
    </ScrollView>
  )

  // 겹치는 것이 없으면 마스크를 아예 걸지 않는다. 마스킹은 오프스크린 합성이라
  // 공짜가 아니고, 이 조건이 곧 **페이드가 보이는 화면** 이다.
  if (fade.topPx === 0 && fade.bottomPx === 0) return <View className="flex-1">{scroller}</View>

  return (
    // 마스크 상자가 **스크롤포트를 담는 상자**다. 페이드 구간은 화면 끝을 기준으로 잡히는데
    // (안전영역이 그렇게 정의된다) 스크롤포트가 그보다 안쪽에서 끝나는 경우는 `resolveSafeAreaFade`
    // 가 이미 0으로 만들어 두므로, 둘을 맞추려고 좌표를 옮길 일이 없다.
    <MaskedView
      testID="screen-fade"
      style={{ flex: 1 }}
      maskElement={
        <View className="flex-1">
          {fade.topPx > 0 && (
            <LinearGradient
              testID="screen-fade-top"
              colors={FADE_IN_COLORS}
              locations={FADE_MASK_LOCATIONS}
              // 방향을 기본값에 기대지 않는다. 뒤집히면 화면 끝이 불투명해지고 목록 한가운데가
              // 사라진다(그림이 조용히 정반대가 된다).
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={{ height: topFadePx, marginTop: fade.topPx - topFadePx }}
            />
          )}
          <View className="flex-1" style={{ backgroundColor: FADE_MASK_OPAQUE }} />
          {fade.bottomPx > 0 && (
            <LinearGradient
              testID="screen-fade-bottom"
              colors={FADE_OUT_COLORS}
              locations={FADE_MASK_LOCATIONS}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={{ height: fade.bottomPx }}
            />
          )}
        </View>
      }
    >
      {scroller}
    </MaskedView>
  )
}
