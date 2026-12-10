/**
 * 이벤트 · 캐시샵 배너 그림 한 칸의 브라우저 판. 분류가 정한 비율의 자리에 그림을 잘리지 않게(`contain`) 그리는 상자
 */
import { useState } from 'react'

import { noticeBannerRatio } from '@maple-routine/core/features/notice/notice-display'
import type { Notice } from '@maple-routine/core/types/notice'

import { View } from '../../native'

/** 그림이 없거나 못 받으면 빈 자리만 남는 칸. 제목은 부르는 쪽이 적는다 */
export function NoticeBannerArt(props: { notice: Notice }): React.JSX.Element {
  const { notice } = props
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  const url = notice.thumbnailUrl
  const showImage = url !== undefined && failedUrl !== url

  return (
    <View className="w-full overflow-hidden bg-surface-2" style={{ aspectRatio: noticeBannerRatio(notice.kind) }}>
      {showImage ? (
        <img
          data-testid="notice-banner-image"
          src={url}
          alt=""
          style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', objectFit: 'contain' }}
          onError={() => setFailedUrl(url)}
        />
      ) : null}
    </View>
  )
}
