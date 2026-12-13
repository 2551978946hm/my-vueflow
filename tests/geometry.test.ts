import test from 'node:test'
import assert from 'node:assert/strict'
import { constrainDrag, nodeHeight, nodeWidth } from '../src/core/geometry.ts'

const bounds = { x: 0, y: 0, width: nodeWidth + 100, height: nodeHeight + 100 }

test('group drag uses the tightest limit on each axis', () => {
  const group = [{ x: 10, y: 80 }, { x: 70, y: 30 }]
  assert.deepEqual(constrainDrag(90, 90, group, bounds), { dx: 30, dy: 20 })
  assert.deepEqual(constrainDrag(-90, -90, group, bounds), { dx: -10, dy: -30 })
  assert.deepEqual(constrainDrag(-90, 90, group, null), { dx: -90, dy: 90 })
})

test('outlying nodes can move toward bounds without jumping or moving farther out', () => {
  const group = [{ x: -20, y: 120 }]
  assert.deepEqual(constrainDrag(5, -5, group, bounds), { dx: 5, dy: -5 })
  assert.deepEqual(constrainDrag(-5, 5, group, bounds), { dx: 0, dy: 0 })
})

test('group dragging respects different node sizes on each axis', () => {
  const group = [{ x: 0, y: 0, width: 180, height: 20 }, { x: 60, y: 30, width: 32, height: 115 }]
  assert.deepEqual(constrainDrag(90, 90, group, bounds), { dx: 18, dy: 7 })
})
