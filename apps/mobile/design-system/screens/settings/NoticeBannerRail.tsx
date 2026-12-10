/**
 * 더보기의 이벤트 · 캐시샵 배너 줄의 브라우저 판. 넘기기 전의 멈춘 장면이라 첫 배너 한 칸이 서고, 배너가 둘 이상이면 아래에 첫 점에 선 주황
 * 표시의 점 줄이 선다.
 *
 * Figma 는 배너 한 칸과 점 줄을 부품으로 따로 그렸다. 그래서 그 둘을 `NoticeBannerSlide` · `BannerDots` 로도 내보낸다
 */
import { noticeBannerRatio, noticeDisplayTitle } from '@maple-routine/core/features/notice/notice-display'
import { boxShadowOf } from '@maple-routine/core/lib/shadow'
import type { Notice } from '@maple-routine/core/types/notice'

import { BANNER_DOT_SIZE, wormBar } from '../../../src/app/settings/notice-banner-motion'
import { Pressable, View } from '../../native'
import { Text } from '../../parts/atoms/Text'
import { NoticeBannerArt } from './NoticeBannerArt'

/** 주황 표시의 상자. 색은 안쪽 상자가 칠하고 둥근 끝은 이 상자가 자른다 */
const BAR_BOX = {
  position: 'absolute',
  top: 0,
  height: BANNER_DOT_SIZE,
  borderRadius: BANNER_DOT_SIZE / 2,
  overflow: 'hidden',
} as const

/** 그림 위에서 읽히는 흰 점. 앱의 RN 그림자를 CSS 로 옮긴 것 */
const DOT_ON_IMAGE = {
  backgroundColor: '#ffffff',
  opacity: 0.72,
  boxShadow: boxShadowOf('#000000', { opacity: 0.35, radius: 1, y: 0 }),
} as const

/**
 * 배너 한 칸. 그림 위 왼쪽 위에 제목 캡슐을 얹은 것이고, 폭은 부모의 폭
 * @example <NoticeBannerSlide notice={notice} onPress={noop} />
 */
export function NoticeBannerSlide(props: { notice: Notice; onPress: () => void }): React.JSX.Element {
  const title = noticeDisplayTitle(props.notice)

  return (
    <View testID="notice-banner-slide">
      <Pressable role="button" aria-label={title} onPress={props.onPress}>
        <NoticeBannerArt key={props.notice.thumbnailUrl ?? ''} notice={props.notice} />
        <View
          pointerEvents="none"
          className="absolute left-2.5 top-2.5 rounded-full px-2.5 py-1"
          style={{ maxWidth: 'calc(100% - 20px)', backgroundColor: 'rgba(20, 16, 12, 0.58)' }}
        >
          <Text testID="notice-banner-title" numberOfLines={1} className="text-xs font-semibold text-white">
            {title}
          </Text>
        </View>
      </Pressable>
    </View>
  )
}

/**
 * 점 줄. 회색 점 위의 주황 표시가 첫 점에 선 멈춘 장면
 * @example <BannerDots count={12} />
 */
export function BannerDots(props: { count: number }): React.JSX.Element {
  const bar = wormBar(0, 0, 0)

  return (
    <View className="flex-row" style={{ gap: BANNER_DOT_SIZE }}>
      {Array.from({ length: props.count }, (_, index) => (
        <View
          key={index}
          testID="notice-banner-dot"
          style={{ width: BANNER_DOT_SIZE, height: BANNER_DOT_SIZE, borderRadius: BANNER_DOT_SIZE / 2, ...DOT_ON_IMAGE }}
        />
      ))}
      <View style={{ ...BAR_BOX, left: bar.left, width: bar.width }}>
        <View className="flex-1 bg-primary" />
      </View>
    </View>
  )
}

export function NoticeBannerRail(props: {
  notices: readonly Notice[]
  onOpen: (notice: Notice) => void
}): React.JSX.Element {
  const count = props.notices.length
  const first = props.notices[0]
  const kind = first?.kind ?? 'event'

  return (
    <View>
      <View className="overflow-hidden" style={{ aspectRatio: noticeBannerRatio(kind) }}>
        {first !== undefined && <NoticeBannerSlide notice={first} onPress={() => props.onOpen(first)} />}
      </View>
      {count > 1 && (
        <View pointerEvents="none" className="absolute bottom-2 left-0 right-0 items-center">
          <BannerDots count={count} />
        </View>
      )}
    </View>
  )
}
