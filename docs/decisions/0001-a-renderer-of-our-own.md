# 1. A renderer of our own, on WebGPU

27 December 2026. Decided.

**The choice.** The universe is drawn by a renderer of our own. It speaks to the graphics chip through WebGPU, which every large browser on a computer now has. There is no Three.js, PlayCanvas or Babylon.js under it. How a thing looks is written in WGSL, the shader language that belongs to WebGPU.

## Why

**What people add has to last.** Years of forms will stand on whatever is chosen here. WGSL and WebGPU are web standards, and a page written for them keeps working. The shader language of Three.js belongs to that library, whose releases often break things, so every form would have to be moved again and again, or the version frozen.

**Forty orders of size need numbers that a scene library does not keep.** One picture may hold a street, and the next a galaxy. The engine keeps places in 64-bit numbers inside frames inside frames, puts the eye at the middle of every picture and turns depth round so that a pebble and a star are both sorted rightly. PlayCanvas keeps its matrices in 32-bit numbers, also in the page. In Three.js and Babylon.js it can be done beside the library, and then the library's scene is no longer what holds the world.

**Smoothness comes first, so nothing may stall behind our back.** The engine decides when a shader is built, how much is sent to the chip with each picture, and what gives way when time is short. A library does part of this by itself, out of sight.

**Most of what a library offers is not needed.** Scene trees, animation, physics and controls all assume that things are updated from one picture to the next. Here everything follows from the event.

## What was looked at

An [earlier trial](https://github.com/cottrellashley/context-space/blob/claude/project-thread-vlc1v1/docs/decisions/0011-a-block-core-of-our-own-and-three-js-to-draw-it.md) drew the same Rome in all three libraries. They drew equally fast, and the gain came from how the world was held. Its core had to reach inside Three.js to write a part of a buffer, and its shaders had to replace pieces of PlayCanvas's by name.

| | Three.js 0.188 | PlayCanvas 2.25 | Babylon.js 9.40 | Our own |
| --- | --- | --- | --- | --- |
| Language of a form | Its own (TSL) | GLSL or WGSL, inside its material | Its own, GLSL or WGSL | WGSL |
| Places on a whole Earth and beyond | Beside the library | Beside the library | Has a mode for large worlds | Built in |
| Breaks with new versions | Often | Seldom | Seldom | Only when the web does |
| Ready-made models, shadows, soft light | Many | Many, with an editor | Many | To be written |

## What it costs

Models, shadows, soft shade, smooth edges, bloom and tone have to be written once. They are well known, and each is one step that can be replaced by itself. Models are made ready beforehand by a tool, as in any large game, and not read in the browser.

## What would change it

If the renderer takes more care than the world it draws, the forms can move under a library with little loss, because they hold nothing but WGSL functions. The contract does not name the renderer anywhere.

## Sources

[WebGPU in the major browsers](https://web.dev/blog/webgpu-supported-major-browsers), [where each browser stands](https://github.com/gpuweb/gpuweb/wiki/implementation-status), [the cost of many meshes in Three.js](https://discourse.threejs.org/t/webgpurenderer-2x-slower-cpu-and-5-10x-slower-first-frame-than-webglrenderer-on-many-mesh-scenes-r183-same-on-both-backends/91904), [large worlds in Babylon.js](https://doc.babylonjs.com/features/featuresDeepDive/scene/large_world), and [the frames of OpenSpace](https://alexanderbock.github.io/papers/eurovis17-axelsson-dynamic_scene_graph.pdf), which show the universe the same way.
