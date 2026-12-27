# Getting models and pictures ready

These two commands do the slow work beforehand, so that the browser only has to copy the bytes to the graphics chip.

## Models

```sh
node tools/cook/mesh.ts helmet.glb helmet.mesh
```

It reads `.glb`, `.gltf` and `.obj`. All the parts of a model become one mesh in its true size, with z up. After that come coarser and coarser grades, each with about half the faces of the one before, down to about a hundred, or as far as the shape allows. It prints what it made:

```
       faces     corners  error in m
       15452       14351           0
        7726        8138     0.00616
        3862        4649      0.0143
        1931        2498      0.0491
         964        1306      0.0703
         482         685       0.122
         240         345       0.294
         120         188       0.316
helmet.mesh: 936 KB, in a ball of 1.261 m.
```

| Option | What it does |
| --- | --- |
| `--up y` or `--up z` | Says which way is up in the file. A glTF always has y up. An OBJ does not say, and is taken to have z up. |
| `--scale 0.01` | Says how many metres one unit of the file is. It is 1 if you leave it out. |
| `--crease 60` | Is for models without normals. Where two faces meet more sharply than this, in degrees, the edge stays sharp. |

What to know when you draw one:

- **Grades.** Take the coarsest one whose error is less than a pixel on the screen. A few small spots can still look different then. At half a pixel there are fewer.
- **Colours.** The colours of the corners are sRGB, as in a picture, because plain bytes are too coarse for what is dark. How solid a corner is, the fourth number, is plain. WebGPU does not turn corners into light by itself, so the shader has to:

  ```wgsl
  fn light(c: vec3f) -> vec3f {
    return select(pow((c + 0.055) / 1.055, vec3f(2.4)), c / 12.92, c <= vec3f(0.04045));
  }
  ```

- **Normals.** They come in bytes, so make them 1 long again in the shader.
- **The front.** The front of a glTF model looks along -y, which is south on a globe.
- **Its picture.** A mesh can wear one picture. If the parts of a model wear several, put them into one first. If its places in the picture go beyond 0 to 1, the picture has to repeat. The command says so in both cases.

Movement, lines and points are left out. A glTF that is packed with Draco has to be opened first, with `npx @gltf-transform/cli copy in.glb out.glb`.

## Pictures

```sh
node tools/cook/picture.ts rock.png rock.ktx2
node tools/cook/picture.ts bumps.png bumps.ktx2 --kind normal --edge repeat
```

It reads png, jpg and webp. It adds the smaller pictures that are shown from far away, down to a single pixel, and packs them all in the way that graphics chips read. Colours are averaged as light.

| `--kind` | What it is for | In the file | `format` in a form |
| --- | --- | --- | --- |
| `colour` | Pictures that people look at. This is what you get if you leave it out. | `bc7-rgba-unorm-srgb` | `srgb` |
| `plain` | Up to four numbers from 0 to 1, such as how rough a thing is | `bc7-rgba-unorm` | `rgba8unorm` |
| `normal` | Which way a surface faces | `bc5-rg-unorm` | `rg8unorm` |
| `height` | One number that has to run smoothly. It is taken from the red. | `r16float` | `r16float` |

| Option | What it does |
| --- | --- |
| `--edge repeat` | Says that the picture is laid out like tiles, so the smaller ones look round its edge. Otherwise it stops there. |
| `--most 4096` | Makes the picture smaller if a side is longer than this. It is 8192 if you leave it out, which every chip with WebGPU can hold. |

What to know:

- **Normals.** The file has only x and y, from 0 to 1. The shader finds z:

  ```wgsl
  let xy = bumps(uv).xy * 2.0 - 1.0;
  let normal = vec3f(xy, sqrt(max(0.0, 1.0 - dot(xy, xy))));
  ```

- **Sizes.** Packed pictures are a multiple of 4 pixels wide and high. Others are made to fit, and the command says so.
- **Stacks.** Several pictures of one size become the layers of one file: `node tools/cook/picture.ts spring.png autumn.png year.ktx2`.
- **Time.** A picture of 2048 by 2048 pixels takes about 20 seconds on four cores. Quality came first.

## What is in a `.mesh`

| Where | What |
| --- | --- |
| Bytes 0 to 3 | The letters `mesh` |
| Bytes 4 to 7 | How many bytes of words follow, as a u32 |
| Then | The words, in JSON, filled up with spaces to a multiple of 4 |
| Then | The rows of numbers, each at a multiple of 4 |

```json
{
  "middle": [-0.0024, 0.1613, -0.1161],
  "radius": 1.2609,
  "grades": [
    {
      "error": 0,
      "corners": 14351,
      "faces": 15452,
      "arrays": {
        "at": [519368, "f32x3"],
        "normal": [691580, "s8x4"],
        "uv": [748984, "f32x2"],
        "index": [863792, "u16"]
      }
    }
  ]
}
```

The lowest byte of a number comes first, and the places of the rows count from the end of the words. `middle` and `radius` are a ball that holds everything.

The first grade is the finest, and its error is 0. The error of any other says how far its surface may lie from the true one, in metres. Where a thin part is gone, its thickness counts. The rows of the coarsest grade come first in the file, so that it can be shown while the others are on their way.

`at`, `normal` and `index` are always there. In `normal`, 127 stands for 1. `uv` and `colour` (`u8x4`) are there only if the model has them, and 0, 0 is the top left of the picture. An `index` is `u16` or `u32`. Grades may share a row by naming the same place.

`readMesh` and `writeMesh` are in [the contract](../../packages/contract/src/mesh-file.ts).

## What is in a `.ktx2`

[KTX2](https://registry.khronos.org/KTX/specs/2.0/ktxspec.v2.html) is an open format by the Khronos Group, and other programs can read these files too. Every level is there, the smallest first, and none is packed a second time (what KTX2 calls supercompression).

`readKtx2` in [the contract](../../packages/contract/src/ktx2.ts) gives the levels the way WebGPU wants to have them. It also reads cubes, solid pictures and other formats from other programs, as long as a chip can take them as they are.
