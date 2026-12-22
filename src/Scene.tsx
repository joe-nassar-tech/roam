import { Component, Suspense, useLayoutEffect, useMemo } from 'react'
import type { ReactNode } from 'react'
import { Canvas, useThree } from '@react-three/fiber'
import { useGLTF } from '@react-three/drei'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { createRig } from './rig'
import { opening } from './score'
import type { Studio } from './studio'

const modelUrl = '/models/02-roam.glb'

function Model({ studio }: { studio: Studio }) {
  // This GLB is uncompressed. No CDN decoders or environment maps are needed.
  const { scene: source } = useGLTF(modelUrl, false, false)
  const { camera, scene, gl, invalidate } = useThree()
  const rig = useMemo(() => createRig(source, camera as THREE.OrthographicCamera), [source, camera])

  useLayoutEffect(() => {
    const room = new RoomEnvironment()
    const generator = new THREE.PMREMGenerator(gl)
    const env = generator.fromScene(room, 0.04, 0.1, 85, { size: 128 })
    scene.environment = env.texture
    scene.environmentIntensity = 0.71
    room.dispose()
    generator.dispose()
    let active = true

    const draw = () => {
      rig.apply(studio.pose, studio.layout, studio.anchor)
      invalidate()
    }
    const lost = () => {
      if (active) studio.ready(true)
    }
    gl.domElement.addEventListener('webglcontextlost', lost)
    studio.renderer = {
      draw,
      pick: point => rig.pick(point, studio.layout, studio.snapshot().load.packed),
      stats: () => ({
        ...gl.info.memory, calls: gl.info.render.calls, programs: gl.info.programs?.length,
        transforms: rig.model.children.map(node => ({
          name: node.name, position: node.position.toArray(), quaternion: node.quaternion.toArray(), scale: node.scale.toArray(),
        })),
      }),
    }
    async function warm() {
      const preview = opening()
      preview.bag.scan = preview.bag.seam = 1
      rig.apply(preview, studio.layout, studio.anchor)
      const compile = () => gl.extensions.has('KHR_parallel_shader_compile') ?
        gl.compileAsync(scene, camera) : gl.compile(scene, camera)
      await compile()
      if (!active) return
      gl.render(scene, camera)
      draw()
      await Promise.all([compile(), document.fonts.ready])
      if (!active) return
      draw()
      gl.render(scene, camera)
      studio.ready()
      studio.refresh()
    }
    void warm().catch(lost)
    return () => {
      active = false
      studio.renderer = undefined
      gl.domElement.removeEventListener('webglcontextlost', lost)
      scene.environment = null
      env.dispose()
      rig.dispose()
    }
  }, [camera, gl, invalidate, rig, scene, studio])

  return <primitive object={rig.model} dispose={null} />
}

class GraphicsBoundary extends Component<{ studio: Studio; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() { return { failed: true } }
  componentDidCatch() { this.props.studio.ready(true) }
  render() { return this.state.failed ? null : this.props.children }
}

function canRender() {
  try {
    const canvas = document.createElement('canvas')
    const context = canvas.getContext('webgl2')
    context?.getExtension('WEBGL_lose_context')?.loseContext()
    return !!context
  } catch { return false }
}

export default function Scene({ studio }: { studio: Studio }) {
  const supported = useMemo(canRender, [])
  useLayoutEffect(() => {
    if (!supported) studio.ready(true)
  }, [studio, supported])
  if (!supported) return null
  return (
    <GraphicsBoundary studio={studio}>
      <Canvas
        orthographic
        frameloop="demand"
        dpr={[1, studio.reel ? 2 : 1.65]}
        gl={{ alpha: true, antialias: true, powerPreference: 'high-performance', toneMapping: THREE.NeutralToneMapping }}
        camera={{ manual: true, near: 0.1, far: 64, position: [0, 0, 16] }}
        shadows={{ type: THREE.PCFShadowMap }}
        style={{ pointerEvents: 'none' }}
      >
        <hemisphereLight args={['#eef6ff', '#ffebe0', 0.65]} />
        <directionalLight
          position={[-4, 7, 5]} color="#fff6e9" intensity={2.12}
          castShadow shadow-mapSize={[1024, 1024]} shadow-normalBias={0.012}
          shadow-bias={-0.00022} shadow-radius={3.5}
          shadow-camera-top={5} shadow-camera-bottom={-2} shadow-camera-left={-4}
          shadow-camera-right={4} shadow-camera-near={0.1} shadow-camera-far={24}
        />
        <directionalLight position={[3, 4, -4]} color="#e4f2ff" intensity={1.73} />
        <directionalLight position={[5, 1, 3]} color="#e2ecff" intensity={0.47} />
        <Suspense fallback={null}><Model studio={studio} /></Suspense>
      </Canvas>
    </GraphicsBoundary>
  )
}
