import { BottomDock } from '../../../src/components/atoms/BottomDock'
import { Button } from '../../../src/components/atoms/Button'
import type { Cards } from '../../card'

const noop = () => undefined

export const cards = {
  BottomDock: {
    height: 170,
    width: 390,
    // 영역은 화면 아래에 붙는다. 카드에서는 이 상자가 화면이다.
    render: () => (
      <div className="relative h-[150px] translate-x-0">
        <BottomDock className="gap-[3px] bg-bg">
          <Button variant="primary" onClick={noop} className="h-[52px] w-full">
            수정
          </Button>
          <Button variant="danger" onClick={noop} className="w-full">
            삭제
          </Button>
        </BottomDock>
      </div>
    ),
  },
} satisfies Cards
