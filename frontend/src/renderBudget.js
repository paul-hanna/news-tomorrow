// Cap actual framebuffer area as well as DPR. A 4K external display can
// exceed the pixel budget even at the browser's nominal 1x scale.
const limits = [
  { dpr: 1.5, pixels: 2073600 },
  { dpr: 1.15, pixels: 1440000 },
  { dpr: 0.9, pixels: 921600 },
  { dpr: 0.75, pixels: 589824 }
]

export function pixelRatio(width, height, deviceRatio, level = 0) {
  const limit = limits[level]
  return Math.min(deviceRatio, limit.dpr, Math.sqrt(limit.pixels / Math.max(1, width * height)))
}

// Sample only consecutive frames during navigation. Idle animation, tab
// switches and time spent waiting for input are not evidence of a slow GPU.
export function createFrameBudget() {
  let level = 0, frames = 0, seconds = 0, fastWindows = 0, cooling = 0
  let movingLastFrame = false
  return (moving, delta) => {
    const sample = moving && movingLastFrame && delta > 0 && delta < 1
    movingLastFrame = moving
    if (!sample) {
      if (delta >= 1) frames = seconds = fastWindows = 0
      return level
    }

    frames++
    seconds += delta
    if (seconds >= 1) {
      const fps = frames / seconds
      frames = seconds = 0
      if (fps < 38 && level < limits.length - 1) {
        level++
        fastWindows = 0
        cooling = 5
      } else if (cooling > 0) {
        cooling--
      } else if (fps > 55 && level > 0) {
        if (++fastWindows >= 4) {
          level--
          fastWindows = 0
        }
      } else {
        fastWindows = 0
      }
    }
    return level
  }
}
