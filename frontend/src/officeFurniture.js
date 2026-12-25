import { PlaneGeometry, SphereGeometry, TorusGeometry } from 'three'

const half = Math.PI / 2

export function furnish({ add, at, box, drum }) {
  const shadows = []
  function globe(x, z) {
    drum('black', x, .044, z, .33, .088, .355)
    drum('brass', x, .11, z, .23, .06, .3)
    drum('brass', x, .93, z, .036, 1.69)
    drum('black', x, 1.72, z, .12, .16)
    drum('brass', x, 1.82, z, .205, .11, .13, 28)
    add('opal', new SphereGeometry(.35, 28, 16), x, 2.17, z)
    shadows.push([x, z, .65, .65])
  }

  function sofa(x, z, yaw) {
    at(x, 0, z, yaw, () => {
      box('black', 0, .15, 0, 3.65, .21, .99)
      box('nickel', 0, .26, 0, 3.99, .07, 1.18)
      box('oxblood', 0, .375, 0, 4, .19, 1.18, .055)
      box('oxblood', 0, .77, -.51, 4, .87, .25, .075, -.075)
      for (const i of [-1, 0, 1]) {
        box('leather', i * 1.14, .565, .12, 1.125, .245, .95, .081)
        box('leather', i * 1.14, .954, -.291, 1.125, .692, .259, .082, -.15)
        for (const j of [-1, 1]) {
          add('oxblood', new SphereGeometry(.024, 6, 4), i * 1.14 + j * .265, .984, -.169)
        }
      }
      for (const i of [-1, 1]) {
        box('leather', i * 1.86, .683, -.012, .282, .669, 1.18, .072)
        box('nickel', i * 2.007, .51, 0, .032, .565, 1.1)
        box('walnut', i * 2.028, .51, 0, .018, .518, 1.045)
      }
    })
    shadows.push([x, z, 1.27, 3.25])
  }

  function gazette(x, y, z, yaw) {
    at(x, y, z, yaw, () => {
      box('paper', 0, .016, 0, .372, .032, .49)
      add('newsprint', new PlaneGeometry(.371, .489).rotateX(-half), 0, .033, 0)
    })
  }

  function mug(x, y, z) {
    drum('paper', x, y + .083, z, .074, .166, .068)
    drum('lacquer', x, y + .167, z, .063, .002)
    add('paper', new TorusGeometry(.05, .012, 6, 12), x + .073, y + .088, z)
  }

  function table(x, z) {
    box('walnut', x, .435, z, .9, .12, 2.51, .036)
    box('brass', x, .361, z, .86, .03, 2.47)
    for (const s of [-1, 1]) box('black', x, .17, z + s * .855, .73, .34, .097)
    gazette(x, .497, z + .36, -.16)
    gazette(x + .11, .532, z + .44, .18)
    mug(x - .21, .497, z - .29)
    shadows.push([x, z, 1.01, 1.93])
  }

  function workstation(x, z, yaw) {
    at(x, 0, z, yaw, () => {
      // Laminate pedestal desk with a return, three drawers and inset pulls.
      box('walnut', 0, .799, 0, 3.3, .109, 1.37, .022)
      box('black', 0, .732, 0, 3.23, .034, 1.29)
      box('walnut', 0, .465, -.56, 3.12, .52, .084)
      for (const i of [-1, 1]) {
        box('black', i * 1.193, .077, 0, .66, .154, 1)
        box('walnut', i * 1.193, .433, 0, .74, .594, 1.158)
        for (let j = 0; j < 3; j++) {
          box('lacquer', i * 1.193, .247 + j * .186, .59, .678, .175, .036)
          box('nickel', i * 1.193, .287 + j * .186, .621, .24, .023, .036)
        }
      }
      // A vented CRT, chunky keyboard, telephone and the morning papers.
      box('putty', -.234, .956, -.189, .959, .203, .789, .037)
      box('black', -.097, .986, .21, .38, .024, .011)
      box('tally', .177, .983, .213, .038, .024, .011)
      box('liner', -.23, 1.088, -.14, .55, .081, .47)
      box('putty', -.23, 1.49, -.17, .92, .738, .727, .068)
      box('liner', -.23, 1.512, .201, .786, .606, .073, .035)
      box('crt', -.23, 1.511, .239, .716, .54, .019, .008)
      for (let j = 0; j < 9; j++) box('liner', -.23, 1.47 + .03 * j, -.535, .56, .012, .013)
      box('putty', -.234, .893, .446, .963, .081, .33, .022, .085)
      for (let j = 0; j < 4; j++) box('liner', -.237, .952 - j * .006, .346 + .064 * j, .84, .012, .045)
      box('black', .872, .941, -.11, .5, .165, .42, .036, .2)
      box('black', .872, 1.071, -.194, .566, .078, .162, .038)
      for (const i of [-1, 1]) box('black', .872 + i * .216, 1.018, -.194, .155, .108, .173, .03)
      for (let j = 0; j < 3; j++) box('putty', .87, 1.03 - j * .013, -.066 + j * .059, .208, .015, .03)
      gazette(-1.13, .856, .073, -.12)
      mug(.71, .856, .39)
      // Swivel chair facing the terminal.
      at(-.23, 0, 1.38, Math.PI - .17, () => {
        drum('nickel', 0, .264, 0, .054, .474)
        for (let i = 0; i < 5; i++) at(0, 0, 0, i * Math.PI * .4, () => {
          box('nickel', 0, .119, .192, .065, .057, .396)
          drum('black', 0, .058, .373, .061, .107, .061, 8)
        })
        box('fabric', 0, .533, 0, .69, .139, .66, .065)
        box('nickel', 0, .738, -.34, .098, .585, .056)
        box('fabric', 0, .956, -.317, .678, .434, .162, .071, -.083)
      })
    })
    shadows.push([x, z, 2.47, 1.49], [x, z + Math.sign(Math.cos(yaw)) * 1.38, .73, .76])
  }

  for (const s of [-1, 1]) {
    sofa(s * 5.5, 6.2, -s * half)
    table(s * 3.79, 6.2)
    globe(s * 5.5, 3.72)
    globe(s * 5.5, 8.68)
    workstation(s * 4.95, -3.32, 0)
    workstation(s * 4.95, -10.25, Math.PI)
    workstation(s * 4.95, -14.58, 0)
  }

  // Reception. Recessed toe-kick, fluted veneer, brass cap and stone counter.
  at(0, 0, -20.72, 0, () => {
    box('black', 0, .098, 0, 7.35, .195, 1.18)
    box('walnut', 0, .673, 0, 7.68, 1.04, 1.38, .105)
    for (let i = -36; i <= 36; i++) box('lacquer', i * .101, .661, .695, .03, .94, .042)
    box('brass', 0, .186, 0, 7.68, .054, 1.412)
    box('amber', 0, 1.15, .727, 7.49, .056, .05)
    box('plaster', 0, 1.25, 0, 7.97, .152, 1.59, .068)
    box('brass', 0, 1.285, .796, 7.83, .022, .008)
    for (const i of [-1, 1]) {
      drum('brass', i * 2.65, 1.365, 0, .18, .075, .207)
      add('opal', new SphereGeometry(.226, 20, 12), i * 2.65, 1.58, 0)
    }
    gazette(-1.74, 1.328, .21, -.08)
    drum('black', 0, 1.346, .439, .126, .04)
    drum('brass', 0, 1.414, .439, .051, .099, .115)
    drum('black', 0, 1.478, .439, .027, .032)
  })
  shadows.push([0, -20.72, 5.6, 1.73])
  return shadows
}
