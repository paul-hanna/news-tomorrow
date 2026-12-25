// frontend/src/App.jsx
import { useState, useEffect, useRef, useMemo, Suspense } from 'react'
import { Canvas, invalidate, useFrame, useThree } from '@react-three/fiber'
import { 
  Box, 
  Plane, 
  Text, 
  Sphere,
  Cylinder,
  Environment,
  ContactShadows,
  useGLTF
} from '@react-three/drei'
import { distantGeometry } from './distantGeometry'
import { createFrameBudget, pixelRatio } from './renderBudget'
import * as THREE from 'three'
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
    camera.position.x = THREE.MathUtils.clamp(camera.position.x + (x * Math.cos(yaw) + z * Math.sin(yaw)) * speed, -18.5, 18.5)
    camera.position.z = THREE.MathUtils.clamp(camera.position.z + (-x * Math.sin(yaw) + z * Math.cos(yaw)) * speed, -28.5, 13.5)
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
          <Box args={[4 * scale, 2.5 * scale, 0.2]} castShadow receiveShadow>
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
              <meshStandardMaterial 
                  color="#cc0000" 
                  emissive="#440000"
                  emissiveIntensity={0.3}
              />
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

// Updated Lobby with Fish and Windows
function Lobby({ predictions, movement }) {
  const gl = useThree(state => state.gl)
  useEffect(() => {
    // Rebuild when the TV frames arrive or the GPU context is restored.
    const refreshShadows = () => {
      gl.shadowMap.autoUpdate = false
      gl.shadowMap.needsUpdate = true
      invalidate()
    }
    refreshShadows()
    gl.domElement.addEventListener('webglcontextrestored', refreshShadows)
    return () => gl.domElement.removeEventListener('webglcontextrestored', refreshShadows)
  }, [gl, predictions.length])

  return (
    <>
      {/* External World - ADD THIS */}
      <Sphere args={[200, 32, 32]}>
        <meshBasicMaterial color="#87CEEB" side={THREE.BackSide} />
      </Sphere>
      
      {/* External ground */}
      <Plane args={[500, 500]} rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.1, -100]}>
        <meshStandardMaterial color="#4a7c59" />
      </Plane>
      
      {/* Distant buildings */}
      {[
        [-60, 15, -80], [70, 20, -90], [-80, 25, -100]
      ].map((pos, i) => (
        <Box key={`ext-building-${i}`} args={[15, pos[1] * 2, 15]} position={pos}>
          <meshStandardMaterial color="#5a6670" metalness={0.5} roughness={0.5} />
        </Box>
      ))}
      
      {/* Realistic Interior Lighting with shadows */}
      <ambientLight intensity={0.4} color="#f5f5f5" />
      
      {/* Main overhead lights */}
      <directionalLight 
          position={[0, 10, 5]} 
          intensity={1.2} 
          color="#ffffff"
          castShadow
          shadow-mapSize-width={2048}
          shadow-mapSize-height={2048}
          shadow-camera-far={50}
          shadow-camera-left={-20}
          shadow-camera-right={20}
          shadow-camera-top={20}
          shadow-camera-bottom={-20}
      />
      
      {/* The fill lights contribute to the room without cube shadow maps. */}
      <pointLight position={[-10, 6, 10]} intensity={0.6} color="#fff8e1" />
      <pointLight position={[10, 6, 10]} intensity={0.6} color="#fff8e1" />
      <pointLight position={[0, 6, -20]} intensity={0.8} color="#ffffff" />

      {/* Floor - realistic polished surface */}
      <Plane 
        args={[40, 45]} 
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, -7.5]}
        receiveShadow
      >
        <meshStandardMaterial 
          color="#f0f0f0" 
          metalness={0.1}
          roughness={0.05}
          envMapIntensity={0.5}
        />
      </Plane>
      
      {/* Ceiling - with subtle texture */}
      <Plane 
        args={[40, 45]} 
        rotation={[Math.PI / 2, 0, 0]}
        position={[0, 8, -7.5]}
        receiveShadow
      >
        <meshStandardMaterial 
          color="#fafafa" 
          roughness={0.8}
          metalness={0.05}
        />
      </Plane>
      
      {/* Ceiling light fixtures - recessed spots */}
      {[-15, -5, 5, 15].map((x) => (
        <group key={`light-fixture-${x}`} position={[x, 7.9, -7.5]}>
          <Cylinder args={[0.8, 0.8, 0.1, 16]} rotation={[Math.PI / 2, 0, 0]}>
            <meshStandardMaterial 
              color="#ffffff" 
              emissive="#ffffff"
              emissiveIntensity={0.3}
              metalness={0.8}
              roughness={0.2}
            />
          </Cylinder>
        </group>
      ))}
      
      {/* Backed by opaque walls, these panes need reflections but no refraction pass. */}
      {/* Back Wall - with windows */}
      <Box args={[40, 8, 0.3]} position={[0, 4, -30]} receiveShadow castShadow>
        <meshStandardMaterial 
          color="#e8e8e8" 
          roughness={0.6}
          metalness={0.05}
          envMapIntensity={0.3}
        />
      </Box>
      {/* Back wall windows */}
      {[-12, 0, 12].map((x) => (
        <group key={`back-window-${x}`} position={[x, 4, -29.8]}>
          {/* Window frame */}
          <Box args={[5, 3.5, 0.1]} position={[0, 0, 0]} receiveShadow castShadow>
            <meshStandardMaterial color="#2a2a2a" roughness={0.4} metalness={0.3} />
          </Box>
          {/* Window glass */}
          <Box args={[4.5, 3, 0.05]} position={[0, 0, 0.03]}>
            <meshStandardMaterial color="#92afc4" roughness={0.2} metalness={0.15} />
          </Box>
          {/* Window mullions */}
          <Box args={[0.1, 3, 0.08]} position={[0, 0, 0.05]} castShadow>
            <meshStandardMaterial color="#1a1a1a" />
          </Box>
          <Box args={[4.5, 0.1, 0.08]} position={[0, 0, 0.05]} castShadow>
            <meshStandardMaterial color="#1a1a1a" />
          </Box>
        </group>
      ))}
      
      {/* Left Wall - solid with windows */}
      <Box args={[0.3, 8, 45]} position={[-20, 4, -7.5]} receiveShadow castShadow>
        <meshStandardMaterial 
          color="#e0e0e0" 
          roughness={0.6}
          metalness={0.05}
          envMapIntensity={0.3}
        />
      </Box>
      {/* Left wall windows */}
      {[-12, 0, 12].map((z) => (
        <group key={`left-window-${z}`} position={[-19.8, 4, z - 7.5]}>
          {/* Window frame */}
          <Box args={[0.1, 3.5, 5]} rotation={[0, Math.PI / 2, 0]} receiveShadow castShadow>
            <meshStandardMaterial color="#2a2a2a" roughness={0.4} metalness={0.3} />
          </Box>
          {/* Window glass */}
          <Box args={[0.05, 3, 4.5]} rotation={[0, Math.PI / 2, 0]} position={[0.03, 0, 0]}>
            <meshStandardMaterial color="#92afc4" roughness={0.2} metalness={0.15} />
          </Box>
          {/* Window mullions */}
          <Box args={[0.08, 3, 0.1]} rotation={[0, Math.PI / 2, 0]} position={[0.05, 0, 0]} castShadow>
            <meshStandardMaterial color="#1a1a1a" />
          </Box>
          <Box args={[0.08, 0.1, 4.5]} rotation={[0, Math.PI / 2, 0]} position={[0.05, 0, 0]} castShadow>
            <meshStandardMaterial color="#1a1a1a" />
          </Box>
        </group>
      ))}
      
      {/* Right Wall - solid with windows */}
      <Box args={[0.3, 8, 45]} position={[20, 4, -7.5]} receiveShadow castShadow>
        <meshStandardMaterial 
          color="#e0e0e0" 
          roughness={0.6}
          metalness={0.05}
          envMapIntensity={0.3}
        />
      </Box>
      {/* Right wall windows */}
      {[-12, 0, 12].map((z) => (
        <group key={`right-window-${z}`} position={[19.8, 4, z - 7.5]}>
          {/* Window frame */}
          <Box args={[0.1, 3.5, 5]} rotation={[0, -Math.PI / 2, 0]} receiveShadow castShadow>
            <meshStandardMaterial color="#2a2a2a" roughness={0.4} metalness={0.3} />
          </Box>
          {/* Window glass */}
          <Box args={[0.05, 3, 4.5]} rotation={[0, -Math.PI / 2, 0]} position={[-0.03, 0, 0]}>
            <meshStandardMaterial color="#92afc4" roughness={0.2} metalness={0.15} />
          </Box>
          {/* Window mullions */}
          <Box args={[0.08, 3, 0.1]} rotation={[0, -Math.PI / 2, 0]} position={[-0.05, 0, 0]} castShadow>
            <meshStandardMaterial color="#1a1a1a" />
          </Box>
          <Box args={[0.08, 0.1, 4.5]} rotation={[0, -Math.PI / 2, 0]} position={[-0.05, 0, 0]} castShadow>
            <meshStandardMaterial color="#1a1a1a" />
          </Box>
        </group>
      ))}
      
      {/* Front Wall - solid (behind reception) with windows */}
      <Box args={[40, 8, 0.3]} position={[0, 4, 15]} receiveShadow castShadow>
        <meshStandardMaterial 
          color="#e8e8e8" 
          roughness={0.6}
          metalness={0.05}
          envMapIntensity={0.3}
        />
      </Box>
      {/* Front wall windows */}
      {[-12, 12].map((x) => (
        <group key={`front-window-${x}`} position={[x, 4, 14.8]}>
          {/* Window frame */}
          <Box args={[5, 3.5, 0.1]} position={[0, 0, 0]} receiveShadow castShadow>
            <meshStandardMaterial color="#2a2a2a" roughness={0.4} metalness={0.3} />
          </Box>
          {/* Window glass */}
          <Box args={[4.5, 3, 0.05]} position={[0, 0, -0.03]}>
            <meshStandardMaterial color="#92afc4" roughness={0.2} metalness={0.15} />
          </Box>
          {/* Window mullions */}
          <Box args={[0.1, 3, 0.08]} position={[0, 0, -0.05]} castShadow>
            <meshStandardMaterial color="#1a1a1a" />
          </Box>
          <Box args={[4.5, 0.1, 0.08]} position={[0, 0, -0.05]} castShadow>
            <meshStandardMaterial color="#1a1a1a" />
          </Box>
        </group>
      ))}
      
      {/* Wall trim/baseboards for detail */}
      {[[0, -30], [0, 15], [-20, -7.5], [20, -7.5]].map(([x, z], i) => (
        <Box 
          key={`trim-${i}`}
          args={x === 0 ? [40.5, 0.15, 0.2] : [0.2, 0.15, 45.5]} 
          position={[x, 0.075, z]} 
          receiveShadow
        >
          <meshStandardMaterial 
            color="#c0c0c0" 
            roughness={0.4}
            metalness={0.1}
          />
        </Box>
      ))}
      
      {/* Realistic columns with shadows and decorative caps */}
      {[-10, 10].map((x) => 
        [-22, -7.5, 7.5, 22].map((z) => (
          <group key={`${x}-${z}`} position={[x, 4, z - 7.5]}>
            <Box args={[0.8, 8, 0.8]} castShadow receiveShadow>
              <meshStandardMaterial 
                color="#d0d0d0" 
                metalness={0.5} 
                roughness={0.15}
                envMapIntensity={1.0}
              />
            </Box>
            {/* Column capital */}
            <Box args={[1.0, 0.3, 1.0]} position={[0, 4.15, 0]} castShadow>
              <meshStandardMaterial 
                color="#e8e8e8" 
                metalness={0.6} 
                roughness={0.1}
                envMapIntensity={1.2}
              />
            </Box>
            {/* Column base */}
            <Box args={[1.0, 0.3, 1.0]} position={[0, -4.15, 0]} castShadow>
              <meshStandardMaterial 
                color="#e8e8e8" 
                metalness={0.6} 
                roughness={0.1}
                envMapIntensity={1.2}
              />
            </Box>
          </group>
        ))
      )}
      
      {/* TV panels - more realistic */}
      <Box args={[0.5, 6, 42]} position={[-15, 3, -5]} castShadow receiveShadow>
        <meshStandardMaterial 
          color="#1a1a1a" 
          metalness={0.6}
          roughness={0.3}
        />
      </Box>
      <Box args={[0.5, 6, 42]} position={[15, 3, -5]} castShadow receiveShadow>
        <meshStandardMaterial 
          color="#1a1a1a" 
          metalness={0.6}
          roughness={0.3}
        />
      </Box>
      
      {/* Keep each screen and its texture mounted as stories move between walls. */}
      {predictions.map((pred, index) => {
        const side = index < 12 ? -1 : 1
        const slot = index % 12
        return (
          <TVScreen
            key={pred._id}
            position={[side * 14.7, 2 + (slot % 2) * 2.8, -20 + Math.floor(slot / 2) * 7.5]}
            rotation={[0, -side * Math.PI / 2, 0]}
            prediction={pred}
          />
        )
      })}

      {/* Central screen - more realistic */}
      <Box args={[12, 7, 0.5]} position={[0, 4, -29.5]} castShadow receiveShadow>
        <meshStandardMaterial 
          color="#0a0a0a" 
          metalness={0.8}
          roughness={0.15}
          envMapIntensity={1.0}
        />
      </Box>
      {predictions[0] && (
        <TVScreen
          position={[0, 4, -29]}
          rotation={[0, 0, 0]}
          prediction={predictions[0]}
          scale={2.5}
        />
      )}
      
      {/* Standing Fish throughout lobby - some looking at screens */}
      {/* Fish in front of door */}
      <StandingFish species={0} position={[0, 0, 12]} rotation={[0, Math.PI, 0]} scale={1.0} />
      
      {/* Fish looking at left wall TVs */}
      <StandingFish species={1} position={[-10, 0, -15]} rotation={[0, Math.PI / 2 + 0.2, 0]} scale={1.0} />
      <StandingFish species={2} position={[-8, 0, -8]} rotation={[0, Math.PI / 2, 0]} scale={0.95} />
      <StandingFish species={0} position={[-11, 0, -22]} rotation={[0, Math.PI / 2 - 0.1, 0]} scale={1.1} />
      
      {/* Fish looking at right wall TVs */}
      <StandingFish species={1} position={[10, 0, -15]} rotation={[0, -Math.PI / 2 - 0.2, 0]} scale={1.0} />
      <StandingFish species={2} position={[8, 0, -8]} rotation={[0, -Math.PI / 2, 0]} scale={0.95} />
      <StandingFish species={0} position={[11, 0, -22]} rotation={[0, -Math.PI / 2 + 0.1, 0]} scale={1.1} />
      
      {/* Fish looking at central screen */}
      <StandingFish species={1} position={[-2, 0, -20]} rotation={[0, Math.PI, 0]} scale={1.05} />
      <StandingFish species={2} position={[2, 0, -20]} rotation={[0, Math.PI, 0]} scale={1.05} />
      <StandingFish species={0} position={[-4, 0, -24]} rotation={[0, Math.PI + 0.1, 0]} scale={0.9} />
      <StandingFish species={1} position={[4, 0, -24]} rotation={[0, Math.PI - 0.1, 0]} scale={0.9} />
      
      {/* Additional fish throughout lobby */}
      <StandingFish species={2} position={[-7, 0, 2]} rotation={[0, 0.3, 0]} scale={1.0} />
      <StandingFish species={0} position={[7, 0, 5]} rotation={[0, -0.5, 0]} scale={1.0} />
      <StandingFish species={1} position={[-5, 0, -2]} rotation={[0, 0, 0]} scale={1.1} />
      <StandingFish species={2} position={[5, 0, -5]} rotation={[0, -1.5, 0]} scale={1.2} />
      <StandingFish species={0} position={[-8, 0, -15]} rotation={[0, 0.8, 0]} scale={0.95} />
      <StandingFish species={1} position={[8, 0, -18]} rotation={[0, -0.8, 0]} scale={1.05} />
      <StandingFish species={2} position={[-3, 0, -12]} rotation={[0, 1.5, 0]} scale={0.9} />
      <StandingFish species={0} position={[3, 0, -20]} rotation={[0, -1.2, 0]} scale={1.1} />
      <StandingFish species={1} position={[-6, 0, 8]} rotation={[0, Math.PI - 0.3, 0]} scale={1.0} />
      <StandingFish species={2} position={[6, 0, 8]} rotation={[0, Math.PI + 0.3, 0]} scale={1.0} />
      <StandingFish species={0} position={[-13, 0, -5]} rotation={[0, 1.0, 0]} scale={1.1} />
      <StandingFish species={1} position={[13, 0, -5]} rotation={[0, -1.0, 0]} scale={1.1} />
      
      {/* Reception desk - in front of central TV, facing scene */}
      <group position={[0, 0, -25]} rotation={[0, Math.PI, 0]}>
        <Box args={[8, 0.2, 3]} position={[0, 1.2, 0]} castShadow receiveShadow>
          <meshStandardMaterial 
            color="#ffffff" 
            metalness={0.2} 
            roughness={0.1}
            envMapIntensity={0.6}
          />
        </Box>
        <Box args={[8, 1.2, 0.1]} position={[0, 0.6, 1.5]} castShadow receiveShadow>
          <meshStandardMaterial 
            color="#f8f8f8" 
            roughness={0.4}
            metalness={0.05}
          />
        </Box>
        <Box args={[0.2, 1.2, 3]} position={[-4, 0.6, 0]} castShadow receiveShadow>
          <meshStandardMaterial 
            color="#f8f8f8" 
            roughness={0.4}
            metalness={0.05}
          />
        </Box>
        <Box args={[0.2, 1.2, 3]} position={[4, 0.6, 0]} castShadow receiveShadow>
          <meshStandardMaterial 
            color="#f8f8f8" 
            roughness={0.4}
            metalness={0.05}
          />
        </Box>
      </group>
      
      {/* Fish standing at reception desk, facing scene */}
      <StandingFish species={2} position={[0, 0, -26]} rotation={[0, 0, 0]} scale={1.0} />
      
      {/* Door in front wall - decorative, doesn't open */}
      <group position={[0, 0, 14.85]}>
        {/* Door frame */}
        <Box args={[3.5, 7.5, 0.15]} position={[0, 3.75, 0]} receiveShadow castShadow>
          <meshStandardMaterial 
            color="#2a2a2a" 
            roughness={0.4}
            metalness={0.3}
          />
        </Box>
        {/* Door panel */}
        <Box args={[3, 7, 0.1]} position={[0, 3.5, 0.03]} receiveShadow castShadow>
          <meshStandardMaterial 
            color="#4a3a2a" 
            roughness={0.7}
            metalness={0.1}
          />
        </Box>
        {/* Door panels/panels (decorative) */}
        <Box args={[2.8, 0.1, 0.05]} position={[0, 5.5, 0.05]} castShadow>
          <meshStandardMaterial color="#3a2a1a" />
        </Box>
        <Box args={[2.8, 0.1, 0.05]} position={[0, 4.5, 0.05]} castShadow>
          <meshStandardMaterial color="#3a2a1a" />
        </Box>
        <Box args={[2.8, 0.1, 0.05]} position={[0, 3.5, 0.05]} castShadow>
          <meshStandardMaterial color="#3a2a1a" />
        </Box>
        <Box args={[2.8, 0.1, 0.05]} position={[0, 2.5, 0.05]} castShadow>
          <meshStandardMaterial color="#3a2a1a" />
        </Box>
        {/* Vertical dividers */}
        <Box args={[0.1, 7, 0.05]} position={[-0.9, 3.5, 0.05]} castShadow>
          <meshStandardMaterial color="#3a2a1a" />
        </Box>
        <Box args={[0.1, 7, 0.05]} position={[0.9, 3.5, 0.05]} castShadow>
          <meshStandardMaterial color="#3a2a1a" />
        </Box>
        {/* Door handle */}
        <Cylinder args={[0.05, 0.05, 0.15, 8]} position={[1.3, 3.5, 0.08]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <meshStandardMaterial 
            color="#8b7355" 
            metalness={0.8}
            roughness={0.2}
          />
        </Cylinder>
        <Sphere args={[0.08, 8, 8]} position={[1.3, 3.5, 0.15]} castShadow>
          <meshStandardMaterial 
            color="#8b7355" 
            metalness={0.8}
            roughness={0.2}
          />
        </Sphere>
      </group>
      
      {/* Realistic benches with shadows and cushions */}
      {[-9, -3, 3, 9].map((x) => (
        <group key={`seating-${x}`} position={[x, 0, -2]}>
          {/* Bench base */}
          <Box args={[2, 0.5, 1]} position={[0, 0.25, 0]} castShadow receiveShadow>
            <meshStandardMaterial 
              color="#3a3a3a" 
              roughness={0.7}
              metalness={0.15}
            />
          </Box>
          {/* Cushion */}
          <Box args={[1.8, 0.15, 0.9]} position={[0, 0.575, 0]} castShadow receiveShadow>
            <meshStandardMaterial 
              color="#2a2a2a" 
              roughness={0.9}
              metalness={0.0}
            />
          </Box>
          {/* Legs */}
          {[-0.8, 0.8].map((offset) => (
            <Box key={`leg-${offset}`} args={[0.1, 0.5, 0.1]} position={[offset, 0.25, -0.4]} castShadow>
              <meshStandardMaterial 
                color="#2a2a2a" 
                roughness={0.8}
                metalness={0.2}
              />
            </Box>
          ))}
        </group>
      ))}
      
      {/* Additional seating area near reception */}
      {[-6, 6].map((x) => (
        <group key={`seating-reception-${x}`} position={[x, 0, 8]}>
          <Box args={[1.5, 0.4, 1]} position={[0, 0.2, 0]} castShadow receiveShadow>
            <meshStandardMaterial 
              color="#3a3a3a" 
              roughness={0.7}
              metalness={0.15}
            />
          </Box>
          <Box args={[1.3, 0.12, 0.9]} position={[0, 0.46, 0]} castShadow receiveShadow>
            <meshStandardMaterial 
              color="#2a2a2a" 
              roughness={0.9}
              metalness={0.0}
            />
          </Box>
        </group>
      ))}
      
      {/* Realistic plants with shadows and better detail */}
      {[[-18, 8], [18, 8], [-18, -15], [18, -15], [-12, -22], [12, -22], [-6, 5], [6, 5]].map(([x, z], i) => (
        <group key={`plant-${i}`} position={[x, 0, z - 7.5]}>
          {/* Planter pot */}
          <Cylinder args={[0.6, 0.5, 1.0, 16]} position={[0, 0.5, 0]} castShadow receiveShadow>
            <meshStandardMaterial 
              color="#4a4a4a" 
              metalness={0.3} 
              roughness={0.6}
            />
          </Cylinder>
          {/* Soil */}
          <Cylinder args={[0.48, 0.48, 0.1, 16]} position={[0, 1.0, 0]} castShadow>
            <meshStandardMaterial 
              color="#3a2a1a" 
              roughness={0.9}
              metalness={0.0}
            />
          </Cylinder>
          {/* Plant stem */}
          <Cylinder args={[0.05, 0.05, 2.5, 8]} position={[0, 2.25, 0]} castShadow>
            <meshStandardMaterial 
              color="#2d5016" 
              roughness={0.9}
              metalness={0.0}
            />
          </Cylinder>
          {/* Leaves - multiple spheres */}
          {Array.from({ length: 8 }).map((_, j) => {
            const angle = (j / 8) * Math.PI * 2
            const radius = 0.5 + Math.sin(i * 31 + j * 17) * 0.1
            const height = 2.0 + (j % 3) * 0.4
            return (
              <Sphere key={`leaf-${j}`} args={[0.15, 8, 8]} position={[
                Math.cos(angle) * radius,
                height,
                Math.sin(angle) * radius
              ]} castShadow>
                <meshStandardMaterial 
                  color="#1a6b1a" 
                  roughness={0.8}
                  metalness={0.0}
                />
              </Sphere>
            )
          })}
        </group>
      ))}
      
      {/* Decorative tables/coffee tables */}
      {[-7, 7].map((x) => (
        <group key={`table-${x}`} position={[x, 0, -5]}>
          <Box args={[1.5, 0.05, 1.5]} position={[0, 0.4, 0]} castShadow receiveShadow>
            <meshStandardMaterial 
              color="#8b7355" 
              roughness={0.6}
              metalness={0.1}
            />
          </Box>
          <Box args={[0.05, 0.4, 0.05]} position={[-0.7, 0.2, -0.7]} castShadow>
            <meshStandardMaterial color="#6b5b3d" />
          </Box>
          <Box args={[0.05, 0.4, 0.05]} position={[0.7, 0.2, -0.7]} castShadow>
            <meshStandardMaterial color="#6b5b3d" />
          </Box>
          <Box args={[0.05, 0.4, 0.05]} position={[-0.7, 0.2, 0.7]} castShadow>
            <meshStandardMaterial color="#6b5b3d" />
          </Box>
          <Box args={[0.05, 0.4, 0.05]} position={[0.7, 0.2, 0.7]} castShadow>
            <meshStandardMaterial color="#6b5b3d" />
          </Box>
        </group>
      ))}
      
      {/* Magazine racks or decorative elements */}
      {[-14, 14].map((x) => (
        <group key={`rack-${x}`} position={[x, 0, 0]}>
          <Box args={[0.3, 1.2, 0.8]} position={[0, 0.6, 0]} castShadow receiveShadow>
            <meshStandardMaterial 
              color="#5a5a5a" 
              roughness={0.7}
              metalness={0.2}
            />
          </Box>
          {/* Magazines/papers */}
          {[0, 0.2, 0.4].map((offset, i) => (
            <Box key={`mag-${i}`} args={[0.25, 0.3, 0.05]} position={[0, 0.3 + offset, 0.1]} castShadow>
              <meshStandardMaterial 
                color={['#ff4444', '#4444ff', '#44ff44'][i]} 
                roughness={0.9}
              />
            </Box>
          ))}
        </group>
      ))}
      
      {/* Rugs/Carpets */}
      {/* Large central rug */}
      <Plane args={[12, 8]} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, -5]} receiveShadow>
        <meshStandardMaterial 
          color="#8b6f47" 
          roughness={0.9}
          metalness={0.0}
        />
      </Plane>
      {/* Rug border/pattern */}
      <Plane args={[11.5, 7.5]} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.011, -5]} receiveShadow>
        <meshStandardMaterial 
          color="#6b5433" 
          roughness={0.9}
          metalness={0.0}
        />
      </Plane>
      
      {/* Smaller rugs near seating areas */}
      {[-7, 7].map((x) => (
        <Plane key={`rug-${x}`} args={[4, 3]} rotation={[-Math.PI / 2, 0, 0]} position={[x, 0.01, -5]} receiveShadow>
          <meshStandardMaterial 
            color="#7a6a4a" 
            roughness={0.9}
            metalness={0.0}
          />
        </Plane>
      ))}
      
      {/* Rug near reception */}
      <Plane args={[10, 4]} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.01, 10]} receiveShadow>
        <meshStandardMaterial 
          color="#9b7f57" 
          roughness={0.9}
          metalness={0.0}
        />
      </Plane>
      
      {/* Chairs around coffee tables */}
      {[-7, 7].map((x) => (
        <group key={`chair-group-${x}`} position={[x, 0, -5]}>
          {/* Chair 1 - left side */}
          <group position={[-1.2, 0, 0]}>
            {/* Seat */}
            <Box args={[0.6, 0.1, 0.6]} position={[0, 0.4, 0]} castShadow receiveShadow>
              <meshStandardMaterial color="#4a4a4a" roughness={0.7} metalness={0.1} />
            </Box>
            {/* Backrest */}
            <Box args={[0.6, 0.8, 0.05]} position={[0, 0.8, -0.275]} castShadow>
              <meshStandardMaterial color="#3a3a3a" roughness={0.7} metalness={0.1} />
            </Box>
            {/* Legs */}
            {[[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]].map(([px, pz], i) => (
              <Box key={`leg-${i}`} args={[0.05, 0.4, 0.05]} position={[px, 0.2, pz]} castShadow>
                <meshStandardMaterial color="#2a2a2a" />
              </Box>
            ))}
          </group>
          {/* Chair 2 - right side */}
          <group position={[1.2, 0, 0]}>
            {/* Seat */}
            <Box args={[0.6, 0.1, 0.6]} position={[0, 0.4, 0]} castShadow receiveShadow>
              <meshStandardMaterial color="#4a4a4a" roughness={0.7} metalness={0.1} />
            </Box>
            {/* Backrest */}
            <Box args={[0.6, 0.8, 0.05]} position={[0, 0.8, -0.275]} castShadow>
              <meshStandardMaterial color="#3a3a3a" roughness={0.7} metalness={0.1} />
            </Box>
            {/* Legs */}
            {[[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]].map(([px, pz], i) => (
              <Box key={`leg-${i}`} args={[0.05, 0.4, 0.05]} position={[px, 0.2, pz]} castShadow>
                <meshStandardMaterial color="#2a2a2a" />
              </Box>
            ))}
          </group>
        </group>
      ))}
      
      {/* Side tables/end tables */}
      {[-10, 10].map((x) => (
        <group key={`side-table-${x}`} position={[x, 0, 2]}>
          <Box args={[0.8, 0.05, 0.8]} position={[0, 0.5, 0]} castShadow receiveShadow>
            <meshStandardMaterial color="#6b5b4d" roughness={0.6} metalness={0.1} />
          </Box>
          <Box args={[0.05, 0.5, 0.05]} position={[0, 0.25, 0]} castShadow>
            <meshStandardMaterial color="#5b4b3d" />
          </Box>
          {/* Decorative item on table */}
          <Sphere args={[0.15, 8, 8]} position={[0, 0.6, 0]} castShadow>
            <meshStandardMaterial color="#8b7355" roughness={0.4} metalness={0.2} />
          </Sphere>
        </group>
      ))}
      
      {/* Additional lounge chairs */}
      {[-4, 4].map((x) => (
        <group key={`lounge-chair-${x}`} position={[x, 0, -12]}>
          {/* Seat base */}
          <Box args={[1.2, 0.3, 1.0]} position={[0, 0.15, 0]} castShadow receiveShadow>
            <meshStandardMaterial color="#5a4a3a" roughness={0.8} metalness={0.0} />
          </Box>
          {/* Backrest */}
          <Box args={[1.2, 1.0, 0.1]} position={[0, 0.8, -0.45]} rotation={[-0.2, 0, 0]} castShadow>
            <meshStandardMaterial color="#4a3a2a" roughness={0.8} metalness={0.0} />
          </Box>
          {/* Armrests */}
          <Box args={[0.1, 0.4, 0.8]} position={[-0.55, 0.4, 0]} castShadow>
            <meshStandardMaterial color="#5a4a3a" />
          </Box>
          <Box args={[0.1, 0.4, 0.8]} position={[0.55, 0.4, 0]} castShadow>
            <meshStandardMaterial color="#5a4a3a" />
          </Box>
        </group>
      ))}
      
      {/* Wall-mounted decorative elements */}
      {[-15, 15].map((x) => (
        <group key={`wall-art-${x}`} position={[x, 5, -29.7]}>
          {/* Picture frame */}
          <Box args={[2, 1.5, 0.1]} position={[0, 0, 0]} castShadow>
            <meshStandardMaterial color="#8b7355" roughness={0.5} metalness={0.2} />
          </Box>
          {/* Picture */}
          <Box args={[1.8, 1.3, 0.05]} position={[0, 0, 0.03]}>
            <meshStandardMaterial 
              color={['#4a6b8a', '#8a6b4a', '#6b8a4a'][Math.abs(x) % 3]} 
              roughness={0.7}
            />
          </Box>
        </group>
      ))}
      
      {/* Floor lamps */}
      {[-11, 11].map((x) => (
        <group key={`lamp-${x}`} position={[x, 0, 5]}>
          {/* Lamp base */}
          <Cylinder args={[0.15, 0.15, 0.3, 16]} position={[0, 0.15, 0]} castShadow>
            <meshStandardMaterial color="#3a3a3a" metalness={0.6} roughness={0.3} />
          </Cylinder>
          {/* Lamp pole */}
          <Cylinder args={[0.03, 0.03, 1.5, 8]} position={[0, 1.0, 0]} castShadow>
            <meshStandardMaterial color="#2a2a2a" metalness={0.5} roughness={0.4} />
          </Cylinder>
          {/* Lamp shade */}
          <Cylinder args={[0.4, 0.3, 0.3, 16]} position={[0, 1.75, 0]} castShadow>
            <meshStandardMaterial 
              color="#f5f5f5" 
              emissive="#fff8e1"
              emissiveIntensity={0.3}
              roughness={0.8}
            />
          </Cylinder>
          <pointLight position={[0, 1.75, 0]} intensity={0.5} color="#fff8e1" />
        </group>
      ))}
      
      <Suspense fallback={null}><FloorShadows /></Suspense>
      <Player movement={movement} />
    </>
  )
}

// Bake once after the three preloaded models have arrived, so the contact
// shadows include the fish. These use the same loader cache as StandingFish.
function FloorShadows() {
  useGLTF(FISH_URLS[0])
  useGLTF(FISH_URLS[1])
  useGLTF(FISH_URLS[2])
  return <ContactShadows frames={1} position={[0, 0.01, 0]} opacity={0.2} scale={100} blur={2} far={3} />
}

function App() {
  const [predictions, setPredictions] = useState([])
  const movement = useRef({ x: 0, y: 0 })
  const initialDpr = pixelRatio(window.innerWidth, window.innerHeight, deviceRatio())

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
          position: [0, 1.7, 15]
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
          // Only the shadow texture clears to transparent. The room uses scene.background.
          gl.setClearColor('#000000', 0)
        }}
      >
        <Suspense fallback={null}><Environment preset="apartment" /></Suspense>
        <Lobby predictions={predictions} movement={movement} />
      </Canvas>
      <TouchMovement movement={movement} />
    </div>
  )
}

export default App
