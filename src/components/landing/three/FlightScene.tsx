import { useEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { AdditiveBlending, BufferAttribute, BufferGeometry, MathUtils, type Group, type Points } from 'three'
import type { MotionValue } from 'framer-motion'
import { SleighTeam3D } from './SleighTeam3D'

/** How the team's position along its curved path is decided. Exactly one owner per canvas, so nothing fights over transforms. */
export type FlightDriver =
  | { kind: 'time'; durationMs: number; onEnd: () => void }
  | { kind: 'progress'; p: MotionValue<number>; from: number; to: number }

const TEAM_BEHIND = 3.5 // sleigh tail, relative to the origin
const TEAM_AHEAD = 12.4 // Rudolph's nose

function Trail({ target }: { target: React.RefObject<Group | null> }) {
  const N = 140
  const ref = useRef<Points>(null)
  const state = useMemo(() => ({ pos: new Float32Array(N * 3), vel: new Float32Array(N * 3), life: new Float32Array(N), col: new Float32Array(N * 3), next: 0 }), [])
  const geom = useMemo(() => {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(state.pos, 3))
    g.setAttribute('color', new BufferAttribute(state.col, 3))
    return g
  }, [state])
  useEffect(() => () => geom.dispose(), [geom])
  useFrame((s, delta) => {
    const g = target.current
    if (g?.visible) {
      const w = g.getWorldPosition(s.camera.position.clone().set(0, 0, 0))
      for (let k = 0; k < 3; k++) {
        const i = state.next; state.next = (state.next + 1) % N
        state.pos[i * 3] = w.x - TEAM_BEHIND + (Math.random() - 0.5) * 0.6
        state.pos[i * 3 + 1] = w.y + 0.4 + (Math.random() - 0.5) * 1.2
        state.pos[i * 3 + 2] = w.z + (Math.random() - 0.5) * 1.6
        state.vel[i * 3] = -0.4 - Math.random() * 0.6; state.vel[i * 3 + 1] = (Math.random() - 0.5) * 0.5; state.vel[i * 3 + 2] = (Math.random() - 0.5) * 0.3
        state.life[i] = 1
      }
    }
    for (let i = 0; i < N; i++) {
      state.life[i] = Math.max(0, state.life[i] - delta * 0.7)
      state.pos[i * 3] += state.vel[i * 3] * delta; state.pos[i * 3 + 1] += state.vel[i * 3 + 1] * delta - delta * 0.15; state.pos[i * 3 + 2] += state.vel[i * 3 + 2] * delta
      const l = state.life[i]
      // additive blending: scaling the colour toward black fades the sparkle out
      state.col[i * 3] = l; state.col[i * 3 + 1] = l * (0.8 + 0.2 * Math.sin(i + s.clock.elapsedTime * 8)); state.col[i * 3 + 2] = l * 0.55
    }
    geom.attributes.position.needsUpdate = true; geom.attributes.color.needsUpdate = true
  })
  return <points ref={ref} geometry={geom} frustumCulled={false}><pointsMaterial size={0.22} vertexColors transparent blending={AdditiveBlending} depthWrite={false} sizeAttenuation /></points>
}

function Snow() {
  const N = 160
  const vp = useThree((s) => s.viewport)
  const arr = useMemo(() => {
    const a = new Float32Array(N * 3)
    for (let i = 0; i < N; i++) { a[i * 3] = (Math.random() - 0.5) * 40; a[i * 3 + 1] = (Math.random() - 0.5) * 20; a[i * 3 + 2] = -6 + Math.random() * 14 }
    return a
  }, [])
  const geom = useMemo(() => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(arr, 3)); return g }, [arr])
  useEffect(() => () => geom.dispose(), [geom])
  useFrame((_, d) => {
    const hw = Math.max(vp.width, 20) / 2 + 2, hh = Math.max(vp.height, 12) / 2 + 1
    for (let i = 0; i < N; i++) {
      arr[i * 3 + 1] -= d * (0.8 + (i % 5) * 0.25); arr[i * 3] -= d * 0.35
      if (arr[i * 3 + 1] < -hh) arr[i * 3 + 1] = hh
      if (arr[i * 3] < -hw) arr[i * 3] = hw
    }
    geom.attributes.position.needsUpdate = true
  })
  return <points geometry={geom} frustumCulled={false}><pointsMaterial size={0.14} color="#ffffff" transparent opacity={0.9} depthWrite={false} sizeAttenuation /></points>
}

function Clouds() {
  const g = useRef<Group>(null)
  useFrame((_, d) => { if (g.current) { g.current.position.x -= d * 0.4; if (g.current.position.x < -8) g.current.position.x = 8 } })
  const puffs = useMemo(() => [[-14, 3, -10], [-4, -3.5, -11], [6, 4.5, -12], [15, -2, -9], [-9, 6, -13]].map(([x, y, z]) => ({ x, y, z })), [])
  return (
    <group ref={g}>
      {puffs.map((c, i) => (
        <group key={i} position={[c.x, c.y, c.z]}>
          {[[0, 0, 1.6], [1.5, -0.2, 1.2], [-1.4, -0.1, 1.2], [0.5, 0.6, 1.1]].map(([x, y, r], j) => (
            <mesh key={j} position={[x, y, 0]}><sphereGeometry args={[r, 12, 10]} /><meshStandardMaterial color="#ffffff" transparent opacity={0.7} roughness={1} /></mesh>
          ))}
        </group>
      ))}
    </group>
  )
}

function Journey({ driver, onVisibleChange }: { driver: FlightDriver; onVisibleChange?: (v: boolean) => void }) {
  const team = useRef<Group>(null)
  const clock = useRef(0)
  const ended = useRef(false)
  const wasVisible = useRef<boolean | null>(null)
  const vp = useThree((s) => s.viewport)
  useFrame((state, delta) => {
    const g = team.current
    if (!g) return
    let t: number
    if (driver.kind === 'time') {
      clock.current += delta * 1000
      t = Math.min(clock.current / driver.durationMs, 1)
      if (t >= 1 && !ended.current) { ended.current = true; driver.onEnd() }
    } else {
      t = MathUtils.clamp((driver.p.get() - driver.from) / (driver.to - driver.from), 0, 1)
    }
    const x0 = -vp.width / 2 - TEAM_AHEAD - 1
    const x1 = vp.width / 2 + TEAM_BEHIND + 1
    const e = t // linear travel keeps the pace steady; the arc below provides the "curve"
    g.position.x = MathUtils.lerp(x0, x1, e)
    g.position.y = 2.6 + Math.sin(Math.PI * e) * 1.3 - 0.5
    g.position.z = MathUtils.lerp(-2, 1.5, e)
    g.rotation.z = Math.cos(Math.PI * e) * 0.09 // nose up while climbing, down while descending
    g.rotation.y = -0.28
    const visible = t > 0 && t < 1
    g.visible = visible
    if (wasVisible.current !== visible) { wasVisible.current = visible; onVisibleChange?.(visible) }
    // the camera follows the sleigh a little, so the scene never feels locked off
    state.camera.position.x = g.position.x * 0.1
    state.camera.lookAt(g.position.x * 0.18, 1.2, 0)
  })
  return (
    <>
      <SleighTeam3D ref={team} />
      <Trail target={team} />
    </>
  )
}

export default function FlightScene({ driver, active = true, className, onVisibleChange, clouds = false }: { driver: FlightDriver; active?: boolean; className?: string; onVisibleChange?: (v: boolean) => void; clouds?: boolean }) {
  return (
    <Canvas className={className} frameloop={active ? 'always' : 'never'} dpr={[1, 1.75]} gl={{ alpha: true, antialias: true, powerPreference: 'default' }} camera={{ position: [0, 1.5, 24], fov: 35, near: 0.5, far: 80 }} style={{ pointerEvents: 'none' }} aria-hidden="true">
      <ambientLight intensity={1.1} />
      <hemisphereLight args={['#bfe8ff', '#ffb3d1', 0.8]} />
      <directionalLight position={[6, 9, 8]} intensity={2.4} color="#fff1d6" />
      <directionalLight position={[-8, 3, -6]} intensity={1.1} color="#a88bff" />
      {clouds && <Clouds />}
      <Snow />
      <Journey driver={driver} onVisibleChange={onVisibleChange} />
    </Canvas>
  )
}
