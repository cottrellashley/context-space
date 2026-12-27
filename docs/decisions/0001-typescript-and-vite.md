# 1. TypeScript and Vite, and no libraries at run time

26 December 2026. In force.

**The choice.** The code is TypeScript in its strict setting. Vite builds it, Vitest tests it and Biome keeps its style.
Nothing the reader downloads comes from a package, except KaTeX for the mathematics.

**Why.** The site was plain JavaScript with nothing to install, and that was right while it was one page. An engine with a
library of hundreds of assets is different. The asset format is a contract between people who never meet, and types are the
only way to have it checked while an asset is being written. The build lets each asset be fetched when it is needed, so the
library can grow without the first page growing.

**Why no libraries.** Every engine there is draws in a style of its own, and the hand of this site is an engraver's. The parts
that are hard here, one clock and one camera over forty powers of ten, are the parts that no library has.

**What it costs.** There is a build, and packages for it that have to be kept up to date. Their versions are fixed in
`package.json`, and all of them are only for making the site.
