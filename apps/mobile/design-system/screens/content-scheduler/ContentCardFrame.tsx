/**
 * 컨텐츠 카드 틀의 브라우저 판. 그림 카드 위 한 줄에 아이콘 · 이름, 진행률 바, 오른쪽 끝 배지를 두는 것은 앱과 같고, 아이콘은 RN `Image` 대신
 * `<img>` 로 그린다
 */
import type { ContentCardFrameProps } from '../../../src/app/content-scheduler/ContentCardFrame'
import { ILLUSTRATION_TEXT_SHADOW_STYLE } from '../../../src/constants/style/text-styles'
import { imageUri } from '../../image'
import { View } from '../../native'
import { Card } from '../../parts/atoms/Card'
import { ProgressBar } from '../../parts/atoms/ProgressBar'
import { Text } from '../../parts/atoms/Text'
import { FadedIllustration, IllustratedCard } from '../../parts/molecules/FadedIllustration'

export type { ContentCardFrameProps } from '../../../src/app/content-scheduler/ContentCardFrame'

/** 카드 높이 56. 그림 없는 기본 카드도 같은 높이라 목록의 줄이 고르다 */
const FRAME_CLASS = 'h-14 overflow-hidden'

export function ContentCardFrame(props: ContentCardFrameProps): React.JSX.Element {
  const { art, progress } = props
  const row = (
    <View testID="content-card-row" className="h-full flex-row items-center gap-3 px-[14px]">
      <View className="shrink flex-row items-center gap-2">
        {art?.iconUrl != null && (
          <img aria-hidden alt="" src={imageUri(art.iconUrl)} className="shrink-0" style={{ width: 24, height: 24, objectFit: 'contain' }} />
        )}
        <Text numberOfLines={2} className="shrink text-sm font-semibold text-text" style={art === null ? undefined : ILLUSTRATION_TEXT_SHADOW_STYLE}>
          {props.name}
        </Text>
      </View>

      <View className="min-w-0 flex-1">
        {progress != null && progress.max > 0 && (
          <ProgressBar percent={Math.min((progress.now / progress.max) * 100, 100)} tone="third" aria={{ now: progress.now, max: progress.max }} />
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
