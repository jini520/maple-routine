// 파티 칸 이름의 줄 나누기. 한글 넷까지 한 줄이고, 영문은 좁아 더 많이 들며, 넘치면 반에서 나뉘는지 본다.
import { nameLinesOf } from '../name-lines'

describe('nameLinesOf', () => {
  it('한글 네 글자까지는 한 줄, 넘치면 반에서 두 줄이다', () => {
    expect(nameLinesOf('진격캐넌')).toEqual(['진격캐넌'])
    expect(nameLinesOf('메이플루틴')).toEqual(['메이플', '루틴'])
  })

  it('영문은 좁아 여섯 글자까지 한 줄이다', () => {
    expect(nameLinesOf('Maple1')).toEqual(['Maple1'])
    expect(nameLinesOf('MapleRoutine')).toEqual(['MapleR', 'outine'])
  })
})
