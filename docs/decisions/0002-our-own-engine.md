# 2. An engine of our own, drawn with a pen

26 December 2026. In force for the map and its drawings. For the open world, [note 11](0011-a-block-core-of-our-own-and-three-js-to-draw-it.md) proposes something else.

**The choice.** The engine is written here. Drawings ask a pen for marks, and the first pen draws on a 2D canvas. Layers that
need the graphics card, such as the field, use WebGL2 beside it.

**What else was looked at.** Three.js and Babylon.js are made for solid things in light, and this site has neither solids nor
light. PixiJS is made for pictures that are moved about, and gives up the quality of a line. Rive and Lottie play what was
drawn elsewhere, and cannot be told the year. A canvas has the best line and the best lettering there is in a browser, and
the fifty drawings the site already has are made with one.

**What it costs.** A 2D canvas slows down with tens of thousands of lines in one picture. If an asset needs that, it is the pen
that changes: one that sends lines to the graphics card can take the place of this one, and no drawing has to know.
