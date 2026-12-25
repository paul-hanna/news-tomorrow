import { CanvasTexture, SRGBColorSpace } from 'three'

// A single painted panorama shared by the two banks of windows.
export function skylineTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  let seed = 1978
  const random = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296)
  function rect(color, x, y, w, h) {
    ctx.fillStyle = color
    ctx.fillRect(x, y, w, h)
  }
  function wash(stops) {
    const gradient = ctx.createLinearGradient(0, 0, 0, 512)
    for (const [offset, color] of stops) gradient.addColorStop(offset, color)
    rect(gradient, 0, 0, 1024, 512)
  }
  wash([[0, '#29516a'], [.34, '#6193a6'], [.53, '#aac4c7'], [.64, '#f8c79c'], [1, '#718893']])
  for (let i = 0; i < 70; i++) {
    const x = random() * 1224 - 200, y = 100 + random() * 223
    const w = 80 + random() * 400
    const mist = ctx.createLinearGradient(x, 0, x + w, 0)
    mist.addColorStop(0, 'transparent')
    mist.addColorStop(.5, y > 238 ? '#ffebcf24' : '#cbe0e918')
    mist.addColorStop(1, 'transparent')
    rect(mist, x, y, w, random() * 4)
  }

  // The width of the window grid changes with each band of buildings.
  function tower(x, y, w, face, pitch, antenna = 0) {
    const side = Math.floor(w * (.12 + random() * .24))
    const roof = Math.max(2, Math.round(w * .09))
    rect(face, x, y, w, 512 - y)
    rect(face, x + roof, y - roof, w * .46, roof)
    rect(face, x + w * .62, y - roof * .55, w * .15, roof)
    if (antenna) {
      rect(face, x + w * .34, y - antenna, 1.6, antenna)
      rect(face, x + w * .39, y - antenna * .6, 1, antenna * .6)
      rect('#ff8e68', x + w * .34, y - antenna, 2, 2)
    }
    rect('#04162552', x, y, side, 512 - y)
    if (!pitch) return
    const inset = x + side + 2
    const columns = Math.floor((w - side - 3) / pitch)
    const spacing = (w - side - 3) / columns
    const lit = random() * .17 + .04
    const panes = random() > .5 ? '#8ac7df35' : '#020c1942'
    for (let row = y + pitch; row < 512; row += pitch) {
      const open = random() < .13
      if (random() < .08) continue
      rect(panes, inset, row, w - side - 3, pitch * .53)
      for (let j = 0; j < columns; j++) {
        const col = inset + j * spacing
        if (random() < (open ? .72 : lit)) {
          rect(random() < .7 ? '#ffda9acc' : '#abdcecaa', col + pitch * .22, row, spacing * .73, pitch * .48)
        }
      }
    }
    for (let j = 0; j < columns; j++) {
      rect(face, inset + j * spacing, y, pitch * .22, 512 - y)
    }
  }

  for (let x = -10; x < 1024; x += 12) {
    tower(x, 326 - Math.floor(random() ** 3 * 68), 12 + random() * 19, '#7c94a0', 0)
  }
  for (let x = -20; x < 1024; x += 29) {
    tower(x, 337 - Math.floor(random() ** 2 * 105), 28 + random() * 25, '#506e80', 4)
  }
  tower(215, 170, 66, '#375869', 5, 55)
  tower(728, 202, 71, '#37596e', 5, 33)
  tower(926, 159, 55, '#446378', 5)
  wash([[.34, '#c9d7d900'], [.7, '#e1d3be6b'], [1, '#b8c2cc99']])
  for (let x = -36; x < 1024; x += 61) {
    tower(x, 406 - Math.floor(random() * 118), 54 + random() * 37, '#274454', 7)
  }
  tower(26, 230, 102, '#1d3545', 8, 30)
  tower(375, 318, 115, '#182e3c', 10)
  tower(548, 257, 97, '#213e4b', 9)
  tower(814, 345, 131, '#1a3341', 10, 40)
  wash([[.57, '#6094ae00'], [1, '#2b505e75']])

  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  return texture
}
