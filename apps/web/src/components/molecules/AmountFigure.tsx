import { formatMesoUnits } from '@maple-routine/core/lib/drop/drop-price'

/** 단위 글자를 가르는 정규식. 잡는 괄호라 `split` 이 단위 글자도 함께 돌려준다 */
const AMOUNT_UNIT = /([조억만천])/

/**
 * 가계부 창의 큰 숫자 한 덩어리. 앱의 `AmountFigure` 와 같다. 저장 바로 위 오른쪽에 서고 못 친다. 사람이 치는 것은 금액 칸이고 이것은
 * 앱이 센 합계라서다.
 *
 * 한국어 단위로 접어(`33억 6978만`) 단위 글자만 한 단계 작게 얹고, 오른쪽에 통화를 둔다. 0 이면 숫자가 흐리다.
 *
 * 사냥 계산기의 합계는 앞에 흐린 `약` 이 붙는다(`approximate`). 젠 주기 · 마릿수 · 레벨로 미리 센 값이지 실제로 받은 액수가 아니라서다.
 * 0 에는 붙이지 않는다. 센 것이 없다. 글자는 통화와 같은 크기 · 색이라 숫자를 가리지 않는다.
 *
 * @example <AmountFigure value={form.net} unit="메소" />
 */
export function AmountFigure({ value, unit, approximate = false }: { readonly value: number; readonly unit: string; readonly approximate?: boolean }) {
  const parts = formatMesoUnits(value)
    .split(AMOUNT_UNIT)
    .filter((part) => part !== '')
  return (
    <div className="flex items-start gap-1.5">
      <p className={`flex-1 text-right text-2xl font-bold tracking-[-0.03em] tabular-nums ${value === 0 ? 'text-text-subtle' : 'text-text'}`}>
        {approximate && value !== 0 ? <span className="mr-1 text-xs font-normal text-text-muted">약</span> : null}
        {parts.map((part, index) =>
          AMOUNT_UNIT.test(part) ? (
            <span key={index} className="text-lg">
              {part}
            </span>
          ) : (
            part
          ),
        )}
      </p>
      {/* 통화는 숫자와 같은 줄 상자의 바닥에 붙는다. 시안의 기준선 맞춤이다 */}
      <span className="flex h-[31px] shrink-0 items-end pb-[5px] text-xs text-text-muted">{unit}</span>
    </div>
  )
}
