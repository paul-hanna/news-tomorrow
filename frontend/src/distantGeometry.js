import { BufferGeometry } from 'three'

// All three scans are 2.3 units tall, unlit and UV-mapped. Only the body
// changes at a distance. Keep separate UVs on either side of a texture seam.
const distantScans = new WeakMap()

export function distantGeometry(source) {
  if (distantScans.has(source)) return distantScans.get(source)
  const { position, uv } = source.attributes
  if (!source.index || !uv || position.isInterleavedBufferAttribute) return source

  // Cluster vertices once per species. Using the cell centroid keeps even
  // thin fins in place and gives coincident vertices the same new position.
  const cells = new Map()
  const byVertex = new Array(position.count)
  const step = 0.045
  for (let i = 0; i < position.count; i++) {
    const x = position.getX(i), y = position.getY(i), z = position.getZ(i)
    const key = Math.round(x / step) + 1024 * (Math.round(y / step) + 1024 * Math.round(z / step))
    let cell = cells.get(key)
    if (!cell) {
      cell = { x: 0, y: 0, z: 0, count: 0 }
      cells.set(key, cell)
    }
    cell.x += x
    cell.y += y
    cell.z += z
    cell.count++
    byVertex[i] = cell
  }

  const positions = position.clone()
  for (let i = 0; i < byVertex.length; i++) {
    const { x, y, z, count } = byVertex[i]
    positions.setXYZ(i, x / count, y / count, z / count)
  }
  const faces = []
  const indices = source.index.array
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i], b = indices[i + 1], c = indices[i + 2]
    if (byVertex[a] !== byVertex[b] && byVertex[a] !== byVertex[c] && byVertex[b] !== byVertex[c]) {
      faces.push(a, b, c)
    }
  }
  if (!faces.length || faces.length >= indices.length) return source
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', positions)
  geometry.setAttribute('uv', uv)
  geometry.setIndex(faces)
  distantScans.set(source, geometry)
  return geometry
}
