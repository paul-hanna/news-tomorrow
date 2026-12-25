import * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { walnutMap, newsprintMap, terminalMap } from './officeMaterials.js'
import { skylineTexture } from './officeSkyline.js'

export function officeKit(clocks) {
  const painted = (color, roughness = .7, metalness = 0, map = null) =>
    new T.MeshStandardMaterial({ color, roughness, metalness, map })
  const flat = (color, map = null) => new T.MeshBasicMaterial({ color, map, toneMapped: false })
  const materials = {
    walnut: painted('#ffffff', .51, 0, walnutMap()),
    lacquer: painted('#432519', .28),
    clocks: new T.MeshBasicMaterial({ map: clocks.texture, alphaTest: .45, toneMapped: false }),
    black: painted('#181b1b', .47, .17),
    liner: painted('#26231e', .85),
    brass: painted('#d7aa69', .32, .68),
    nickel: painted('#bbbab1', .31, .74),
    bronze: painted('#8e6949', .42, .48),
    plaster: painted('#d1c6ac', .9),
    leather: painted('#974125', .54),
    oxblood: painted('#57261c', .52),
    fabric: painted('#2b4144', .9),
    putty: painted('#cbc2a5', .67),
    paper: painted('#f3e7ce', .92),
    newsprint: painted('#ffffff', .93, 0, newsprintMap()),
    crt: flat('#ffffff', terminalMap()),
    city: flat('#ffffff', skylineTexture()),
    opal: new T.MeshStandardMaterial({
      color: '#fff6da', emissive: '#ffd497', emissiveIntensity: 1.65,
      roughness: .4, toneMapped: false
    }),
    amber: flat('#ffbe69'),
    light: flat('#fff2ce'),
    tally: flat('#ff5b33')
  }
  const batches = new Map()
  // Furnishings are modelled in local coordinates. Bake their transforms
  // into one static buffer per finish, including tiny trim and hardware.
  let matrix = new T.Matrix4()
  function at(x, y, z, angle, make) {
    const previous = matrix
    matrix = matrix.clone().multiply(new T.Matrix4().makeRotationY(angle).setPosition(x, y, z))
    make()
    matrix = previous
  }
  function add(name, geometry, x, y, z) {
    if (!batches.has(name)) batches.set(name, [])
    geometry.translate(x, y, z).applyMatrix4(matrix)
    batches.get(name).push(geometry.index ? geometry.toNonIndexed() : geometry)
  }
  function box(name, x, y, z, w, h, d, radius = 0, pitch = 0) {
    const g = radius ? new RoundedBoxGeometry(w, h, d, 1, radius) : new T.BoxGeometry(w, h, d)
    if (pitch) g.rotateX(pitch)
    add(name, g, x, y, z)
  }
  function drum(name, x, y, z, r, h, base = r, segments = 16) {
    add(name, new T.CylinderGeometry(r, base, h, segments), x, y, z)
  }
  function finish() {
    const group = new T.Group()
    for (const [name, parts] of batches) {
      const mesh = new T.Mesh(mergeGeometries(parts), materials[name])
      mesh.name = name
      mesh.receiveShadow = mesh.material.isMeshStandardMaterial
      mesh.castShadow = mesh.receiveShadow && !['plaster', 'paper', 'newsprint'].includes(name)
      group.add(mesh)
    }
    batches.clear()
    return group
  }
  return { add, at, box, drum, finish }
}
