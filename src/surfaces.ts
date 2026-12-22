import * as THREE from 'three'
import { sizeGain } from './slots'
import { aluminium, edgeLight, makeWeave, soften, textile, xrayWindow } from './finish'

function rounded(w: number, h: number, r: number) {
  const x = w / 2, y = h / 2
  const path = new THREE.Shape()
  path.moveTo(-x + r, -y)
  path.lineTo(x - r, -y)
  path.quadraticCurveTo(x, -y, x, -y + r)
  path.lineTo(x, y - r)
  path.quadraticCurveTo(x, y, x - r, y)
  path.lineTo(-x + r, y)
  path.quadraticCurveTo(-x, y, -x, y - r)
  path.lineTo(-x, -y + r)
  path.quadraticCurveTo(-x, -y, -x + r, -y)
  return path
}

export function makeSeam() {
  const shape = rounded(2.097, 1.312, 0.355)
  shape.holes.push(rounded(1.987, 1.202, 0.302))
  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshBasicMaterial({
    color: '#ebff24', toneMapped: false, transparent: true, depthWrite: false,
    side: THREE.DoubleSide, forceSinglePass: true,
  }))
  mesh.position.y = 2.913
  mesh.rotation.x = -Math.PI / 2
  mesh.renderOrder = 7
  return mesh
}

export function interior() {
  const back = new THREE.Mesh(new THREE.ShapeGeometry(rounded(1.97, 2.52, 0.17)),
    new THREE.MeshBasicMaterial({ color: '#182c38', transparent: true, depthWrite: false, toneMapped: false }))
  back.position.set(0, 1.58, -0.565)
  back.renderOrder = 1

  function stitching(plus: boolean) {
    const canvas = document.createElement('canvas')
    canvas.width = 768
    canvas.height = 1024
    const ctx = canvas.getContext('2d')!
    ctx.scale(384, 384)
    ctx.translate(1, 2.915)
    ctx.scale(1, -1)
    ctx.lineCap = 'round'
    ctx.shadowColor = '#203243ac'
    ctx.shadowBlur = 8
    ctx.lineWidth = 0.013
    ctx.strokeStyle = '#fffef0'
    ctx.setLineDash([0.037, 0.047])
    ctx.beginPath()
    ctx.roundRect(-0.96, 0.36, 1.92, 2.43, 0.12)
    ctx.stroke()
    ctx.lineWidth = 0.016
    ctx.strokeStyle = '#ebff78'
    ctx.setLineDash([0.048, 0.052])
    for (const [x, y, w, h] of plus ?
      [[-0.867, 0.44, 1.156, 0.716], [-0.867, 1.19, 1.156, 1.25], [0.365, 0.44, 0.532, 2]] :
      [[-0.924, 0.49, 1.263, 1.99], [0.376, 0.49, 0.557, 1.99]]) {
      ctx.beginPath()
      ctx.roundRect(x, y, w, h, 0.088)
      ctx.stroke()
    }
    const texture = new THREE.CanvasTexture(canvas)
    texture.colorSpace = THREE.SRGBColorSpace
    const front = new THREE.Mesh(new THREE.PlaneGeometry(2, 8 / 3), new THREE.MeshBasicMaterial({
      map: texture, transparent: true, depthWrite: false, depthTest: false, toneMapped: false,
    }))
    front.position.set(0, 1.582, 0.575)
    front.renderOrder = 6
    return front
  }
  const lit = new THREE.Color('#54703c')
  const day = stitching(false)
  const plus = stitching(true)
  const seam = makeSeam()
  const group = new THREE.Group()
  group.add(back, day, plus, seam)
  return {
    group,
    update(scan: number, amount: number, highlight: number, glow: number) {
      group.visible = scan > 0 || highlight > 0
      seam.visible = highlight > 0
      seam.material.opacity = highlight
      back.visible = day.visible = plus.visible = scan > 0
      back.material.opacity = scan * 0.96
      const fraction = THREE.MathUtils.clamp(amount, 0, 1)
      day.material.opacity = scan * (1 - fraction)
      plus.material.opacity = scan * fraction
      back.material.color.set('#182c38').lerp(lit, glow * 0.49)
    },
    dispose() {
      for (const mesh of [back, day, plus, seam]) {
        mesh.geometry.dispose()
        mesh.material.map?.dispose()
        mesh.material.dispose()
      }
    },
  }
}

// A contact lobe and a much wider penumbra give the seamless cyclorama
// a soft grounding shadow without an additional framebuffer blur pass.
export function shadow(pack: boolean) {
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { strength: { value: 1 }, tilt: { value: 0 } },
    vertexShader: `
      varying vec2 vP;
      void main() {
        vP = uv * 2. - 1.;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      varying vec2 vP;
      uniform float strength;
      uniform float tilt;
      void main() {
        vec2 p = vP;
        p.y += tilt * p.x;
        float a;
        ${pack ? `
          vec2 c = vec2(max(abs(p.x) - 0.22, 0.) * 1.52, p.y - 0.075);
          vec2 b = p - vec2(0.07, 0.07);
          a = 0.42 * exp(-24.0 * dot(c,c)) + 0.29 * exp(-5.9 * dot(b,b));
        ` : `
          a = 0.25 * exp(-4.9 * dot(p,p));
        `}
        gl_FragColor = vec4(0.105, 0.17, 0.235, a * strength);
      }`,
  })
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(), material)
  mesh.renderOrder = -3
  return mesh
}

export function packScale(plus: number, pressure: number) {
  return [
    (1 + plus * sizeGain.x) * (1 + pressure * (pressure < 0 ? 0.018 : 0.043)),
    1 - pressure * 0.027,
    (1 + plus * sizeGain.z) * (1 + pressure * (pressure < 0 ? 0.025 : 0.057)),
  ] as const
}

/** Preserve all GLTF geometry and the loader cache. Only work on local copies. */
export function surfaces(pack: THREE.Object3D, props: THREE.Object3D[]) {
  type Surface = THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
  const shell: Array<{ mesh: Surface; solid: THREE.MeshStandardMaterial; ghost: THREE.MeshStandardMaterial; opacity: number }> = []
  const objects: THREE.MeshStandardMaterial[] = []
  const rounded: THREE.BufferGeometry[] = []
  const pulse = { value: 0 }
  const weave = makeWeave()
  const lift = { value: 0 }
  const scanAmount = { value: 0 }
  for (const part of [pack, ...props]) {
    part.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return
      const mesh = node as Surface
      const solid = mesh.material = mesh.material.clone()
      mesh.receiveShadow = mesh.castShadow = true
      if (['Poppy', 'Clay', 'Webbing', 'Nylon', 'Alloy', 'Onyx'].includes(solid.name)) {
        mesh.geometry = soften(mesh.geometry)
        rounded.push(mesh.geometry)
      }
      if (part === pack) {
        const ghost = solid.clone()
        ghost.transparent = true
        ghost.side = THREE.FrontSide
        ghost.depthWrite = false
        xrayWindow(ghost, scanAmount)
        textile(solid, mesh.name, weave, lift)
        const opacity = solid.name === 'Poppy' ? 0.26 : solid.name === 'Nylon' ? 0.23 : 0.14
        shell.push({ mesh, solid, ghost, opacity })
        mesh.renderOrder = 3
      } else {
        if (mesh.name === 'Laptop_Alloy') aluminium(solid)
        edgeLight(solid, pulse)
        objects.push(solid)
      }
    })
  }

  return {
    update(scan: number, glow: number, open: number) {
      lift.value = Math.min(1, open * 4)
      scanAmount.value = scan
      for (const part of shell) {
        const { mesh, solid, ghost, opacity } = part
        if (scan === 0) {
          mesh.material = solid
          mesh.castShadow = true
        } else {
          mesh.material = ghost
          mesh.castShadow = scan < 0.3
          ghost.opacity = 1 - (1 - opacity) * scan
        }
      }
      pulse.value = glow
    },
    dispose() {
      for (const { mesh, solid, ghost } of shell) {
        mesh.material = solid
        solid.dispose()
        ghost.dispose()
      }
      for (const geo of rounded) geo.dispose()
      weave.dispose()
      for (const m of objects) m.dispose()
    },
  }
}
