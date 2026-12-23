import type { Cards } from '../../card'
import { CellButton, PressableCell } from '../../parts/atoms/PressableCell'
import { Text } from '../../parts/atoms/Text'

/** 가계부 시트의 빈 금액 칸. 상자 전체가 누르는 자리라 칸 이름을 눌러도 값 누르개가 받는다 */
export const cards: Cards = {
  PressableCell: {
    height: 100,
    render: () => (
      <PressableCell className="w-80 min-h-11 flex-row items-center gap-3 rounded-[10px] bg-card-inset px-3 py-2">
        <Text className="shrink-0 text-xs text-text-muted">금액</Text>
        <CellButton role="button" aria-label="금액" onPress={() => undefined} className="h-5 flex-1">
          <Text className="text-right text-sm text-text-disabled">0</Text>
        </CellButton>
      </PressableCell>
    ),
  },
}
