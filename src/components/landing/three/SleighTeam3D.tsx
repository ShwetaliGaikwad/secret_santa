import { forwardRef, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import { Quaternion, Vector3, type Group } from 'three'

/**
 * Original, procedurally modelled Santa, sleigh and reindeer built from primitives (no external model files, so
 * nothing to license or download). Because the parts are separate groups we can animate them directly:
 * gallop legs, bobbing bodies, a rocking sleigh, a waving arm and a pulsing red nose.
 *
 * Orientation: the team travels along +X. Origin is the sleigh; Rudolph is the furthest along +X.
 */
const RED = '#C62828'
const GOLD = '#F2B632'
const BROWN = '#8B5A3C'
const ANTLER = '#E8D6A8'

function Reindeer({ x, z, phase, rudolph = false }: { x: number; z: number; phase: number; rudolph?: boolean }) {
  const root = useRef<Group>(null)
  const legs = useRef<(Group | null)[]>([])
  const lower = useRef<(Group | null)[]>([])
  const nose = useRef<Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 7 + phase
    if (root.current) {
      root.current.position.y = Math.sin(t * 0.5) * 0.12
      root.current.rotation.z = Math.sin(t * 0.5 + 1) * 0.06
    }
    // Front legs and hind legs swing in opposition, knees fold as the leg comes forward: a flying gallop.
    legs.current.forEach((g, i) => {
      if (!g) return
      const front = i < 2
      const s = Math.sin(t + (front ? 0 : Math.PI) + (i % 2) * 0.5)
      g.rotation.z = s * 0.75 - 0.15
      const knee = lower.current[i]
      if (knee) knee.rotation.z = -(0.55 + 0.55 * Math.cos(t + (front ? 0 : Math.PI) + (i % 2) * 0.5))
    })
    if (nose.current) nose.current.scale.setScalar(1 + Math.sin(clock.elapsedTime * 5 + phase) * 0.18)
  })
  const hips: [number, number][] = [[0.55, 0.22], [0.55, -0.22], [-0.55, 0.22], [-0.55, -0.22]]
  return (
    <group position={[x, 0, z]}>
      <group ref={root}>
        <mesh rotation={[0, 0, Math.PI / 2]} castShadow><capsuleGeometry args={[0.38, 1.0, 6, 14]} /><meshStandardMaterial color={BROWN} roughness={0.85} /></mesh>
        <mesh position={[0.2, -0.12, 0]} scale={[1.2, 0.7, 0.9]}><sphereGeometry args={[0.38, 12, 10]} /><meshStandardMaterial color="#E9C9A0" roughness={0.9} /></mesh>
        {/* neck + head */}
        <mesh position={[0.82, 0.5, 0]} rotation={[0, 0, -0.65]}><cylinderGeometry args={[0.16, 0.22, 0.7, 10]} /><meshStandardMaterial color={BROWN} roughness={0.85} /></mesh>
        <group position={[1.18, 0.88, 0]}>
          <mesh scale={[1.25, 0.85, 0.85]}><sphereGeometry args={[0.26, 14, 12]} /><meshStandardMaterial color={BROWN} roughness={0.85} /></mesh>
          <mesh position={[0.3, -0.06, 0]} scale={[1, 0.8, 0.8]}><sphereGeometry args={[0.15, 12, 10]} /><meshStandardMaterial color="#6B4128" roughness={0.9} /></mesh>
          <group ref={nose} position={[0.44, -0.04, 0]}>
            <mesh><sphereGeometry args={[rudolph ? 0.1 : 0.05, 14, 12]} /><meshStandardMaterial color={rudolph ? '#FF2A2A' : '#2A1A12'} emissive={rudolph ? '#FF1010' : '#000000'} emissiveIntensity={rudolph ? 2.4 : 0} /></mesh>
            {rudolph && <pointLight color="#FF3030" intensity={14} distance={5} decay={2} />}
          </group>
          {[0.14, -0.14].map((zz) => <mesh key={zz} position={[0.14, 0.08, zz]}><sphereGeometry args={[0.04, 8, 8]} /><meshStandardMaterial color="#111" /></mesh>)}
          {[0.16, -0.16].map((zz) => <mesh key={zz} position={[-0.06, 0.26, zz]} rotation={[zz > 0 ? 0.5 : -0.5, 0, 0]} scale={[0.5, 1, 0.3]}><sphereGeometry args={[0.12, 8, 8]} /><meshStandardMaterial color={BROWN} /></mesh>)}
          {[0.1, -0.1].map((zz) => (
            <group key={zz} position={[-0.04, 0.2, zz]} rotation={[zz > 0 ? 0.35 : -0.35, 0, 0.25]}>
              <mesh position={[0, 0.22, 0]}><cylinderGeometry args={[0.018, 0.028, 0.46, 6]} /><meshStandardMaterial color={ANTLER} /></mesh>
              {[0.1, 0.25].map((y) => <mesh key={y} position={[0.1, y + 0.1, 0]} rotation={[0, 0, -0.9]}><cylinderGeometry args={[0.012, 0.02, 0.22, 6]} /><meshStandardMaterial color={ANTLER} /></mesh>)}
            </group>
          ))}
        </group>
        <mesh position={[-0.88, 0.16, 0]}><sphereGeometry args={[0.1, 8, 8]} /><meshStandardMaterial color="#fff" /></mesh>
        {hips.map(([hx, hz], i) => (
          <group key={i} ref={(g) => { legs.current[i] = g }} position={[hx, -0.2, hz]}>
            <mesh position={[0, -0.28, 0]}><cylinderGeometry args={[0.07, 0.055, 0.56, 8]} /><meshStandardMaterial color={BROWN} /></mesh>
            <group ref={(g) => { lower.current[i] = g }} position={[0, -0.56, 0]}>
              <mesh position={[0, -0.25, 0]}><cylinderGeometry args={[0.05, 0.04, 0.5, 8]} /><meshStandardMaterial color="#6B4128" /></mesh>
              <mesh position={[0.03, -0.52, 0]}><boxGeometry args={[0.14, 0.07, 0.1]} /><meshStandardMaterial color="#2A1A12" /></mesh>
            </group>
          </group>
        ))}
        {/* collar and bells */}
        <mesh position={[0.62, 0.3, 0]} rotation={[0, 0, -0.35]}><torusGeometry args={[0.3, 0.035, 8, 20]} /><meshStandardMaterial color={RED} /></mesh>
        <mesh position={[0.7, 0.0, 0]}><sphereGeometry args={[0.06, 8, 8]} /><meshStandardMaterial color={GOLD} metalness={0.7} roughness={0.3} /></mesh>
      </group>
    </group>
  )
}

/** A thin cylinder between two points: used for the harness lines. */
function Rope({ a, b, color = GOLD, r = 0.025 }: { a: [number, number, number]; b: [number, number, number]; color?: string; r?: number }) {
  const { pos, quat, len } = useMemo(() => {
    const va = new Vector3(...a); const vb = new Vector3(...b)
    const dir = vb.clone().sub(va)
    return { pos: va.clone().add(vb).multiplyScalar(0.5), quat: new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), dir.clone().normalize()), len: dir.length() }
  }, [a, b])
  return <mesh position={pos} quaternion={quat}><cylinderGeometry args={[r, r, len, 6]} /><meshStandardMaterial color={color} roughness={0.5} metalness={0.4} /></mesh>
}

function Santa() {
  const arm = useRef<Group>(null)
  useFrame(({ clock }) => { if (arm.current) { const t = clock.elapsedTime; arm.current.rotation.z = 2.3 + Math.sin(t * 6) * 0.35; arm.current.rotation.x = Math.sin(t * 3) * 0.1 } })
  return (
    <group position={[-0.25, 0.55, 0]}>
      <mesh position={[0, 0.5, 0]} scale={[0.9, 1, 0.95]} castShadow><sphereGeometry args={[0.5, 18, 14]} /><meshStandardMaterial color={RED} roughness={0.8} /></mesh>
      <mesh position={[0, 0.42, 0]}><cylinderGeometry args={[0.52, 0.52, 0.09, 18]} /><meshStandardMaterial color="#1a1a1a" /></mesh>
      <mesh position={[0.02, 0.42, 0.5]}><boxGeometry args={[0.14, 0.12, 0.04]} /><meshStandardMaterial color={GOLD} metalness={0.8} roughness={0.3} /></mesh>
      <mesh position={[0, 1.18, 0]}><sphereGeometry args={[0.3, 18, 14]} /><meshStandardMaterial color="#F4C7A3" roughness={0.7} /></mesh>
      <mesh position={[0.1, 1.0, 0]} scale={[1, 1.1, 1.15]}><sphereGeometry args={[0.28, 16, 12]} /><meshStandardMaterial color="#fff" roughness={0.95} /></mesh>
      <mesh position={[0.29, 1.17, 0]}><sphereGeometry args={[0.05, 8, 8]} /><meshStandardMaterial color="#E58B8B" /></mesh>
      {[0.1, -0.1].map((z) => <mesh key={z} position={[0.26, 1.25, z]}><sphereGeometry args={[0.03, 8, 8]} /><meshStandardMaterial color="#222" /></mesh>)}
      <mesh position={[0.2, 1.31, 0]}><sphereGeometry args={[0.1, 8, 8]} /><meshStandardMaterial color="#fff" /></mesh>
      <mesh position={[-0.05, 1.56, 0]} rotation={[0, 0, 0.35]}><coneGeometry args={[0.3, 0.6, 16]} /><meshStandardMaterial color={RED} roughness={0.8} /></mesh>
      <mesh position={[0, 1.34, 0]}><torusGeometry args={[0.3, 0.07, 8, 20]} /><meshStandardMaterial color="#fff" roughness={0.95} /></mesh>
      <mesh position={[-0.28, 1.84, 0]}><sphereGeometry args={[0.09, 10, 10]} /><meshStandardMaterial color="#fff" /></mesh>
      {/* waving arm (far side) */}
      <group ref={arm} position={[0, 0.85, -0.45]}>
        <mesh position={[0, 0.28, 0]}><capsuleGeometry args={[0.1, 0.42, 6, 10]} /><meshStandardMaterial color={RED} /></mesh>
        <mesh position={[0, 0.62, 0]}><sphereGeometry args={[0.12, 10, 10]} /><meshStandardMaterial color="#fff" /></mesh>
      </group>
      {/* arm holding the reins */}
      <mesh position={[0.45, 0.62, 0.42]} rotation={[0, 0, -1.2]}><capsuleGeometry args={[0.1, 0.5, 6, 10]} /><meshStandardMaterial color={RED} /></mesh>
    </group>
  )
}

function Sleigh() {
  return (
    <group>
      <mesh position={[0, 0.1, 0]} castShadow><boxGeometry args={[2.7, 0.32, 1.25]} /><meshStandardMaterial color={RED} roughness={0.5} /></mesh>
      {[0.64, -0.64].map((z) => <mesh key={z} position={[0, 0.5, z]}><boxGeometry args={[2.5, 0.7, 0.12]} /><meshStandardMaterial color={RED} roughness={0.5} /></mesh>)}
      {[0.64, -0.64].map((z) => <mesh key={`t${z}`} position={[0, 0.88, z]}><boxGeometry args={[2.56, 0.07, 0.16]} /><meshStandardMaterial color={GOLD} metalness={0.8} roughness={0.3} /></mesh>)}
      <mesh position={[-1.3, 0.85, 0]}><boxGeometry args={[0.14, 1.1, 1.25]} /><meshStandardMaterial color={RED} roughness={0.5} /></mesh>
      <mesh position={[-1.3, 1.43, 0]}><boxGeometry args={[0.2, 0.08, 1.3]} /><meshStandardMaterial color={GOLD} metalness={0.8} roughness={0.3} /></mesh>
      {/* front curl */}
      <mesh position={[1.35, 0.55, 0]} rotation={[0, 0, Math.PI * 0.1]}><torusGeometry args={[0.45, 0.07, 10, 24, Math.PI * 1.1]} /><meshStandardMaterial color={GOLD} metalness={0.8} roughness={0.3} /></mesh>
      {/* runners with curled tips */}
      {[0.5, -0.5].map((z) => (
        <group key={z} position={[0, -0.35, z]}>
          <mesh><boxGeometry args={[3.1, 0.09, 0.1]} /><meshStandardMaterial color={GOLD} metalness={0.85} roughness={0.25} /></mesh>
          <mesh position={[1.55, 0.2, 0]} rotation={[0, 0, Math.PI * 0.05]}><torusGeometry args={[0.2, 0.045, 8, 14, Math.PI * 1.1]} /><meshStandardMaterial color={GOLD} metalness={0.85} roughness={0.25} /></mesh>
          {[-0.9, 0.9].map((x) => <mesh key={x} position={[x, 0.22, 0]}><cylinderGeometry args={[0.04, 0.04, 0.44, 8]} /><meshStandardMaterial color={GOLD} metalness={0.8} roughness={0.3} /></mesh>)}
        </group>
      ))}
      {/* sack and presents behind Santa */}
      <mesh position={[-0.95, 0.6, 0.1]} scale={[1, 1.1, 1]}><sphereGeometry args={[0.45, 14, 12]} /><meshStandardMaterial color="#8E6B3E" roughness={0.95} /></mesh>
      {([['#FF75A9', 0.9, 0.4], ['#69D8B2', 0.55, -0.3], ['#A88BFF', 0.3, 0.45]] as const).map(([c, x, z], i) => (
        <group key={c} position={[x, 0.42 + (i === 0 ? 0 : 0.0), z]}>
          <mesh><boxGeometry args={[0.38, 0.38, 0.38]} /><meshStandardMaterial color={c} /></mesh>
          <mesh><boxGeometry args={[0.4, 0.06, 0.4]} /><meshStandardMaterial color="#fff" /></mesh>
        </group>
      ))}
      <Santa />
    </group>
  )
}

/** Five reindeer (Rudolph leading) in staggered pairs, joined to the sleigh by gold harness lines. */
export const SleighTeam3D = forwardRef<Group>(function SleighTeam3D(_props, ref) {
  const rocking = useRef<Group>(null)
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    if (rocking.current) { rocking.current.position.y = Math.sin(t * 2.2) * 0.15; rocking.current.rotation.z = Math.sin(t * 1.6) * 0.045; rocking.current.rotation.x = Math.sin(t * 1.9) * 0.03 }
  })
  const front: [number, number, number] = [1.9, 0.3, 0]
  const rows: { x: number; zs: number[]; ph: number }[] = [
    { x: 4.6, zs: [0.62, -0.62], ph: 0 },
    { x: 7.4, zs: [0.62, -0.62], ph: 1.1 },
    { x: 10.6, zs: [0], ph: 2.2 },
  ]
  return (
    <group ref={ref}>
      <group ref={rocking}>
        <Sleigh />
        {rows.map((r) => r.zs.map((z, i) => (
          <Reindeer key={`${r.x}${z}`} x={r.x} z={z} phase={r.ph + i * 0.9} rudolph={r.x > 10} />
        )))}
        {/* harness: main traces along each side, then rope to every reindeer collar */}
        {[0.62, -0.62].map((z) => <Rope key={`m${z}`} a={[front[0], front[1], z * 0.6]} b={[4.6 + 0.65, 0.3, z]} />)}
        {[0.62, -0.62].map((z) => <Rope key={`n${z}`} a={[4.6 + 0.65, 0.3, z]} b={[7.4 + 0.65, 0.3, z]} />)}
        <Rope a={[7.4 + 0.65, 0.3, 0.62]} b={[10.6 + 0.65, 0.3, 0]} />
        <Rope a={[7.4 + 0.65, 0.3, -0.62]} b={[10.6 + 0.65, 0.3, 0]} />
        <Rope a={[front[0], 0.55, 0.4]} b={[-0.25 + 0.45 + 0.1, 1.1, 0.42]} color="#C62828" r={0.015} />
      </group>
    </group>
  )
})
