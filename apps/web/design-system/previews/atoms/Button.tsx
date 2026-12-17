import { Button } from '../../../src/components/atoms/Button'
import type { Cards } from '../../card'

const noop = () => undefined

export const cards = {
  Button: {
    height: 120,
    render: () => (
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="primary" onClick={noop}>
          계속하기
        </Button>
        <Button variant="tint" onClick={noop}>
          키 확인
        </Button>
        <Button variant="danger" onClick={noop}>
          삭제
        </Button>
        <Button variant="primary" onClick={noop} disabled>
          계속하기
        </Button>
        <Button variant="primary" onClick={noop} busy>
          계속하기
        </Button>
      </div>
    ),
  },
} satisfies Cards
