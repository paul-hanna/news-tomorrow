import * as THREE from 'three'

// The room has fixed walls and fixtures. Paint their surface detail and
// diffuse light once, so adding a fluorescent panel doesn't add a light.
function canvas(width, height = width) {
  const sheet = document.createElement('canvas')
  sheet.width = width
  sheet.height = height
  return sheet.getContext('2d')
}

function texture(ctx, x = 1, y = 1) {
  const map = new THREE.CanvasTexture(ctx.canvas)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.repeat.set(x, y)
  return map
}

function noise(ctx, amount, seed = 713) {
  const { width, height } = ctx.canvas
  const image = ctx.getImageData(0, 0, width, height)
  const bytes = image.data
  for (let i = 0; i < bytes.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const v = ((seed >>> 24) - 128) * amount / 128
    bytes[i] += v
    bytes[i + 1] += v
    bytes[i + 2] += v
  }
  ctx.putImageData(image, 0, 0)
}

export function pool(ctx, x, y, w, h, color) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(w, h)
  const shade = ctx.createRadialGradient(0, 0, 0, 0, 0, 1)
  shade.addColorStop(0, color)
  shade.addColorStop(1, 'transparent')
  ctx.fillStyle = shade
  ctx.fillRect(-1, -1, 2, 2)
  ctx.restore()
}

export function carpetMap(fish, plants, furnishings) {
  const ctx = canvas(1040, 1560)
  ctx.scale(40, 40)
  ctx.translate(13, 24)
  ctx.fillStyle = '#2c4547'
  ctx.fillRect(-13, -24, 26, 39)
  ctx.fillStyle = '#355457'
  ctx.fillRect(-2.5, -24, 5, 39)
  for (const side of [-1, 1]) {
    for (const [offset, width, color] of [[2.5, .23, '#1c3334'], [2.5, .038, '#ac9565'], [2.61, .025, '#ac9565'], [12.6, .055, '#9c875c']]) {
      ctx.fillStyle = color
      ctx.fillRect(side * offset, -24, side * width, 39)
    }
  }
  for (let i = 0; i < 40; i++) {
    for (let j = 0; j < 60; j++) {
      ctx.fillStyle = (i + j) % 2 ? '#ffffff04' : '#00000008'
      ctx.fillRect(-13 + .65 * i, -24 + .65 * j, .65, .65)
    }
  }
  for (let z = -20.75; z < 15; z += 6.5) {
    for (const x of [-9.75, -3.25, 3.25, 9.75]) pool(ctx, x, z, 4.4, 4.7, '#fff4cb28')
  }
  for (const side of [-1, 1]) {
    for (const z of [-20.75, -14.25, -7.75, -1.25, 5.25, 11.75]) {
      pool(ctx, side * 12.9, z, 2.65, 2.9, '#99ddff35')
    }
    for (const z of [3.72, 8.68]) pool(ctx, side * 5.5, z, 2.35, 2.4, '#ffbd6455')
    pool(ctx, side * 9, -23.9, 4, 8, '#a8e3ff50')
  }
  for (const [x, z, rx, rz] of furnishings) pool(ctx, x, z, rx, rz, '#020505d9')
  for (const [x, z, scale] of plants) pool(ctx, x, z, .83 * scale, .83 * scale, '#020605ef')
  for (const [, x, z] of fish) pool(ctx, x, z, .54, .44, '#010506c0')
  // A short, slightly irregular pile and fine alternating yarns.
  ctx.resetTransform()
  ctx.fillStyle = '#0a172022'
  for (let x = 0; x < 1040; x += 3) ctx.fillRect(x, 0, 1, 1560)
  noise(ctx, 15)
  return texture(ctx)
}

export function ceilingMap() {
  const ctx = canvas(768)
  ctx.fillStyle = '#494841'
  ctx.fillRect(0, 0, 768, 768)
  for (let x = 0; x < 768; x += 192) {
    for (let y = 0; y < 768; y += 192) {
      ctx.fillStyle = '#beb7a2'
      ctx.fillRect(x + 1, y + 1, 190, 190)
      ctx.fillStyle = '#68675e'
      ctx.fillRect(x + 3, y + 3, 186, 186)
      ctx.fillStyle = '#999688'
      ctx.fillRect(x + 5, y + 5, 184, 184)
    }
  }
  // Perforated mineral-fibre panels and a return-air slot.
  for (let i = 0; i < 8800; i++) {
    ctx.fillStyle = '#29261f33'
    ctx.fillRect((i * 643.17) % 768, (i * i * 13.37) % 768, 1.6, 1)
  }
  ctx.fillStyle = '#49483e'
  ctx.fillRect(14, 614, 164, 105)
  ctx.fillStyle = '#969184'
  for (let i = 0; i < 17; i++) ctx.fillRect(16, 616 + i * 6, 160, 2)
  pool(ctx, 384, 384, 380, 383, '#fff1bd8a')
  ctx.fillStyle = '#3a3b32'
  ctx.fillRect(261, 192, 246, 384)
  for (const x of [268, 387]) {
    const tube = ctx.createLinearGradient(x, 0, x + 113, 0)
    tube.addColorStop(0, '#d5cdb2')
    tube.addColorStop(.08, '#fff6d7')
    tube.addColorStop(.25, '#fffef1')
    tube.addColorStop(.5, '#fffbe6')
    tube.addColorStop(.75, '#fffef1')
    tube.addColorStop(.92, '#fff6d7')
    tube.addColorStop(1, '#d5cdb2')
    ctx.fillStyle = tube
    ctx.fillRect(x, 199, 113, 370)
    ctx.fillStyle = '#c3aa7322'
    for (let i = 200; i < 566; i += 4) ctx.fillRect(x, i, 113, 1)
    ctx.fillStyle = '#635f4955'
    ctx.fillRect(x, 383, 113, 2)
  }
  noise(ctx, 5)
  return texture(ctx, 4, 6)
}

export function walnutMap() {
  const ctx = canvas(512)
  const image = ctx.createImageData(512, 512)
  const d = image.data
  for (let y = 0; y < 512; y++) {
    const bend = Math.sin(y * .009) * 1.8 + Math.cos(y * .017)
    for (let x = 0; x < 512; x++) {
      const a = Math.abs(x % 128 - 64)
      const p = a + bend * Math.sin(a * .15)
      const g = 6 * Math.cos(.27 * p) + 3 * Math.sin(p * 1.95) + 4 * Math.sin(p * 4.49 + y * .035)
        + 9 * Math.sin(.077 * p + .003 * y) + 6 * Math.sin(x * .024)
      const i = (y * 512 + x) * 4
      d[i] = 107 + g
      d[i + 1] = 61 + g * .78
      d[i + 2] = 35 + g * .55
      d[i + 3] = 255
    }
  }
  ctx.putImageData(image, 0, 0)
  noise(ctx, 5)
  return texture(ctx)
}

export function newsprintMap() {
  const ctx = canvas(256, 320)
  ctx.fillStyle = '#dad2b7'
  ctx.fillRect(0, 0, 256, 320)
  ctx.fillStyle = '#3a3b36'
  ctx.fillRect(12, 12, 232, 4)
  ctx.fillRect(12, 21, 232, 15)
  ctx.fillRect(12, 40, 232, 2)
  ctx.fillStyle = '#697370'
  ctx.fillRect(13, 63, 111, 74)
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 48; j++) {
      if (j < 16 && i < 2) continue
      ctx.fillStyle = j % 10 ? '#676454' : '#302e29'
      ctx.fillRect(13 + i * 59, 62 + 5 * j, 50 + 4 * Math.sin(j * 6.1), j % 10 ? 2 : 4)
    }
  }
  return texture(ctx)
}

export function terminalMap() {
  const ctx = canvas(256, 194)
  ctx.fillStyle = '#051d19'
  ctx.fillRect(0, 0, 256, 194)
  pool(ctx, 120, 97, 165, 128, '#2d4938')
  ctx.fillStyle = '#9ee6a5'
  for (let j = 0; j < 16; j++) {
    for (let i = 0; i < 36; i++) {
      if ((i % 10) === 8 || (j + i * 13) % 7 === 1 || (j > 11 && i > 12)) continue
      ctx.fillRect(14 + i * 6, 15 + 10 * j, 4, 1 + (i * j + 3) % 6)
    }
  }
  ctx.fillRect(14, 176, 7, 4)
  return texture(ctx)
}
