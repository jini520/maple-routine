import { placeTutorial } from '../tutorial-placement'

const PHONE = { width: 390, height: 844, safeTop: 59 }

describe('placeTutorial', () => {
  it('밝힌 곳 위에 서고, 캐릭터는 밝힌 곳의 반대쪽에 선다', () => {
    const onRight = placeTutorial(PHONE, { left: 300, top: 500, width: 70, height: 30 }, 120, 0)
    expect(onRight.bubble.top + 120).toBe(490)
    expect(onRight.flip).toBe(false)
    expect(onRight.figure.left).toBeLessThan(onRight.bubble.left)

    const onLeft = placeTutorial(PHONE, { left: 20, top: 500, width: 60, height: 30 }, 120, 0)
    expect(onLeft.flip).toBe(true)
    expect(onLeft.figure.left).toBeGreaterThan(onLeft.bubble.left + onLeft.bubble.width)
  })

  it('위에 설 높이가 없으면 손가락이 나오는 만큼 비우고 아래에 선다', () => {
    const hole = { left: 300, top: 70, width: 70, height: 30 }
    const plain = placeTutorial(PHONE, hole, 150, 0)
    expect(plain.bubble.top).toBe(110)
    expect(placeTutorial(PHONE, hole, 150, 20).bubble.top).toBe(plain.bubble.top + 20)
  })

  it('화면을 거의 다 채우는 곳을 가리켜도 말풍선이 화면 밖으로 나가지 않는다', () => {
    const { bubble } = placeTutorial(PHONE, { left: 16, top: 80, width: 358, height: 740 }, 150, 0)
    expect(bubble.top + 150).toBeLessThanOrEqual(PHONE.height)
  })

  it('좁은 화면에서는 말풍선이 줄어 캐릭터까지 화면 안에 선다', () => {
    const { bubble, figure } = placeTutorial({ width: 320, height: 568, safeTop: 20 }, { left: 250, top: 400, width: 50, height: 30 }, 160, 0)
    expect(figure.left).toBeGreaterThan(0)
    expect(bubble.left + bubble.width).toBeLessThanOrEqual(320)
  })
})
