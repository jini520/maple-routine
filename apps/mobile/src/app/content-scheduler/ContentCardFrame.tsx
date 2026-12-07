/**
 * 컨텐츠 카드 틀. 그림 카드 위 한 줄에 아이콘 · 이름, 진행률 바, 오른쪽 끝 배지를 둔다.
 *
 * 스케줄러의 카드 종류와 컨텐츠 관리 줄이 모두 이 틀을 쓴다. 틀이 한 곳이라 카드마다 높이나 바 자리가 어긋나지 않는다.
 */
import { Image, View } from 'react-native'

import { Card, ProgressBar, Text } from '../../components/atoms'
import { FadedIllustration, IllustratedCard } from '../../components/molecules/FadedIllustration/FadedIllustration'
import { ILLUSTRATION_TEXT_SHADOW_STYLE } from '../../constants/style/text-styles'
import type { ContentArt } from '@maple-routine/core/features/content-scheduler/content-art'

/** 카드 높이 56. 그림 없는 기본 카드도 같은 높이라 목록의 줄이 고르다. `overflow-hidden` 은 그림을 카드 모서리에 맞춰 자른다. */
const FRAME_CLASS = 'h-14 overflow-hidden'

export interface ContentCardFrameProps {
  name: string
  /** 그림 카드의 그림. `null` 이면 그림 없는 `Card` 다(표에 없는 컨텐츠). */
  art: ContentArt | null
  /** 이름과 배지 사이 진행률 바. 없으면 그 폭이 비어 배지가 오른쪽 끝에 붙는다. */
  progress?: { now: number; max: number } | null
  /** 오른쪽 끝(상태 배지 · 체크박스). */
  trailing?: React.ReactNode
}

export function ContentCardFrame(props: ContentCardFrameProps): React.JSX.Element {
  const { art, progress } = props
  const row = (
    <View testID="content-card-row" className="h-full flex-row items-center gap-3 px-[14px]">
      <View className="shrink flex-row items-center gap-2">
        {art?.iconUrl != null && (
          <Image source={art.iconUrl} aria-hidden resizeMode="contain" className="h-6 w-6 shrink-0" />
        )}
        <Text
          numberOfLines={2}
          className="shrink text-sm font-semibold text-text"
          // 그림 위 글자만 그림자를 단다. 그림 없는 카드에 달면 글자가 번져 보인다.
          style={art === null ? undefined : ILLUSTRATION_TEXT_SHADOW_STYLE}
        >
          {props.name}
        </Text>
      </View>

      <View className="min-w-0 flex-1">
        {progress != null && progress.max > 0 && (
          <ProgressBar
            percent={Math.min((progress.now / progress.max) * 100, 100)}
            tone="third"
            aria={{ now: progress.now, max: progress.max }}
          />
        )}
      </View>

      {props.trailing != null && <View className="shrink-0 flex-row items-center gap-2">{props.trailing}</View>}
    </View>
  )

  if (art === null) {
    return (
      <Card testID="content-card" className={FRAME_CLASS}>
        {row}
      </Card>
    )
  }

  return (
    <IllustratedCard testID="content-card" className={FRAME_CLASS}>
      <FadedIllustration source={art.source} crop={art.crop} />
      {row}
    </IllustratedCard>
  )
}
