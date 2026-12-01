/**
 * 수익을 가리키는 아이콘. 원통형 동전 더미 뒤에 앞 동전 하나가 겹친 입체 라인 드로잉이다.
 *
 * **수익을 가리키는 자리는 전부 이것 하나를 쓴다**. 하단 탭바 · 총 수익 헤드라인
 * 엠블럼 · 빈 상태 · 가계부 수입 줄이 그렇다. 사용자가 고른 그림이 lucide 에 없어 직접 그렸고,
 * lucide `coins` 로 대체하면 안 된다. 그것도 동전 더미라 이 아이콘과 뜻이 겹친다.
 *
 * 좌표는 웹과 같은 `@maple-routine/tokens/icon-paths` 의 `PROFIT_ICON` 이다. 겹침을 `clipPath`·`mask` 가 아니라 좌표로
 * 표현한다. 한 화면에 여러 번 그리면 마스크 id 가 중복되고, `react-native-svg` 의 defs 조회도 id 문자열로 한다.
 */
import { Circle, Ellipse, Path } from 'react-native-svg'

import { PROFIT_ICON } from '@maple-routine/tokens/icon-paths'

import { IconSvg, type IconProps } from './icon-base'

/**
 * 수익 아이콘 하나.
 *
 * `fill` 을 주면 **닫힌 모양(동전 두 개)만** 채워지고 단을 그리는 호 셋은 선으로 남는다. 호까지
 * 채우면 동전 사이의 단이 면에 묻혀 그림이 뭉개진다.
 *
 * @example
 * // 헤드라인 엠블럼. 크기와 색은 클래스가 정한다
 * <ProfitIcon className="h-[18px] w-[18px] text-primary-ink" strokeWidth={2} aria-hidden />
 *
 * @example
 * // 하단바. 클래스를 못 쓰는 자리라 색과 크기를 값으로 준다
 * <ProfitIcon color={color} size={22} fill={active ? color : 'none'} />
 */
export function ProfitIcon(props: IconProps): React.JSX.Element {
  const { top, lines, coin } = PROFIT_ICON
  return (
    <IconSvg testID="profit-icon" {...props}>
      <Ellipse cx={top.cx} cy={top.cy} rx={top.rx} ry={top.ry} fill={props.fill ?? 'none'} />
      {lines.map((d) => (
        <Path key={d} d={d} />
      ))}
      <Circle cx={coin.cx} cy={coin.cy} r={coin.r} fill={props.fill ?? 'none'} />
    </IconSvg>
  )
}
