// frontend/src/App.jsx
import { useState, useEffect, useRef, useMemo, Suspense } from 'react'
import { Canvas, invalidate, useFrame, useThree } from '@react-three/fiber'
import { 
  Box, 
  Plane, 
  Text, 
  Environment,
  useGLTF
} from '@react-three/drei'
import { distantGeometry } from './distantGeometry'
import { createFrameBudget, pixelRatio } from './renderBudget'
import * as THREE from 'three'
import { createOffice, disposeOffice, screenBays, staff } from './office'
import './App.css'

const coarsePointer = window.matchMedia('(any-pointer: coarse)')
function deviceRatio() {
  return Math.min(window.devicePixelRatio || 1, coarsePointer.matches ? 1.25 : 1.5)
}

// Desktop pointer lock when available; drag/swipe look is always available.
function Player({ movement }) {
  const camera = useThree(state => state.camera)
  const gl = useThree(state => state.gl)
  const keys = useRef(new Set())
  const wasWalking = useRef(false)
  const lookingUntil = useRef(0)
  const budget = useMemo(createFrameBudget, [])
  const angles = useRef({ yaw: camera.rotation.y, pitch: camera.rotation.x })

  useEffect(() => {
    const canvas = gl.domElement
    const keyMap = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'])
    let drag = null
    const look = (dx, dy, sensitivity) => {
      const state = angles.current
      state.yaw -= dx * sensitivity
      state.pitch = THREE.MathUtils.clamp(state.pitch - dy * sensitivity, -Math.PI / 2 + .03, Math.PI / 2 - .03)
      camera.rotation.set(state.pitch, state.yaw, 0, 'YXZ')
      lookingUntil.current = performance.now() + 200
      invalidate()
    }
    const down = e => {
      if (keyMap.has(e.key.toLowerCase())) {
        e.preventDefault()
        keys.current.add(e.key.toLowerCase())
        invalidate()
      }
    }
    const up = e => keys.current.delete(e.key.toLowerCase())
    const reset = () => { keys.current.clear(); drag = null; movement.current = { x: 0, y: 0 } }
    const onPointerDown = e => {
      if (document.pointerLockElement === canvas || drag || (e.pointerType === 'mouse' && e.button !== 0)) return
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, distance: 0, type: e.pointerType }
      try { canvas.setPointerCapture(e.pointerId) } catch { /* capture not supported */ }
    }
    const onPointerMove = e => {
      if (!drag || drag.id !== e.pointerId || document.pointerLockElement === canvas) return
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y
      drag.x = e.clientX; drag.y = e.clientY
      drag.distance += Math.hypot(dx, dy)
      look(dx, dy, drag.type === 'touch' ? .004 : .003)
    }
    const endPointer = e => {
      if (!drag || drag.id !== e.pointerId) return
      const click = e.type === 'pointerup' && drag.type === 'mouse' && drag.distance < 5
      drag = null
      if (click && canvas.requestPointerLock && document.pointerLockElement !== canvas) {
        try {
          const result = canvas.requestPointerLock()
          result?.catch?.(() => {}) // embedded browsers may deny it; drag still works
        } catch { /* drag remains available */ }
      }
    }
    const lockedLook = e => {
      if (document.pointerLockElement === canvas) look(e.movementX, e.movementY, .002)
    }
    // The fish sway very slowly. While the viewer is standing still, only
    // wake the canvas for that motion. Input always requests a frame at once.
    const idle = setInterval(() => {
      if (!document.hidden) invalidate()
    }, 1000 / 15)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', reset)
    document.addEventListener('mousemove', lockedLook)
    canvas.addEventListener('pointerdown', onPointerDown)
    canvas.addEventListener('pointermove', onPointerMove)
    canvas.addEventListener('pointerup', endPointer)
    canvas.addEventListener('pointercancel', endPointer)
    canvas.addEventListener('lostpointercapture', endPointer)
    return () => {
      clearInterval(idle)
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', reset)
      document.removeEventListener('mousemove', lockedLook)
      canvas.removeEventListener('pointerdown', onPointerDown)
      canvas.removeEventListener('pointermove', onPointerMove)
      canvas.removeEventListener('pointerup', endPointer)
      canvas.removeEventListener('pointercancel', endPointer)
      canvas.removeEventListener('lostpointercapture', endPointer)
      if (document.pointerLockElement === canvas) document.exitPointerLock?.()
    }
  }, [camera, gl, movement])

  useFrame(({ size, viewport, setDpr }, delta) => {
    const k = keys.current
    const x = Number(k.has('d') || k.has('arrowright')) - Number(k.has('a') || k.has('arrowleft')) + movement.current.x
    const z = Number(k.has('s') || k.has('arrowdown')) - Number(k.has('w') || k.has('arrowup')) + movement.current.y
    const walking = x !== 0 || z !== 0
    const moving = walking || performance.now() < lookingUntil.current
    if (moving) invalidate()
    const level = budget(moving, delta)
    const dpr = pixelRatio(size.width, size.height, deviceRatio(), level)
    if (viewport.dpr !== dpr) setDpr(dpr)

    // An idle interval can be much longer than the first key press.
    const step = Math.min(delta, wasWalking.current ? .05 : 1 / 60)
    wasWalking.current = walking
    const speed = 6 * step / Math.max(1, Math.hypot(x, z))
    const yaw = angles.current.yaw
    camera.position.x = THREE.MathUtils.clamp(camera.position.x + (x * Math.cos(yaw) + z * Math.sin(yaw)) * speed, -12.03, 12.03)
    camera.position.z = THREE.MathUtils.clamp(camera.position.z + (-x * Math.sin(yaw) + z * Math.cos(yaw)) * speed, -23.05, 14.13)
    camera.position.y = 1.7
  })
  return null
}

// Touch-only movement pad; use the rest of the canvas to look around.
function TouchMovement({ movement }) {
  const pointer = useRef(null)
  const [knob, setKnob] = useState({ x: 0, y: 0 })
  const move = e => {
    if (pointer.current !== e.pointerId) return
    const rect = e.currentTarget.getBoundingClientRect()
    const radius = rect.width * .32
    let x = (e.clientX - rect.left - rect.width / 2) / radius
    let y = (e.clientY - rect.top - rect.height / 2) / radius
    const length = Math.max(1, Math.hypot(x, y))
    x /= length; y /= length
    movement.current = { x, y }
    invalidate()
    setKnob({ x, y })
  }
  const stop = e => {
    if (pointer.current !== e.pointerId) return
    pointer.current = null
    movement.current = { x: 0, y: 0 }
    setKnob({ x: 0, y: 0 })
  }
  return <div className="touch-movement" role="group" aria-label="Drag to move through the lobby"
    onPointerDown={e => {
      if (pointer.current !== null) return
      pointer.current = e.pointerId
      e.currentTarget.setPointerCapture(e.pointerId)
      move(e)
    }}
    onPointerMove={move} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}>
    <div className="touch-movement-knob" style={{ transform: `translate(${knob.x * 32}px, ${knob.y * 32}px)` }} />
  </div>
}

// Three CC0 fish scans, each fitted with its own silk necktie.
const FISH_URLS = ['ayu', 'mullet', 'goby'].map(species => import.meta.env.BASE_URL + 'models/' + species + '-tie.glb')
FISH_URLS.forEach(url => useGLTF.preload(url))
const TIE_COLORS = ['#641c32', '#283951', '#36383b', '#4a413b', '#2d514e']

function StandingFish(props) {
  return <Suspense fallback={null}><LoadedStandingFish {...props} /></Suspense>
}

function LoadedStandingFish({ position, rotation = [0, 0, 0], scale = 1, species = 0 }) {
  const meshRef = useRef()
  const phase = useRef(Math.random() * Math.PI * 2)
  const { scene } = useGLTF(FISH_URLS[species])
  const colorIndex = Math.abs(Math.round(position[0] * 13 + position[2] * 7)) % TIE_COLORS.length
  const gl = useThree(state => state.gl)
  const { model, body, near, far, tieMaterial } = useMemo(() => {
    const copy = scene.clone(true)
    let tieMaterial, body
    copy.traverse((object) => {
      if (!object.isMesh) return
      object.castShadow = true
      object.receiveShadow = true
      if (object.material?.name === 'Original scan') body = object
      if (object.material?.name === 'Corporate silk necktie') {
        if (!tieMaterial) {
          tieMaterial = object.material.clone()
          tieMaterial.color.set(TIE_COLORS[colorIndex])
        }
        object.material = tieMaterial
      }
    })
    const near = body?.geometry
    return { model: copy, body, near, far: near && distantGeometry(near), tieMaterial }
  }, [scene, colorIndex])

  useEffect(() => {
    // Fish arrive asynchronously and are the only moving shadow casters.
    // Their slight sway needs no continuous shadow updates.
    gl.shadowMap.needsUpdate = true
    invalidate()
    return () => tieMaterial?.dispose()
  }, [gl, tieMaterial])

  useFrame(({ camera, clock }) => {
    if (!meshRef.current) return
    if (body) {
      // Hysteresis keeps the mesh from flickering at the transition.
      const distance = camera.position.distanceToSquared(meshRef.current.position)
      if (distance > 12 * 12) body.geometry = far
      else if (distance < 11 * 11) body.geometry = near
    }
    const time = clock.elapsedTime + phase.current
    meshRef.current.rotation.z = Math.sin(time * 0.5) * 0.02
    meshRef.current.position.y = position[1] + Math.sin(time * 0.3) * 0.02
  })

  return (
    <group ref={meshRef} position={position} rotation={rotation} scale={scale}>
      <primitive object={model} />
    </group>
  )
}

// Let the TV frame and lobby render even while its font is downloading.
function DeferredText(props) {
  return <Suspense fallback={null}><Text {...props} /></Suspense>
}

// Limit stock-photo requests so they cannot crowd out geometry and lighting.
const textureJobs = []
let activeTextureJobs = 0
const MAX_TEXTURE_JOBS = 4
function pumpTextures() {
  while (activeTextureJobs < MAX_TEXTURE_JOBS && textureJobs.length) {
    const job = textureJobs.shift()
    if (job.cancelled) continue
    activeTextureJobs++
    const loader = new THREE.TextureLoader()
    loader.crossOrigin = 'anonymous'
    const finished = texture => {
      activeTextureJobs--
      if (job.cancelled) texture?.dispose()
      else job.done(texture)
      pumpTextures()
    }
    loader.load(job.url, finished, undefined, () => {
      if (job.cancelled) finished(null)
      else loader.load('https://via.placeholder.com/800x600/333333/666666?text=Image+Unavailable', finished, undefined, () => finished(null))
    })
  }
}
function queueTexture(url, done) {
  const job = { url, done, cancelled: false }
  textureJobs.push(job)
  pumpTextures()
  return () => { job.cancelled = true }
}

// TV Screen Component 
function TVScreen({ position, rotation, prediction, scale = 1 }) {
  const [imageTexture, setImageTexture] = useState(null)

  // The headlines are independent of the stock images.
  useEffect(() => {
    setImageTexture(null)
    if (!prediction?.stockImageUrl) return
    let loaded = null
    const cancel = queueTexture(prediction.stockImageUrl, texture => {
      if (!texture) return
      texture.flipY = true
      texture.needsUpdate = true
      loaded = texture
      setImageTexture(texture)
    })
    return () => {
      cancel()
      loaded?.dispose()
    }
  }, [prediction?.stockImageUrl])

  // Remove "Stock Photo #" prefix from description if present
  const cleanDescription = prediction?.stockPhotoDescription 
    ? prediction.stockPhotoDescription.replace(/^Stock Photo #\d+:\s*/i, '')
    : null;

  return (
      <group position={position} rotation={rotation}>
          {/* TV Frame - more realistic with beveled edges */}
          <Box args={[4 * scale, 2.5 * scale, 0.2]}>
              <meshStandardMaterial 
                  color="#0a0a0a" 
                  metalness={0.9} 
                  roughness={0.15}
                  envMapIntensity={1.2}
              />
          </Box>
          
          {/* Screen bezel inner edge - pushed back */}
          <Box args={[3.75 * scale, 2.25 * scale, 0.05]} position={[0, 0, 0.08]}>
              <meshStandardMaterial color="#1a1a1a" metalness={0.7} roughness={0.3} />
          </Box>
          
          {/* Stock Photo if available - spans full height below banner, on screen surface */}
          {imageTexture && (
              <Plane 
                  args={[3.6 * scale, 1.9 * scale]} 
                  position={[0, -0.25 * scale, 0.12]}
                  rotation={[0, 0, 0]}
              >
                  <meshBasicMaterial 
                      map={imageTexture} 
                      side={THREE.FrontSide}
                  />
              </Plane>
          )}
          
          {/* Breaking News Banner - with subtle gradient effect, above image */}
          <Plane args={[3.6 * scale, 0.3 * scale]} position={[0, 0.85 * scale, 0.12]}>
              <meshBasicMaterial color="#c52218" toneMapped={false} />
          </Plane>
          
          <DeferredText
              position={[0, 0.85 * scale, 0.13]}
              fontSize={0.15 * scale}
              color="#ffffff"
              fontWeight="bold"
              letterSpacing={0.02}
              outlineWidth={0.01}
              outlineColor="#000000"
          >
              BREAKING NEWS
          </DeferredText>
          
          {/* Lower third background for headline - positioned at bottom, behind text but visible */}
          <Plane args={[3.6 * scale, 0.5 * scale]} position={[0, -0.95 * scale, 0.125]}>
              <meshBasicMaterial color="#000000" opacity={0.8} transparent depthWrite={false} />
          </Plane>
          
          {/* Headline at bottom of screen */}
          <DeferredText
              position={[0, -0.95 * scale, 0.135]}
              fontSize={0.09 * scale}
              maxWidth={3.4 * scale}
              lineHeight={1.2}
              color="white"
              anchorX="center"
              anchorY="middle"
              letterSpacing={0.01}
          >
              {prediction?.headline || "AWAITING TRANSMISSION..."}
          </DeferredText>
          
          {/* Lower third background for description - at very bottom, behind text but visible */}
          {prediction?.stockPhotoDescription && (
              <Plane args={[3.6 * scale, 0.3 * scale]} position={[0, -1.15 * scale, 0.125]}>
                  <meshBasicMaterial color="#000000" opacity={0.8} transparent depthWrite={false} />
              </Plane>
          )}
          
          {/* Stock Photo Description - at very bottom */}
          {cleanDescription && (
              <DeferredText
                  position={[0, -1.15 * scale, 0.135]}
                  fontSize={0.06 * scale}
                  color="#ffff00"
                  anchorX="center"
                  anchorY="middle"
                  fontStyle="italic"
                  maxWidth={3.5 * scale}
              >
                  {cleanDescription}
              </DeferredText>
          )}
      </group>
  )
}

function OfficeInterior() {
  const { group, clocks } = useMemo(createOffice, [])
  useEffect(() => {
    let timer
    const tick = () => {
      const now = new Date()
      clocks.paint(now)
      invalidate()
      timer = setTimeout(tick, 60000 - now.getTime() % 60000)
    }
    timer = setTimeout(tick, 60000 - Date.now() % 60000)
    return () => {
      clearTimeout(timer)
      disposeOffice(group)
    }
  }, [group, clocks])
  return <primitive object={group} />
}

function Lobby({ predictions, movement }) {
  const gl = useThree(state => state.gl)
  useEffect(() => {
    const refreshShadows = () => {
      gl.shadowMap.autoUpdate = false
      gl.shadowMap.needsUpdate = true
      invalidate()
    }
    refreshShadows()
    gl.domElement.addEventListener('webglcontextrestored', refreshShadows)
    return () => gl.domElement.removeEventListener('webglcontextrestored', refreshShadows)
  }, [gl])

  return (
    <>
      <hemisphereLight intensity={.71} color="#fff3dd" groundColor="#b8c5c1" />
      <directionalLight
        position={[-5, 21, 4]} intensity={1.18} color="#ffe9c9" castShadow
        shadow-mapSize-width={2048} shadow-mapSize-height={2048}
        shadow-camera-left={-19} shadow-camera-right={19}
        shadow-camera-bottom={-24} shadow-camera-top={24}
        shadow-camera-far={54} shadow-normalBias={.016}
      />
      <pointLight position={[0, 4.4, -18.6]} color="#ffcf90" intensity={14} distance={10} />
      <pointLight position={[0, 4.1, 6.3]} color="#ffdbad" intensity={11} distance={10} />
      <OfficeInterior />
      {predictions.map((pred, i) => (
        <TVScreen key={pred._id} {...screenBays[i]} scale={1.11} prediction={pred} />
      ))}
      {predictions[0] && (
        <TVScreen position={[0, 3.73, -23.54]} rotation={[0, 0, 0]}
          prediction={predictions[0]} scale={2.03} />
      )}
      {staff.map(([species, x, z, yaw, scale], i) => (
        <StandingFish key={i} species={species} position={[x, 0, z]}
          rotation={[0, yaw, 0]} scale={scale} />
      ))}
      <Player movement={movement} />
    </>
  )
}

function App() {
  const [predictions, setPredictions] = useState([])
  const movement = useRef({ x: 0, y: 0 })
  const initialDpr = pixelRatio(window.innerWidth, window.innerHeight, deviceRatio())
  const entrance = useRef([0, 1.7, window.innerWidth < window.innerHeight ? 13.92 : 12.9])

  useEffect(() => {
    let active = true
    let lastUpdate
    const controller = new AbortController()
    const refresh = async () => {
      try {
        const response = await fetch(import.meta.env.BASE_URL + 'predictions.json', {
          cache: 'no-cache', signal: controller.signal
        })
        if (!response.ok) throw new Error('Transmission unavailable')
        const data = await response.json()
        if (!Array.isArray(data.predictions)) throw new Error('Invalid transmission')
        if (active && (!data.updatedAt || data.updatedAt !== lastUpdate)) {
          lastUpdate = data.updatedAt
          setPredictions(data.predictions.slice(0, 24))
        }
      } catch (error) {
        if (error.name !== 'AbortError') console.warn('Could not refresh transmission')
      }
    }
    refresh()
    const interval = setInterval(refresh, 60000)
    return () => {
      active = false
      controller.abort()
      clearInterval(interval)
    }
  }, [])

  // Audio element for background music
  const audioRef = useRef(null)

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) return
    audio.volume = 0.3
    audio.loop = true
    // Avoid downloading the 3.4 MB soundtrack before the first rendered room.
    const timer = setTimeout(() => {
      if (audio.paused) audio.play().catch(() => {})
    }, 1500)
    return () => clearTimeout(timer)
  }, [])

  return (
    <div className="app" onPointerDown={() => { if (audioRef.current?.paused) audioRef.current.play().catch(() => {}) }}>
      {/* Background Music */}
      <audio
        ref={audioRef}
        src={import.meta.env.BASE_URL + 'muzak.mp3'}
        preload="none"
        loop
      />
      
      <Canvas
        frameloop="demand"
        dpr={initialDpr}
        camera={{ 
          fov: 75, 
          position: entrance.current
        }}
        shadows={{ type: THREE.PCFSoftShadowMap, autoUpdate: false }}
        gl={{ 
          antialias: true,
          toneMapping: THREE.AgXToneMapping,
          toneMappingExposure: 1.0,
          outputColorSpace: THREE.SRGBColorSpace
        }}
        style={{ background: '#000000' }}
        onCreated={({ scene, gl }) => {
          gl.shadowMap.needsUpdate = true
          scene.background = new THREE.Color('#000000')
        }}
      >
        <Suspense fallback={null}><Environment preset="apartment" environmentIntensity={0.47} /></Suspense>
        <Lobby predictions={predictions} movement={movement} />
      </Canvas>
      <TouchMovement movement={movement} />
    </div>
  )
}

export default App
