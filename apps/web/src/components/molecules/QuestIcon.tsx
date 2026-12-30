import type { ImageCrop } from '@maple-routine/core/lib/image-crop'
import type { ImageAssetRef } from '@maple-routine/core/types/image-asset'

import { CropImage } from '../atoms/CropImage'
import { DoneShade } from '../atoms/DoneShade'

/** 체크의 크기가 아이콘에서 차지하는 비율 */
const CHECK_RATIO = 0.48

/**
 * 남은 스케줄 퀘스트의 지역 아이콘. 모서리는 크기의 25% 다. 지역 아이콘은 테두리가 있는 네모 그림이라 원으로 자르지 않는다. 끝낸 퀘스트는
 * 어둡게 덮고 체크를 놓는다. 남은 퀘스트는 색 이름표 위라 투명한 그림 뒤에 바탕을 두지 않는다. 그림이 없는 퀘스트는 아이콘 대신 글자라 그림을
 * 꼭 받는다.
 *
 * @example mark.kind === 'icon' && <QuestIcon image={mark.image} crop={mark.crop} size={28} label={`${quest.name} 완료`} done />
 */
export function QuestIcon({
  image,
  crop,
  size,
  label,
  done = false,
}: {
  readonly image: ImageAssetRef
  readonly crop: ImageCrop
  readonly size: number
  /** 읽어 줄 이름. 옆에 이름 글자가 있으면 주지 않는다 */
  readonly label?: string
  readonly done?: boolean
}) {
  return (
    <span className="relative block shrink-0 overflow-hidden" style={{ borderRadius: size * 0.25 }}>
      <CropImage image={image} crop={crop} size={size} label={label} className={done ? 'bg-panel' : ''} />
      {done ? <DoneShade checkSize={Math.round(size * CHECK_RATIO)} /> : null}
    </span>
  )
}
