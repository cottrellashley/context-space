# 8. The colours of nations end at the true shore

27 December 2026. In force.

**The choice.** The maps of the nations have a shore of their own, drawn far more coarsely than the true one. Their colours go on
a little way out over it, 0.17 degrees, and are painted only where the globe has land. A border is not inked where it runs
along a shore. Since 1950 an island belongs to whoever has its country's main land.

**Why.** Half of the points of those maps lie more than 4 kilometres from the true shore, and nine of ten within 19. Seen from
300 kilometres up, that left bare strips along every coast and colour in the water. Cutting the outlines to the true shore
beforehand would have made the files much larger, for every one of fifteen stretches of history.

**How.** The chip's depth buffer is used as a map of what is land: sea, main land and islands are drawn at depths of their own,
and colours and borders are let through by comparing with those.

**What it costs.** Where a strait is narrower than 19 kilometres and nobody on the map has its other side, the colour reaches
over it. Before 1950 many small islands stay unpainted, because the maps do not say whose they were. Finding where the hems go
takes a worker 70 to 260 milliseconds for each stretch of history, once.
