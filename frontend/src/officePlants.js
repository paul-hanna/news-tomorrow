import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh,
  MeshStandardMaterial, Vector3
} from 'three'

// One indexed batch per finish, shared by every planter in the room.
function batch() {
  const positions = [], colors = [], indices = []
  return {
    vertex(point, tint) {
      positions.push(point.x, point.y, point.z)
      colors.push(tint.r, tint.g, tint.b)
      return positions.length / 3 - 1
    },
    face(...corners) { indices.push(...corners) },
    addTo(group, name, finish) {
      if (!indices.length) return
      const geometry = new BufferGeometry()
      geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
      geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
      geometry.setIndex(indices)
      geometry.computeVertexNormals()
      const mesh = new Mesh(geometry, new MeshStandardMaterial({ vertexColors: true, ...finish }))
      mesh.name = name
      mesh.castShadow = mesh.receiveShadow = true
      group.add(mesh)
    }
  }
}

export function officePlants(placements) {
  const group = new Group()
  const metal = batch(), foliage = batch()
  const tau = 2 * Math.PI
  const up = new Vector3(0, 1, 0)
  const soil = new Color('#241c16')
  const profile = [
    // radius, height, finish of the band starting here
    [.335, 0, '#292520'], [.335, .04, '#423728'], [.377, .054, '#806a52'],
    [.398, .642, '#a28b6b'], [.405, .665, '#c1a683'], [.389, .68, '#514532'],
    [.361, .632]
  ]

  placements.forEach(([x, z, scale = 1], plant) => {
    // Repeatable variation keeps the geometry and its cached shadows aligned.
    let seed = (plant + 1) * 1789
    const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296)
    const point = (r, h, angle) => new Vector3(x + Math.cos(angle) * r * scale, h * scale, z + Math.sin(angle) * r * scale)
    const slices = 22
    const center = foliage.vertex(point(0, .632, 0), soil)
    for (let i = 0; i < slices; i++) {
      const a = tau * i / slices
      const edge = foliage.vertex(point(.361, .632, a), soil)
      foliage.face(center, i === slices - 1 ? center + 1 : edge + 1, edge)
    }
    // Duplicate the rings at each change in slope to keep machined edges crisp.
    for (let j = 0; j < profile.length - 1; j++) {
      const [radius, h, finish] = profile[j]
      const [nextRadius, nextH] = profile[j + 1]
      const tint = new Color(finish)
      for (let i = 0; i < slices; i++) {
        const a = tau * i / slices
        const b = metal.vertex(point(radius, h, a), tint)
        metal.vertex(point(nextRadius, nextH, a), tint)
        const c = i === slices - 1 ? b - 2 * i : b + 2
        metal.face(b, b + 1, c, c, b + 1, c + 1)
      }
    }

    // Older fronds open outward, younger ones rise through the middle.
    const rotation = random() * tau
    for (let k = 0; k < 8; k++) {
      const age = k / 7
      const a = rotation + 2.4 * k + .26 * random()
      const radial = new Vector3(Math.cos(a), 0, Math.sin(a))
      const side = new Vector3(-radial.z, 0, radial.x)
      const reach = .28 + age * .75 + .055 * random()
      const height = 2.66 - age * 1.38 + .07 * random()
      const base = .045 + .105 * age
      const stem = new Color('#7c8445').lerp(new Color('#40582d'), age)
      const tint = new Color('#75954a').lerp(new Color('#1c502e'), age)
      const spine = []
      for (let i = 0; i <= 7; i++) {
        const t = i / 7
        const h = .61 + (height - .61) * t + (.7 + 2.45 * age) * t * (1 - t)
        const p = point(base + (reach - base) * t * t, h, a)
        spine.push(p)
        // A tapered triangular stem follows the arch of each frond.
        const axis = radial.clone().multiplyScalar(height - .61 + (.7 + 2.45 * age) * (1 - 2 * t))
          .addScaledVector(up, -2 * (reach - base) * t).normalize()
        for (let j = 0; j < 3; j++) {
          const angle = tau * j / 3
          const radius = (.015 - .012 * t) * scale
          const v = foliage.vertex(p.clone().addScaledVector(side, radius * Math.cos(angle))
            .addScaledVector(axis, radius * Math.sin(angle)), stem)
          if (i) {
            const w = j === 2 ? v - 2 : v + 1
            foliage.face(v - 3, w - 3, v, v, w - 3, w)
          }
        }
      }

      // Narrow pinnae alternate along the stem. Their raised midribs catch
      // the light, while the ends bend toward the floor at different angles.
      for (const sign of [-1, 1]) {
        for (let j = 0; j < 9; j++) {
          const f = j / 8
          const t = .34 + .605 * f + .013 * sign + .012 * random()
          const segment = Math.floor(t * 7)
          const start = spine[segment].clone().lerp(spine[segment + 1], t * 7 - segment)
          const tangent = spine[segment + 1].clone().sub(spine[segment]).normalize()
          const length = (.23 + .15 * Math.sin(f * Math.PI) - .085 * f + .045 * random()) * scale
          const spread = sign * length * (.86 - .46 * f)
          const sweep = (.30 + .34 * f) * length
          const droop = length * (.55 + .34 * age + .24 * random())
          const width = (.023 + .017 * Math.sin(Math.PI * f) + random() * .006) * scale
          const shade = tint.clone().multiplyScalar(.64 + random() * .65)
          const along = u => start.clone().addScaledVector(side, spread * u)
            .addScaledVector(tangent, sweep * u)
            .addScaledVector(up, length * .29 * u - droop * u * u)
          const shoulder = along(.35), end = along(.76)
          const b = foliage.vertex(start, shade.clone().multiplyScalar(.6))
          foliage.vertex(shoulder.clone().addScaledVector(tangent, -width), shade)
          foliage.vertex(shoulder.clone().addScaledVector(up, .012 * scale), shade.clone().multiplyScalar(1.28))
          foliage.vertex(shoulder.clone().addScaledVector(tangent, width), shade)
          foliage.vertex(end.clone().addScaledVector(tangent, -.60 * width), shade)
          foliage.vertex(end.clone().addScaledVector(tangent, .60 * width), shade)
          foliage.vertex(along(1), shade.clone().multiplyScalar(.82))
          foliage.face(b, b+1, b+2, b, b+2, b+3, b+1, b+4, b+2,
            b+2, b+4, b+5, b+2, b+5, b+3, b+4, b+6, b+5)
        }
      }
    }
  })
  metal.addTo(group, 'Brushed bronze planters', { metalness: .72, roughness: .38 })
  foliage.addTo(group, 'Kentia palms', { side: DoubleSide, roughness: .73 })
  return group
}
