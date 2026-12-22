import { readFileSync } from 'node:fs'
import { beforeAll, afterAll, it, expect, vi } from 'vitest'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshBVH } from 'three-mesh-bvh'
import * as THREE from 'three'
import { layout } from '../src/layout'
import { items } from '../src/packing'
import { duration, extract, insert, lid, makeTake, opening, rejectItem, Score } from '../src/score'
import { createRig } from '../src/rig'
import type { Pose } from '../src/score'

const frame = layout(1080, 1920, true)
const camera = new THREE.OrthographicCamera()
let rig: ReturnType<typeof createRig>
let original: THREE.Group
const bounds = new Map<THREE.Mesh, { tree: MeshBVH; box: THREE.Box3 }>()
const groups = new Map<string, THREE.Mesh[]>()
const relative = new THREE.Matrix4()

beforeAll(async () => {
  const file = readFileSync('public/models/02-roam.glb')
  original = (await new GLTFLoader().parseAsync(Uint8Array.from(file).buffer, '')).scene
  // Only the dashed overlay uses 2D canvas. Exercise all real geometry in Node.
  vi.stubGlobal('document', { createElement: () => ({
    getContext: () => new Proxy({}, { get: () => () => undefined }),
  }) })
  rig = createRig(original, camera)
  vi.unstubAllGlobals()
  for (const name of [...items, 'Body', 'Lid']) {
    const meshes: THREE.Mesh[] = []
    rig.model.getObjectByName(name)!.traverse(node => {
      if (!(node instanceof THREE.Mesh)) return
      meshes.push(node)
      bounds.set(node, { tree: new MeshBVH(node.geometry.clone()), box: new THREE.Box3() })
    })
    groups.set(name, meshes)
  }
})
afterAll(() => rig.dispose())

function update(pose: Pose, viewport = frame) {
  rig.apply(pose, viewport, { x: 0, y: 0 })
  for (const [node, record] of bounds) {
    record.box.copy(record.tree.geometry.boundingBox!).applyMatrix4(node.matrixWorld)
  }
}

function conflict(first: string, second: string) {
  for (const a of groups.get(first)!) {
    const ga = bounds.get(a)!
    for (const b of groups.get(second)!) {
      const gb = bounds.get(b)!
      if (!ga.box.intersectsBox(gb.box)) continue
      relative.copy(a.matrixWorld).invert().multiply(b.matrixWorld)
      if (ga.tree.bvhcast(gb.tree, relative, {
        intersectsTriangles: (left, right) => left.intersectsTriangle(right),
      })) return a.name + ' / ' + b.name
    }
  }
}

it('keeps the supplied hierarchy and restores opaque materials, hinge and exact home transforms', () => {
  const source = original.getObjectByName('Pack')!
  const pack = rig.model.getObjectByName('Pack')!
  expect(pack.getObjectByName('Lid')!.position.y).toBeCloseTo(2.863)
  expect(pack.getObjectByName('ZipPull')!.parent?.name).toBe('Lid')
  const originalMat = (source.getObjectByName('Body_Poppy') as THREE.Mesh).material
  const main = rig.model.getObjectByName('Body_Poppy') as THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>
  const opaque = main.material
  expect(opaque).not.toBe(originalMat)
  const pose = opening()
  update(pose)
  const snapshot = () => Array.from(bounds.keys(), node => node.matrixWorld.toArray())
  const before = snapshot()
  const s = makeTake(pose)
  s.tl.time(8.22, true)
  update(pose)
  expect(main.material.transparent).toBe(true)
  expect(main.material.depthWrite).toBe(false)
  for (const item of items) {
    const node = groups.get(item)![0]
    expect((node.material as THREE.Material).transparent).toBe(false)
    expect(node.parent!.scale.toArray()).toEqual([1, 1, 1])
  }
  s.tl.time(duration, true)
  update(pose)
  expect(main.material).toBe(opaque)
  expect(snapshot()).toEqual(before)
  s.stop()
})

it('checks model triangle intersections during the recorded take', () => {
  const s = makeTake(opening())
  const hits: Record<string, number[]> = {}
  const names = [...items, 'Lid', 'Body']
  for (let f = 0; f <= duration * 60; f++) {
    s.tl.time(f / 60, true)
    update(s.pose)
    for (const [i, item] of items.entries()) {
      for (const check of names.slice(i + 1)) {
        const key = conflict(item, check)
        if (key) (hits[key] ??= []).push(f)
      }
    }
  }
  s.stop()
  const summary = Object.fromEntries(Object.entries(hits).map(([name, frames]) => [name, frames.filter((f, i) =>
    f !== frames[i-1] + 1 || f !== frames[i+1] - 1).map(f => +(f / 60).toFixed(3))]))
  expect(summary).toEqual({})
}, 30000)

it('clears the rim and other gear in both directions for any bay order', () => {
  const conflicts = new Map<string, Set<string>>()
  function log(label: string, issue: string) {
    if (!conflicts.has(label)) conflicts.set(label, new Set())
    conflicts.get(label)!.add(issue)
  }
  const names = [...items, 'Lid', 'Body']
  for (const plus of [0, 1]) {
    for (const scan of [0, 1]) {
      for (const item of items) {
        for (const method of ['pack', 'remove', 'reject']) {
          if (method === 'reject' && (plus || item === 'Laptop' || item === 'Flask')) continue
          const s = new Score(opening())
          const { gear, bag } = s.pose
          bag.scan = scan
          bag.plus = plus
          for (const id of items) gear[id].travel = 1
          if (method !== 'remove') gear[item].travel = 0
          if (!plus && method !== 'reject') {
            if (item === 'Headphones') gear.Camera.travel = 0
            else gear.Headphones.travel = 0
          }
          if (method === 'remove') {
            lid(s, 0, true, 0.43)
            extract(s, item, 0.19, 1.02)
            lid(s, 0.85, false, 0.41)
          } else {
            lid(s, 0, true, 0.49)
            insert(s, item, 0.02, 1.06, method === 'reject')
            if (method === 'reject') rejectItem(s, item, 1.08)
            lid(s, 1.08 + (method === 'reject' ? 0.83 : 0.1), false, 0.42)
          }
          for (const l of [layout(1440, 900, false), layout(390, 844, false)]) {
            for (let t = 0; t <= s.tl.duration(); t += 1 / 30) {
              s.tl.time(t, true)
              update(s.pose, l)
              for (const other of names) {
                if (item === other) continue
                const key = conflict(item, other)
                if (key) log(l.width + ' ' + (plus ? 'Plus ' : 'Day ') + method + ' ' + item,
                  key + (scan ? ' in scan' : ''))
              }
            }
          }
          s.stop()
        }
      }
    }
  }
  expect(Object.fromEntries(conflicts)).toEqual({})
}, 45000)

it('keeps the product below the headline and within the safe area', () => {
  const pt = new THREE.Vector3()
  function extents(names: string[], width: number, height: number) {
    const range = new THREE.Box2()
    for (const id of names) {
      for (const mesh of groups.get(id)!) {
        const arr = mesh.geometry.attributes.position
        const toClip = new THREE.Matrix4().multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse).multiply(mesh.matrixWorld)
        for (let i = 0; i < arr.count; i++) {
          pt.fromBufferAttribute(arr, i).applyMatrix4(toClip)
          const x = (1 + pt.x) * width / 2, y = (1 - pt.y) * height / 2
          range.min.x = Math.min(range.min.x, x)
          range.min.y = Math.min(range.min.y, y)
          range.max.x = Math.max(range.max.x, x)
          range.max.y = Math.max(range.max.y, y)
        }
      }
    }
    return range
  }
  const s = makeTake(opening())
  const failures: Record<string, number> = {}
  for (const l of [frame, layout(1440, 900, false), layout(390, 844, false)]) {
    const endTitle = l.headline + 1.05 * l.titleSize + (l.reel ? 0 : l.unit * (l.mobile ? 29 : 37))
    for (let t = 0; t < duration; t += 1 / 30) {
      s.tl.time(t, true)
      update(s.pose, l)
      const actual = extents([...items, 'Lid', 'Body'], l.width, l.height)
      function test(key: string, px: number) {
        const label = l.width + ' ' + key + ' ' + t.toFixed(1)
        if (px < 0) failures[label] = Math.min(failures[label] ?? 0, Math.floor(px))
      }
      test('left', actual.min.x)
      test('top', actual.min.y - endTitle)
      if (actual.min.y < endTitle) {
        for (const id of [...items, 'Lid', 'Body']) {
          const top = extents([id], l.width, l.height).min.y
          test(id, top - endTitle)
        }
      }
      test('right', l.width * (l.reel ? .88 : 1) - actual.max.x)
      test('bottom', l.height * (l.reel ? .82 : 1) - actual.max.y)
    }
  }
  s.stop()
  expect(failures).toEqual({})
})
