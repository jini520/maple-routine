import { bossPortraitAssetIdOf } from '@maple-routine/core/lib/boss/bosses'
import { getBossPortraitIconCrop, getBossPortraitUrl } from '@maple-routine/core/lib/assets/asset-lookup'

import { CropImage } from '../atoms/CropImage'

/**
 * 보스 초상 상자. 원형 아이콘 크롭 표대로 자르고 모서리는 상자 크기의 28% 다. 표에 없는 보스는 빈 상자다.
 *
 * @example <BossIcon bossKey={boss.bossKey} size={30} faded={boss.done} />
 */
export function BossIcon({
  bossKey,
  size,
  label,
  faded = false,
}: {
  readonly bossKey: string | null
  readonly size: number
  /** 읽어 줄 이름. 옆에 이름 글자가 있으면 주지 않는다 */
  readonly label?: string
  /** 끝낸 보스. 흐리게 둔다 */
  readonly faded?: boolean
}) {
  const portrait = bossPortraitAssetIdOf(bossKey)
  return (
    <span className={`block shrink-0 overflow-hidden bg-panel ${faded ? 'opacity-45' : ''}`} style={{ borderRadius: size * 0.28 }}>
      <CropImage image={getBossPortraitUrl(portrait)} crop={getBossPortraitIconCrop(portrait)} size={size} label={label} />
    </span>
  )
}
