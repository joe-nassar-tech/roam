import * as THREE from 'three'
import type { Layout, Point } from './layout'
import { items } from './packing'
import type { Item } from './packing'
import type { Pose } from './score'
import { lidRadians, orientations, slots } from './slots'
import { interior, packScale, shadow, surfaces } from './surfaces'

const { lerp, clamp, smoothstep } = THREE.MathUtils
const idlePitch = 0.202
const idleYaw = 0.305
const up = new THREE.Vector3(1, 0, 0)
const forward = new THREE.Vector3(0, 0, 1)

function rest(node: THREE.Object3D) {
  return { position: node.position.clone(), quaternion: node.quaternion.clone(), scale: node.scale.clone() }
}

function restore(node: THREE.Object3D, saved: ReturnType<typeof rest>) {
  node.position.copy(saved.position)
  node.quaternion.copy(saved.quaternion)
  node.scale.copy(saved.scale)
}

function named(source: THREE.Object3D, name: string) {
  const node = source.getObjectByName(name)
  if (!node) throw new Error('Missing model part ' + name)
  return node
}

function cameraAngle(pitch: number, yaw: number) {
  return new THREE.Quaternion().setFromEuler(new THREE.Euler(-pitch, yaw, 0, 'YXZ'))
}

function gearData(source: THREE.Object3D, item: Item) {
  const node = named(source, item)
  const saved = rest(node)
  const orientation = new THREE.Quaternion().setFromEuler(new THREE.Euler(...orientations[item], 'ZXY'))
  node.position.set(0, 0, 0)
  node.quaternion.identity()
  const local = new THREE.Box3().setFromObject(node, true)
  node.quaternion.copy(orientation)
  const bounds = new THREE.Box3().setFromObject(node, true)
  restore(node, saved)
  return {
    node, saved, orientation,
    center: bounds.getCenter(new THREE.Vector3()),
    size: bounds.getSize(new THREE.Vector3()),
    slotRotation: new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), item === 'Flask' ? 0.85 : 0),
    lift: 3.075 - local.min.y,
    shade: shadow(false),
    day: new THREE.Vector3(...slots.Day[item]),
    plus: new THREE.Vector3(...slots.Plus[item]),
  }
}

export function createRig(source: THREE.Group, camera: THREE.OrthographicCamera) {
  const model = source.clone(true)
  const pack = named(model, 'Pack')
  const body = named(pack, 'Body')
  const lid = named(pack, 'Lid')
  const zip = named(lid, 'ZipPull')
  const restPose = { pack: rest(pack), body: rest(body), lid: rest(lid), zip: rest(zip) }
  const gear = {
    Laptop: gearData(model, 'Laptop'),
    Flask: gearData(model, 'Flask'),
    Camera: gearData(model, 'Camera'),
    Headphones: gearData(model, 'Headphones'),
  }
  // Precisely bound the closed pack in camera space. Tray contents and any
  // offstage meshes have no effect on the framing.
  pack.quaternion.copy(cameraAngle(idlePitch, idleYaw).invert())
  const bounds = new THREE.Box3().setFromObject(pack, true)
  restore(pack, restPose.pack)
  const height = bounds.max.y - bounds.min.y
  const centerX = (bounds.max.x + bounds.min.x) / 2
  const skin = surfaces(pack, items.map(item => gear[item].node))
  const inside = interior()
  const ground = shadow(true)
  pack.add(inside.group)
  model.add(ground, ...items.map(item => gear[item].shade))

  const ray = new THREE.Raycaster()
  const temp = new THREE.Vector3()
  const start = new THREE.Vector3()
  const high = new THREE.Vector3()
  const slot = new THREE.Vector3()
  const projected = new THREE.Vector3()
  const startQuat = new THREE.Quaternion()
  const extraTurn = new THREE.Quaternion()
  const itemScale = new THREE.Vector3()
  let pixels = 1
  let ox = 0
  let oy = 0

  function screenPoint(x: number, y: number, depth: number, target: THREE.Vector3) {
    return target.set((x - ox) / pixels, (oy - y) / pixels, depth).applyQuaternion(camera.quaternion)
  }

  function apply(pose: Pose, l: Layout, anchor: Point) {
    const { bag, pointer } = pose
    const { width, height: viewHeight, cx, floor, unit } = l
    const straight = bag.scan
    const pitch = idlePitch + 0.347 * bag.view * (1 - straight) - 0.126 * straight
    const yaw = idleYaw - 0.134 * bag.view * (1 - straight) - 0.261 * straight
    const laptop = pose.gear.Laptop.travel
    const clearance = smoothstep(laptop, 0.14, 0.42) * (1 - smoothstep(laptop, 0.75, 0.92))
    const openView = Math.max(bag.view, smoothstep(bag.open, 0.06, 0.82) * 0.965)
    const focused = openView * (1 - straight * 0.06 + clearance * (0.135 + straight * 0.32))
    const reveal = l.reel ? bag.reveal : 0
    pixels = l.packHeight / height * (1 - 0.249 * focused) * (1 + 0.34 * reveal)
    ox = cx - centerX * pixels * (1 - straight)
    oy = floor + bounds.min.y * pixels - bag.view * 0.026 * l.packHeight + straight * 0.018 * l.packHeight
    oy += 120 * unit * reveal
    camera.left = -ox / pixels
    camera.right = (width - ox) / pixels
    camera.top = oy / pixels
    camera.bottom = (oy - viewHeight) / pixels
    camera.quaternion.copy(cameraAngle(pitch, yaw))
    camera.position.set(0, 0, 16).applyQuaternion(camera.quaternion)
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld()

    pack.scale.copy(restPose.pack.scale).multiply(temp.set(...packScale(bag.plus, bag.pressure)))
    // The front strap projects beyond the hinge as it rotates. Give the
    // tall laptop extra clearance until its top edge is past the buckles.
    const angle = lidRadians - 0.21 * clearance
    lid.quaternion.copy(restPose.lid.quaternion).multiply(extraTurn.setFromAxisAngle(up, angle * bag.open))
    zip.quaternion.copy(restPose.zip.quaternion).multiply(extraTurn.setFromAxisAngle(forward, bag.zip * 0.49 + bag.open * 0.19))
    skin.update(bag.scan, bag.glow, bag.open)
    inside.update(bag.scan, bag.plus, bag.seam, bag.glow)
    ground.quaternion.copy(camera.quaternion)
    ground.scale.set(4.95 * pack.scale.x, 0.96 + pitch * 1.46, 1)
    ground.position.set(0.05, -pitch * 0.26, -4).applyQuaternion(camera.quaternion)
    ground.material.uniforms.tilt.value = yaw * 0.72
    ground.material.uniforms.strength.value = 0.93 - straight * 0.48

    anchor.x = pointer.x * unit
    anchor.y = pointer.y * unit
    for (const id of items) {
      const { node, center, size, lift, orientation, slotRotation, day, plus, shade } = gear[id]
      const home = l.homes[id]
      const track = pose.gear[id]
      const { travel, drag, pop, hover } = track
      const a = travel / 0.43
      const rising = Math.min(a, 1)
      const turn = smoothstep(travel, 0.23, 0.54)
      const down = clamp((travel - 0.57) / 0.43, 0, 1)
      const homeHeight = home.height * (1 + hover * 0.052)
      const homeScale = homeHeight / (size.y * pixels)
      const draggingScale = l.mobile ? Math.min(homeScale * 1.43, 1.02) : homeScale * 1.055
      const initialScale = lerp(homeScale, draggingScale, drag)
      itemScale.setScalar(lerp(initialScale, 1, smoothstep(travel, 0, 0.48)))
      node.scale.copy(itemScale)
      const x = lerp(home.x, track.x, drag)
      const y = lerp(home.y - 6 * unit * hover, track.y - (l.mobile ? 24 : 5) * unit, drag)
      screenPoint(x, y, 3.53 + drag, start)
      start.sub(temp.copy(center).multiplyScalar(initialScale).applyQuaternion(camera.quaternion))
      slot.copy(day).lerp(plus, bag.plus)
      high.copy(slot)
      high.y = lift
      high.z = lerp(Math.max(0.1, slot.z), slot.z, smoothstep(travel, 0.43, 0.57))
      if (travel < 0.43) {
        // Climb in front of the pack before crossing its lip.
        node.position.copy(start).lerp(high, rising)
        node.position.y = lerp(start.y, lift, 1 - Math.pow(1 - Math.min(1, rising * 1.22), 2))
        node.position.z = lerp(start.z, high.z, smoothstep(rising, 0.50, 1))
        node.position.y += Math.sin(rising * Math.PI) * 0.115
      } else {
        node.position.copy(high).lerp(slot, down)
      }
      startQuat.copy(camera.quaternion).multiply(orientation)
      node.quaternion.copy(startQuat).slerp(slotRotation, turn)
      const sign = home.x < cx ? -1 : 1
      node.quaternion.multiply(extraTurn.setFromAxisAngle(forward,
        sign * (track.twist * Math.sin(Math.PI * rising) + pop * 0.73 + hover * 0.038)))
      // The rejected item clears the mouth before tumbling toward the lens.
      const toss = pop * smoothstep(0.67 - travel, 0, 0.22)
      node.position.z += toss * 1.17
      node.position.y += toss * 1.05
      node.position.x += toss * 1.25 * sign
      // A local light pool follows each raised display object and fades out on lift.
      shade.visible = travel < 0.2 && drag < 0.97
      if (shade.visible) {
        const wide = home.height * size.x / size.y
        const h = Math.max(9 * unit, home.height * 0.19)
        const drop = id === 'Laptop' && !l.mobile ? 10 : 5
        screenPoint(home.x + 5 * unit, home.y + home.height / 2 + drop * unit, -4, shade.position)
        shade.scale.set((wide * 1.55 + home.height * 0.18) / pixels, h / pixels, 1)
        shade.quaternion.copy(camera.quaternion)
        shade.material.uniforms.strength.value = (1 - smoothstep(travel, 0, 0.2)) *
          (1 - drag) * (1 - 0.4 * hover) * (id === 'Laptop' ? 0.57 : 0.83)
      }

      if (track.follow > 0) {
        projected.copy(node.position).project(camera)
        const grab = id === 'Flask' ? 7 : 16
        anchor.x = lerp(anchor.x, (1 + projected.x) * width / 2 + grab * unit, track.follow)
        anchor.y = lerp(anchor.y, (1 - projected.y) * viewHeight / 2 + 10 * unit, track.follow)
      }
    }
    model.updateMatrixWorld(true)
  }

  function pick(p: Point, l: Layout, packed: readonly Item[]) {
    ray.setFromCamera(new THREE.Vector2(p.x / l.width * 2 - 1, 1 - p.y / l.height * 2), camera)
    const hits = ray.intersectObjects(packed.map(item => gear[item].node), true)
    for (const hit of hits) {
      const name = hit.object.parent?.name as Item
      if (packed.includes(name)) return name
    }
    return null
  }
  function dispose() {
    for (const id of items) restore(gear[id].node, gear[id].saved)
    for (const [key, node] of Object.entries({ pack, body, lid, zip })) restore(node, restPose[key as keyof typeof restPose])
    for (const shade of [ground, ...items.map(id => gear[id].shade)]) {
      shade.material.dispose()
      shade.geometry.dispose()
    }
    inside.dispose()
    skin.dispose()
  }
  return { model, apply, pick, dispose }
}
