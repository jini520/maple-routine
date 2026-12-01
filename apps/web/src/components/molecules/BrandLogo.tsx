import { MapleLeaf } from '../atoms/icons'

/**
 * 단풍잎과 `메이플 루틴` 글자를 나란히 둔 로고. 상단 바 왼쪽과 footer 가 같은 모양을 쓴다.
 *
 * @example
 * <BrandLogo />
 */
export function BrandLogo() {
  return (
    <span className="flex items-center gap-1.5">
      <MapleLeaf size={24} className="shrink-0 text-accent" />
      <span className="text-base font-bold whitespace-nowrap text-text">메이플 루틴</span>
    </span>
  )
}
