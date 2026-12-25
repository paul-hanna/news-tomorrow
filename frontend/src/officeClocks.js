import { CanvasTexture, SRGBColorSpace } from 'three'

const cities = [
  ['NEW YORK', 'America/New_York'],
  ['LONDON', 'Europe/London'],
  ['TOKYO', 'Asia/Tokyo']
]

// One small atlas, repainted only when a minute changes.
export function clockFaces() {
  const canvas = document.createElement('canvas')
  canvas.width = 768
  canvas.height = 320
  const ctx = canvas.getContext('2d')
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  const zones = cities.map(([, timeZone]) => new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone
  }))

  function paint(date) {
    ctx.clearRect(0, 0, 768, 320)
    cities.forEach(([city], i) => {
      const [hour, minute] = zones[i].format(date).split(':').map(Number)
      ctx.save()
      ctx.translate(128 + 256 * i, 128)
      function disk(radius, color) {
        ctx.beginPath()
        ctx.arc(0, 0, radius, 0, Math.PI * 2)
        ctx.fillStyle = color
        ctx.fill()
      }
      disk(126, '#241e19')
      disk(121, '#c8a362')
      disk(117, '#161b1a')
      disk(109, '#eee3c5')
      ctx.fillStyle = '#181c1c'
      for (let j = 0; j < 60; j++) {
        const major = j % 5 === 0
        ctx.fillRect(major ? -3 : -1, -102, major ? 6 : 2, major ? 19 : 7)
        ctx.rotate(Math.PI / 30)
      }
      function hand(turn, width, length) {
        ctx.save()
        ctx.rotate(turn * 2 * Math.PI)
        ctx.fillRect(-width / 2, -length, width, length + 12)
        ctx.restore()
      }
      hand((hour + minute / 60) / 12, 10, 65)
      hand(minute / 60, 6, 94)
      disk(7, '#ac4028')
      ctx.fillStyle = '#1e1916'
      ctx.fillRect(-115, 137, 230, 50)
      ctx.font = 'bold 29px Arial, sans-serif'
      ctx.textAlign = 'center'
      ctx.fillStyle = '#e3cea8'
      ctx.fillText(city, 0, 173)
      ctx.restore()
    })
    texture.needsUpdate = true
  }
  paint(new Date())
  return { texture, paint }
}
