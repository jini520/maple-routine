import type { PricedDropView } from '@maple-routine/core/features/today/view-model'
import { dropItemIconOf } from '@maple-routine/core/lib/assets/asset-lookup'
import { formatMesoShort } from '@maple-routine/core/lib/boss/boss-profit-delta'
import Link from 'next/link'

import { imageSrc } from '../../lib/image-ref'
import { WidgetPanel } from '../molecules/WidgetPanel'

/**
 * 이번 주 최고가. 가격을 적은 이번 주 드롭 가운데 실수령액이 가장 큰 아이템의 아이콘과 금액이다. 누르면 보스 수입으로 간다.
 *
 * @example <TopPriceWidget item={view.topItem} />
 */
export function TopPriceWidget({ item, className }: { readonly item: PricedDropView | null; readonly className?: string }) {
  const icon = item === null ? null : dropItemIconOf(item.itemKey)
  return (
    <WidgetPanel title="이번 주 최고가" className={className}>
      {item === null ? (
        <p className="text-xs text-text-muted">가격이 입력된 아이템이 없습니다</p>
      ) : (
        <Link
          href="/profit"
          aria-label={`${item.itemName} ${formatMesoShort(item.payoutMeso)} 메소, 보스 수입에서 보기`}
          className="flex items-center gap-[11px] rounded-2xl bg-field py-[11px] pr-[13px] pl-[11px] hover:bg-hover"
        >
          <span className="flex h-9 w-11 shrink-0 items-center justify-center rounded-xl bg-panel">
            {icon === null ? null : <img src={imageSrc(icon)} alt="" className="size-[30px] object-contain" />}
          </span>
          <span className="whitespace-nowrap text-text-muted">
            <span className="text-base font-bold text-text tabular-nums">{formatMesoShort(item.payoutMeso)}</span>
            <span className="text-xs"> 메소</span>
          </span>
        </Link>
      )}
    </WidgetPanel>
  )
}
