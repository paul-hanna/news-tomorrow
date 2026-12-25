import * as T from 'three'
import { clockFaces } from './officeClocks.js'
import { officeKit } from './officeKit.js'
import { carpetMap, ceilingMap } from './officeMaterials.js'
import { officePlants } from './officePlants.js'
import { furnish } from './officeFurniture.js'

const half = Math.PI / 2
const rows = [-20.75, -14.25, -7.75, -1.25, 5.25, 11.75]
export const screenBays = [-1, 1].flatMap(side => rows.flatMap(z => [1.87, 4.77].map(y => ({
  position: [side * 12.61, y, z], rotation: [0, -side * half, 0]
}))))

// Species, x, z, orientation and relative height. Keep a sightline from
// the lift through the centre of the newsroom to the main broadcast.
export const staff = [
  [0, -1.36, 9.04, .92, 1], [1, 1.97, 6.3, -.83, 1.03],
  [2, -9.52, 5.43, -1.23, .97], [1, 9.42, 3.1, 1.93, .91],
  [0, -3.32, 1.14, -1.28, 1.08], [2, 4.37, .34, 1.65, 1],
  [1, -9.12, -3.8, -.91, 1.04], [0, 10.45, -3.45, 2.1, .96],
  [2, 1.71, -3.6, .23, 1.06], [1, -2.22, -6.03, 2.72, .94],
  [0, 6.68, -6.6, 1.1, 1], [2, -10.35, -8.12, -1.64, 1.03],
  [1, 10.31, -11.82, 1.15, .98], [0, -6.15, -12.22, -.28, .94],
  [2, 2.81, -11.87, -2.19, 1.05], [1, -2.97, -15.86, -2.92, 1],
  [0, -9.93, -15.09, -1.1, 1.04], [2, 8.84, -16.56, 1.95, .98],
  [1, -4.3, -17.68, 1.34, .98], [0, 4.47, -18.51, -.89, 1.03],
  [2, -8.13, -21.25, -2.52, 1.04], [1, 9.56, -21.18, .12, .94],
  [0, -3.68, -21.89, .2, 1.1], [2, 3.68, -21.9, -.27, .99]
]

const plants = [-1, 1].flatMap(s => [
  [s * 6.32, 9.54, 1.12], [s * 6.88, 2.04, .88], [s * 7.04, -8.25, .95],
  [s * 5.22, -20.48, 1.23], [s * 11.68, -22.39, .87], [s * 6.52, 13.61, 1.08]
])

function architecture({ box, at, add }, shadows) {
  for (const s of [-1, 1]) {
    // Each pair of television sets is inset into its own veneered bay.
    for (const z of rows) at(s * 13, 0, z, -s * half, () => {
      box('walnut', 0, 3.425, -.08, 6.5, 6.85, .18)
      box('liner', 0, 3.32, .093, 4.93, 5.92, .16)
      for (const edge of [-1, 1]) {
        box('brass', 2.485 * edge, 3.32, .16, .034, 5.95, .055)
        box('black', 3.21 * edge, 3.34, .02, .08, 6.68, .068)
        box('brass', 3.14 * edge, 3.34, .047, .019, 6.68, .052)
        box('bronze', 2.855 * edge, 3.36, .092, .195, 2.02, .138)
        box('light', 2.855 * edge, 3.36, .175, .114, 1.847, .071)
      }
      for (const y of [.34, 3.32, 6.3]) box('brass', 0, y, .17, 5, .032, .048)
      box('black', 0, .13, .07, 6.5, .26, .17)
      box('brass', 0, .274, .14, 6.5, .033, .063)
    })
    box('walnut', s * 12.71, 6.59, -4.5, .6, .52, 39)
    box('amber', s * 12.38, 6.53, -4.5, .041, .052, 39)
    // Ribbed piers and suspended trim parallel to the two screen walls.
    box('liner', s * 7.94, 6.57, -4.5, 1.13, .56, 39)
    box('brass', s * 7.94, 6.31, -4.5, 1.15, .042, 39)
    box('light', s * 7.365, 6.54, -4.5, .045, .087, 39)
    for (const z of [8.5, -4.5, -17.5]) {
      const x = s * 7.94
      shadows.push([x, z, 1.22, 1.22])
      box('black', x, 3.18, z, .793, 6.36, .793)
      box('walnut', x, 3.19, z, .837, 5.91, .837)
      for (const y of [.22, 6.15]) box('brass', x, y, z, .859, .049, .859)
      for (let k = 0; k < 4; k++) at(x, 0, z, k * half, () => {
        for (let i = -3; i <= 3; i++) box('lacquer', i * .099, 3.19, .428, .032, 5.88, .026)
      })
    }
    // The skyline is a single painted view beyond two sets of mullions.
    at(s * 9.08, 0, -24, 0, () => {
      const sky = new T.PlaneGeometry(7.94, 6.7)
      const uv = sky.attributes.uv
      for (let v = 0; v < uv.count; v++) uv.setX(v, uv.getX(v) * .5 + (s > 0 ? .5 : 0))
      add('city', sky, 0, 3.33, -.06)
      for (const i of [-3, -1, 1, 3]) box('black', i * 1.291, 3.37, .035, .113, 6.74, .22)
      for (const y of [.68, 4.8, 6.34]) box('black', 0, y, .053, 7.86, .115, .24)
      box('walnut', 0, .32, .06, 7.93, .64, .28)
      box('brass', 0, .682, .197, 7.87, .051, .25)
      for (let i = 0; i < 12; i++) box('plaster', 0, 6.28 - i * .105, .223, 7.86, .025, .15, 0, .32)
    })
  }
  box('walnut', 0, 3.425, -24, 10.52, 6.85, .36)
  box('liner', 0, 3.865, -23.762, 8.9, 5.615, .155)
  for (const x of [-4.5, 4.5]) box('brass', x, 3.85, -23.67, .05, 5.67, .077)
  for (const y of [1.014, 6.7]) box('brass', 0, y, -23.67, 9.05, .041, .077)
  box('plaster', 0, 6.59, -23.71, 26, .52, .77)
  box('light', 0, 6.32, -23.4, 26, .055, .086)

  // Three recessed pairs of brushed-metal lift doors behind the viewer.
  for (const x of [-10.4, -5.2, 0, 5.2, 10.4]) {
    at(x, 0, 15, Math.PI, () => {
      box('walnut', 0, 3.425, -.11, 5.21, 6.85, .25)
      box('black', 0, .11, .02, 5.2, .22, .21)
      if (Math.abs(x) > 8) {
        for (let i = -12; i <= 12; i++) box('lacquer', i * .184, 3.39, .067, .076, 6.29, .15)
        return
      }
      const face = new T.PlaneGeometry(1.32, 1.65)
      const uv = face.attributes.uv
      const zone = 1 - Math.round(x / 5.2)
      for (let i = 0; i < uv.count; i++) uv.setX(i, (zone + uv.getX(i)) / 3)
      add('clocks', face, 0, 5.13, .078)
      box('brass', 0, 1.887, .055, 3.22, 3.774, .223)
      box('black', 0, 1.796, .141, 2.979, 3.592, .139)
      for (const j of [-1, 1]) {
        box('bronze', .73 * j, 1.765, .231, 1.442, 3.53, .069)
        box('brass', 1.411 * j, 1.765, .27, .016, 3.525, .009)
      }
      box('black', 0, 3.994, .09, .774, .258, .147)
      for (let i = -2; i < 3; i++) box(i === 0 ? 'amber' : 'bronze', i * .129, 3.997, .174, .046, .096, .018)
      box('brass', 1.91, 1.231, .043, .188, .416, .079)
      box('light', 1.91, 1.292, .088, .079, .079, .017)
      box('black', 1.91, 1.151, .088, .079, .079, .017)
    })
  }
  box('liner', 0, 6.51, 14.71, 26, .68, .71)
  box('amber', 0, 6.22, 14.33, 26, .078, .079)
}

export function createOffice() {
  const clocks = clockFaces()
  const kit = officeKit(clocks)
  const shadows = furnish(kit)
  architecture(kit, shadows)
  const group = kit.finish()
  group.add(officePlants(plants))

  const floor = new T.Mesh(new T.PlaneGeometry(26.1, 39.2), new T.MeshStandardMaterial({
    map: carpetMap(staff, plants, shadows), roughness: 1, envMapIntensity: .25
  }))
  floor.rotation.x = -half
  floor.position.set(0, 0, -4.5)
  floor.receiveShadow = true
  const ceiling = new T.Mesh(new T.PlaneGeometry(26.1, 39.2), new T.MeshBasicMaterial({
    map: ceilingMap(), toneMapped: false
  }))
  ceiling.rotation.x = half
  ceiling.position.set(0, 6.84, -4.5)
  group.add(floor, ceiling)
  return { group, clocks }
}

export function disposeOffice(group) {
  const materials = new Set()
  group.traverse(object => {
    if (!object.isMesh) return
    object.geometry.dispose()
    materials.add(object.material)
  })
  for (const material of materials) {
    material.map?.dispose()
    material.dispose()
  }
}
