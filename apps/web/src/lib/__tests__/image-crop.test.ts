import { COVER_CROP } from '@maple-routine/core/lib/image-crop'

import { cropBackground } from '../image-crop'

describe('cropBackground', () => {
  // 서버가 자른 그림은 폭 280 상자의 모습이다. 덮고 크롭 줄의 세로 자리에 놓아야 넓은 카드에서 원본을 크롭대로 그린 것과 같은 곳이 보인다.
  it('덮는 크롭은 상자를 덮고 두 퍼센트 자리에 놓는다', () => {
    expect(cropBackground({ kind: 'cover', positionXPercent: 50, positionYPercent: 30 })).toEqual({
      backgroundSize: 'cover',
      backgroundPosition: '50% 30%',
      backgroundRepeat: 'no-repeat',
    })
    expect(cropBackground(COVER_CROP).backgroundPosition).toBe('50% 50%')
  })
})
