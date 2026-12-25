import test from 'node:test'
import assert from 'node:assert/strict'
import { BufferGeometry, Float32BufferAttribute } from 'three'
import { createFrameBudget, pixelRatio } from '../src/renderBudget.js'
import { distantGeometry } from '../src/distantGeometry.js'

test('high-DPI and external displays stay within the pixel budget', () => {
  for (const [w, h, ratio] of [[1280, 720, 2], [3840, 2160, 1], [390, 844, 3]]) {
    const dpr = pixelRatio(w, h, ratio)
    assert.ok(dpr <= ratio && dpr <= 1.5)
    assert.ok(w * h * dpr * dpr <= 2073600)
    assert.ok(pixelRatio(w, h, ratio, 3) < dpr)
  }
})

test('idle and background time do not lower resolution, sustained slow navigation does', () => {
  const budget = createFrameBudget()
  for (let i = 0; i < 100; i++) assert.equal(budget(false, 1 / 15), 0)
  assert.equal(budget(true, 15), 0)
  for (let i = 0; i < 21; i++) budget(true, 1 / 20)
  assert.equal(budget(false, 1), 1)
  for (let i = 0; i < 200; i++) budget(true, 1 / 20)
  assert.equal(budget(false, 1), 3)
  for (let i = 0; i < 1000; i++) budget(true, 1 / 60)
  assert.equal(budget(false, 1), 0)
})

test('distant scans share a reduced mesh while preserving UVs and the near mesh', () => {
  const near = new BufferGeometry()
  near.setAttribute('position', new Float32BufferAttribute([0,0,0, .01,0,0, 0,1,0, 1,0,0], 3))
  near.setAttribute('uv', new Float32BufferAttribute([0,0, 1,0, 0,1, 1,1], 2))
  near.setIndex([0,1,2, 1,3,2])
  const far = distantGeometry(near)
  assert.equal(far, distantGeometry(near))
  assert.equal(far.index.count, 3)
  assert.equal(far.attributes.uv, near.attributes.uv)
  assert.equal(near.index.count, 6)
  assert.equal(near.attributes.position.getX(0), 0)
})
