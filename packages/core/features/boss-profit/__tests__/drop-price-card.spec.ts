// 가격 연쇄의 확인 버튼 글자. 앱의 드롭 시트 · 가격 입력 화면과 웹의 두 창이 같은 함수로 센다.
// 앞뒤로 오가는 연쇄라 `매긴 것` 은 지금 자리를 빼고, 이 연쇄에서 매긴 값과 열 때 이미 매겨진 값을 함께 세야 한다.
import { chainConfirmLabels, type PriceEdit } from '../drop-price-card'

const EDIT: PriceEdit = { meso: 100, share: { mode: 'even', partySize: 1, myShare: 2, sharesTotal: 3 } }

describe('chainConfirmLabels', () => {
  const entered = (item: { entered: boolean }) => item.entered

  it('마지막 자리는 지금 자리를 뺀 매긴 수에 지금 값을 더해 센다. 연쇄에서 매긴 것과 열 때 매겨진 것을 함께 센다', () => {
    const items = [{ entered: true }, { entered: false }, { entered: false }]
    const edits = new Map([[1, EDIT]])

    expect(chainConfirmLabels(items, 2, edits, entered)).toEqual({ confirmLabel: '3개 입력 완료', confirmEmptyLabel: '2개 입력 완료' })
  })

  it('이미 매긴 자리로 돌아오면 빈 칸으로 끝내도 그 값이 남아 센다', () => {
    const items = [{ entered: false }, { entered: false }]
    const edits = new Map([[1, EDIT]])

    expect(chainConfirmLabels(items, 1, edits, entered).confirmEmptyLabel).toBe('1개 입력 완료')
  })
})
