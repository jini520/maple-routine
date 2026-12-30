import { renderOverlay } from '../../../components/__tests__/render-atom'
import { WaitingRoomLock } from '../WaitingRoomLock'

describe('WaitingRoomLock', () => {
  // 차례는 앱이 스스로 다시 묻는다. 버튼이 있으면 눌러서 들어가는 것으로 읽힌다.
  it('제목과 설명을 보이고 버튼이 없다', async () => {
    const view = await renderOverlay(<WaitingRoomLock ahead={12} etaSeconds={20} />)

    expect(view.getByText('차례를 기다리고 있어요')).toBeTruthy()
    expect(view.getByText('사람이 많아 잠시 기다려주세요. 차례가 오면 자동으로 열려요')).toBeTruthy()
    expect(view.queryAllByRole('button')).toHaveLength(0)
  })

  it('앞 기기 수를 세 자리마다 쉼표를 찍어 적고, 남은 시간을 올려 적는다', async () => {
    const view = await renderOverlay(<WaitingRoomLock ahead={1284} etaSeconds={214} />)

    expect(['앞에', '1,284', '명', '약 4분'].map((text) => view.queryByText(text) !== null)).toEqual([true, true, true, true])
  })

  // DB 가 바빠 들이기를 멈춘 동안 맨 앞 기기가 이렇게 된다. 칸을 비우면 대기실이 고장 난 것으로 읽힌다.
  it('앞에 기다리는 기기가 없어도 0 을 적는다', async () => {
    const view = await renderOverlay(<WaitingRoomLock ahead={0} etaSeconds={1} />)

    expect(['0', '약 10초'].map((text) => view.queryByText(text) !== null)).toEqual([true, true])
  })
})
