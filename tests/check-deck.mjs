import test from 'node:test'
import assert from 'node:assert/strict'
import { swipeStep, cardPose, rotateDeck, schools } from '../mojuan-xiuxian/src/game/deck.ts'

test('三道顺序和逆序循环，左滑顶牌沉底', () => {
  assert.deepEqual(schools, ['sword','poison','corpse'])
  for (let i = 0; i < schools.length; i++) {
    const next = rotateDeck(i, 1)
    assert.equal(rotateDeck(next, -1), i)
    assert.equal(rotateDeck(i, -next), 2)
    assert.equal(rotateDeck(rotateDeck(next, 1), 1), i)
  }
})
test('快拨、慢拉、短滑和竖向手势', () => {
  assert.equal(swipeStep(-22, 3, 190), 1)
  assert.equal(swipeStep(48, 4, 900), -1)
  assert.equal(swipeStep(47, 2, 200), 0)
  assert.equal(swipeStep(-90, 100, 150), 0)
  assert.equal(swipeStep(10, 1, 30), 0)
})
test('跟手时只拖动顶牌，出牌后才更换层级', () => {
  assert.match(cardPose(0, -31, 0, false).transform, /-31px/)
  assert.doesNotMatch(cardPose(1, -31, 0, false).transform, /-31px/)
  assert.match(cardPose(0, 0, 1, false).transform, /-113%/)
  assert.match(cardPose(0, 0, -1, false).transform, /\(113%/)
  assert.deepEqual([0,1,2].map(i => cardPose(i, 0, 0, true).zIndex), [3,2,1])
})
