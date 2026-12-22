import * as THREE from 'three'
import { randomStream, seed } from './score'

// The studio mesh is untextured. Use object-space projections so the weave
// stays pinned to the fabric even on the hinge and curved corners.
export function makeWeave() {
  const n = 256
  const data = new Uint8Array(n * n)
  const random = randomStream(seed)
  for (let i = 0; i < data.length; i++) {
    const x = i % n, y = Math.floor(i / n)
    const warp = (x + 2 * Math.floor(y / 2)) % 4 < 2
    const thread = (warp ? x : y) % 2
    data[i] = 40 + 119 * random() + 56 * thread
  }
  const map = new THREE.DataTexture(data, n, n, THREE.RedFormat)
  map.wrapS = map.wrapT = THREE.RepeatWrapping
  map.magFilter = THREE.LinearFilter
  map.minFilter = THREE.LinearMipmapLinearFilter
  map.generateMipmaps = true
  map.needsUpdate = true
  return map
}

const cloth = `
  uniform sampler2D weave;
  varying vec3 vLocal;
  varying vec3 vAxis;
  float threadPattern() {
    vec3 a = vAxis * vAxis;
    a *= a;
    a /= max(.01, a.x + a.y + a.z);
    vec3 uv = vLocal * .86;
    return dot(a, vec3(texture2D(weave,uv.zy).r, texture2D(weave,uv.xz).r, texture2D(weave,uv.xy).r)) - .5;
  }
  float softBox(vec2 p, vec2 center, vec2 halfSize, float radius, float softness) {
    vec2 q = abs(p-center)-halfSize+radius;
    float d = min(max(q.x,q.y),0.) + length(max(q,0.)) - radius;
    return 1.-smoothstep(-.01,softness,d);
  }
`

// Soft contact in the folds, modelled from the zipper, front pocket and
// buckle locations on the provided asset. The flap's shade tracks its lift.
const body = `
  uniform float lidLift;
  float occlusion(vec3 p) {
    vec2 xy = vec2(abs(p.x),p.y);
    float frontPanel = smoothstep(.34,.6,p.z) * (1.-smoothstep(.68,.75,p.z));
    float pocket = smoothstep(.78,.84,p.z);
    float shadow = .27 * softBox(xy,vec2(0.,1.01),vec2(.91,.66),.15,.115);
    shadow += (1. - lidLift) * (.34 * softBox(xy,vec2(0.,2.58),vec2(.955,.27),.105,.13)
      + .19 * softBox(xy,vec2(.6,2.37),vec2(.11,.26),.04,.08));
    float panel = 1. - shadow * frontPanel;
    float trim = .32 * softBox(xy,vec2(.0,1.012),vec2(.486,.225),.025,.045)
      + .3 * softBox(xy,vec2(.71,1.02),vec2(.057,.33),.02,.045)
      + .38 * softBox(xy,vec2(.0,1.46),vec2(.786,.04),.03,.04);
    return panel * (1.-trim*pocket) * mix(.76,1.,smoothstep(.16,1.,p.y));
  }
`

export function textile(material: THREE.MeshStandardMaterial, name: string, weave: THREE.Texture, lift: { value: number }) {
  const fabric = ['Poppy', 'Clay', 'Nylon', 'Webbing'].includes(material.name)
  if (!fabric) return
  const panel = name === 'Body_Poppy'
  const flap = name === 'Lid_Poppy'
  if (material.name === 'Poppy') material.color.set('#fa551c')
  material.customProgramCacheKey = () => panel ? 'panel' : flap ? 'flap' : 'weave'
  material.onBeforeCompile = shader => {
    shader.uniforms.weave = { value: weave }
    shader.uniforms.lidLift = lift
    shader.vertexShader = 'varying vec3 vLocal; varying vec3 vAxis;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n vLocal=position; vAxis=normal;')
    shader.fragmentShader = cloth + (panel ? body : '') + shader.fragmentShader.replace(
      '#include <opaque_fragment>', `
      float grain = threadPattern();
      outgoingLight *= 1. + grain * .34;
      ${panel ? 'outgoingLight *= occlusion(vLocal);' : ''}
      ${flap ? `
        outgoingLight *= 1.-.30*smoothstep(1.2,1.31,vLocal.z)*
          softBox(vec2(abs(vLocal.x),vLocal.y),vec2(.6,-.315),vec2(.087,.224),.014,.065);
      ` : ''}
      #include <opaque_fragment>`)
  }
}

export function xrayWindow(ghost: THREE.MeshStandardMaterial, scan: { value: number }) {
  // World coordinates keep a clear window in front of the contents while
  // retaining the silhouette, handle, straps and the fabric along the edge.
  ghost.customProgramCacheKey = () => 'xray'
  ghost.onBeforeCompile = shader => {
    shader.uniforms.scanAmount = scan
    shader.vertexShader = 'varying vec3 vBag;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n vBag=vec3(position.x, (modelMatrix * vec4(position,1.)).y, position.z);')
    shader.fragmentShader = 'varying vec3 vBag; uniform float scanAmount;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>', `
      float panel = (1.-smoothstep(.89,1.03,abs(vBag.x)))
         * smoothstep(.22,.49,vBag.y) * (1.-smoothstep(2.77,2.98,vBag.y));
      diffuseColor.a *= 1.-.98 * panel * scanAmount;
      #include <opaque_fragment>`)
  }
}

// A broad softbox streak across the brushed laptop lid.
export function aluminium(material: THREE.MeshStandardMaterial) {
  material.customProgramCacheKey = () => 'aluminium'
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 vAl;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\n vAl=position;')
    shader.fragmentShader = 'varying vec3 vAl;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>', `
      float angle = vAl.y - vAl.x * .8 - .61;
      outgoingLight *= .85 + .22 * vAl.y;
      outgoingLight += (.11 + .28 * exp(-angle*angle*1.42)) * vec3(.95, .98, 1.);
      #include <opaque_fragment>`)
  }
}

// Soft goods have small bevels split into flat faces in this GLB. Blend only
// adjacent normals at an identical vertex, keeping seams and hard angles sharp.
export function soften(geometry: THREE.BufferGeometry) {
  const copy = geometry.clone()
  const points = copy.getAttribute('position')
  const normals = geometry.getAttribute('normal')
  const target = copy.getAttribute('normal')
  const near = new Map<string, number[]>()
  for (let i = 0; i < points.count; i++) {
    const key = [points.getX(i), points.getY(i), points.getZ(i)].map(v => Math.round(v * 1e5)).join('/')
    const group = near.get(key)
    if (group) group.push(i)
    else near.set(key, [i])
  }
  const original = new THREE.Vector3(), neighbor = new THREE.Vector3(), blended = new THREE.Vector3()
  for (const group of near.values()) {
    if (group.length < 2) continue
    for (const i of group) {
      original.fromBufferAttribute(normals, i)
      blended.copy(original)
      for (const j of group) {
        if (i === j) continue
        neighbor.fromBufferAttribute(normals, j)
        if (original.dot(neighbor) > 0.84) blended.add(neighbor)
      }
      blended.normalize()
      target.setXYZ(i, blended.x, blended.y, blended.z)
    }
  }
  return copy
}

export function edgeLight(material: THREE.MeshStandardMaterial, pulse: { value: number }) {
  const applyFinish = material.onBeforeCompile.bind(material)
  const key = material.customProgramCacheKey()
  material.customProgramCacheKey = () => 'gear-' + key
  material.onBeforeCompile = (shader, gl) => {
    applyFinish(shader, gl)
    shader.uniforms.fitLight = pulse
    shader.fragmentShader = 'uniform float fitLight;\n' + shader.fragmentShader.replace(
      '#include <opaque_fragment>', `
      float rim = pow(1. - abs(normal.z), 2.25);
      outgoingLight += vec3(.72, 1., .035) * fitLight * (.022 + 2.2 * rim);
      #include <opaque_fragment>`)
  }
}
