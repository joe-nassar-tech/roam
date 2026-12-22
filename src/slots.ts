import type { Item, Size } from './packing'

// Slot centers, in model units relative to the bottom of the pack.
// Contents are siblings of Pack so their physical dimensions never scale with it.
export const slots: Record<Size, Record<Item, [number, number, number]>> = {
  Day: {
    Laptop: [-0.02, 1.61, -0.33],
    Flask: [0.639, 1.43, 0.095],
    Camera: [-0.26, 1.32, -0.015],
    Headphones: [-0.26, 1.27, 0.105],
  },
  Plus: {
    Laptop: [-0.14, 1.64, -0.48],
    Flask: [0.79, 1.44, 0.21],
    Camera: [-0.33, 0.79, -0.20],
    Headphones: [-0.33, 1.68, 0.39],
  },
}
export const sizeGain = { x: 0.235, z: 0.32 }
export const lidRadians = -Math.PI * 107 / 180
export const orientations: Record<Item, [number, number, number]> = {
  Laptop: [0.19, -0.52, 0.295],
  Flask: [0.17, -0.12, -0.21],
  Camera: [0.24, -0.36, -0.12],
  Headphones: [0.12, -0.49, 0.16],
}
