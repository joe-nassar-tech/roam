# ROAM · Will it fit?

Pack a 3D trail bag in your browser. Drag a laptop, flask, camera and headphones into the bag, switch on X-ray and see where each item lands. The Day pack has one shared pocket for the camera and headphones. Try packing both to see the bounce, then choose **Try Plus** to make room.

## Requirements

| Tool | Tested version | Purpose |
| --- | --- | --- |
| Git | 2.53.0 | Clone the repository. A GitHub ZIP download also works. |
| [Node.js](https://nodejs.org/) | 22.24.0 | Run the development server and build tools. |
| [pnpm](https://pnpm.io/installation) | 12.29.0 | Install the locked dependencies and run project commands. |
| Browser with WebGL 2 | Chrome 159 | Display the interactive model. Enable hardware acceleration for smoother motion. |

Use the listed Node.js and pnpm versions to reproduce the tested setup. The 3D model, poster and font dependencies are included in the project or installed by pnpm. No modeling software, backend, API keys or accounts are required.

## Quick start

Install Git, Node.js and pnpm, then run these commands in a terminal.

```sh
git clone https://github.com/joe-nassar-tech/roam.git
cd roam
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:5173](http://localhost:5173/) in your browser. Keep the terminal open while you use the site. Press Ctrl+C to stop the server. If port 5173 is busy, run `pnpm dev --port 5174` and open the URL printed in your terminal.

## Explore the demo

- Drag an item into the highlighted opening or tap it. Keyboard users can focus an item and press Enter or Space.
- Turn on **X-ray** and select a packed item to remove it. Remove the camera or headphones before switching from Plus back to Day.
- Press **M** to toggle audio. **Escape** closes an open dialog or resets the pack.
- The creator panel opens by default. On smaller screens the contact links appear below the store. Close or reopen the panel without losing your packing list.
- To see the automatic browser animation, open [the portrait demo](http://localhost:5173/?reel=true) and press **R** or tap the stage. Space replays it and **F** toggles fullscreen.

The packing dimensions are illustrative. The cart stores demo items in your browser. Checkout sends no order and takes no payment. If WebGL 2 is unavailable, the store offers a static poster and accessible packing controls.

## Development

| Command | Purpose |
| --- | --- |
| `pnpm typecheck` | Check TypeScript. |
| `pnpm test` | Test packing rules, geometry and animation. |
| `pnpm build` | Type-check and build the static site into `dist/`. |
| `pnpm preview` | Serve the build at [localhost:4173](http://localhost:4173/). |
| `pnpm exec playwright install chromium` | Install the matching browser for the optional browser tests. |
| `pnpm test:browser` | Run the desktop, touch and accessibility tests. The suite starts or reuses the local server on port 5173. |

The project uses React 19.2.9, TypeScript 5.9.3, Vite 7.3.8, Three.js 0.182.0, React Three Fiber 9.5.0, Drei 10.7.9 and GSAP 3.15.1. The lockfile pins the dependency versions.

## Where to start reading

- `src/packing.ts` defines capacity rules, prices and the cart.
- `src/score.ts` drives the motion. Look for `rejectItem` to see how the headphones bounce out.
- `src/rig.ts` and `src/slots.ts` position the backpack, lid and accessories from `public/models/02-roam.glb`.
- `src/Scene.tsx` and `src/surfaces.ts` handle lighting, materials and X-ray.
- `src/Signature.tsx` contains the creator panel and contact links.

## Designed and coded by Joe Nassar

[Website](https://joenassar.info) · [GitHub @joe-nassar-tech](https://github.com/joe-nassar-tech) · [Instagram @joe.nassar.404](https://www.instagram.com/joe.nassar.404/)
