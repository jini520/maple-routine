import { Tag } from 'lucide-react'

import { CountBadge } from '../atoms/CountBadge'

/**
 * 아이템 가격 입력 창을 여는 머리 줄 버튼. 앱의 떠 있는 `DropPriceFab` 자리를 웹은 보스 수입 제목 줄에 둔다. 캐릭터가 많으면 레일 아래 버튼이
 * 밀려 안 보여서다.
 *
 * 오른쪽 위에 보고 있는 주의 가격 미입력 건수가 선다. 모르는 수(`null`)와 0 은 배지를 세우지 않는다. 배지가 `9+` 여도 화면 읽기 도구는
 * 실제 수를 읽는다.
 *
 * @example <DropPriceButton unpriced={useUnpricedDropCount(periodKey)} onClick={open} />
 */
export function DropPriceButton({ unpriced, onClick }: { readonly unpriced: number | null; readonly onClick: () => void }) {
  const showsBadge = unpriced !== null && unpriced > 0
  return (
    <span className="relative flex shrink-0 pt-[3px] pr-[3px]">
      <button
        type="button"
        aria-label={showsBadge ? `아이템 가격 입력, 미입력 ${unpriced}건` : '아이템 가격 입력'}
        onClick={onClick}
        className="flex h-[30px] items-center gap-[5px] rounded-full bg-accent pr-[13px] pl-[11px] text-sm font-semibold whitespace-nowrap text-on-accent hover:brightness-95"
      >
        <Tag size={16} strokeWidth={2} aria-hidden="true" />
        아이템 가격 입력
      </button>
      {showsBadge ? <CountBadge count={unpriced} className="absolute -top-0.5 right-0" /> : null}
    </span>
  )
}
