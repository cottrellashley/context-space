"""Build the Theory Space web fonts from Latin Modern (GUST e-foundry, GUST Font License).

Each face starts from one Latin Modern Roman cut and gains what a physics page needs in running
text and on canvas labels, drawn from the same family so everything matches the equations:
  * lowercase Greek in math italic (from Latin Modern Math), at the ordinary Greek code points
  * the mathematical symbols the pages use in plain text (from Latin Modern Math)
  * Unicode superscripts and subscripts, set the way TeX sets scripts: the script-size optical
    cut scaled to 70 %, raised 0.363 em or lowered 0.15 em
The result is subset, renamed (these are modified fonts) and written as WOFF2.

usage: python3 tools/build_fonts.py <outdir>          (the site's copies are in src/fonts)

Needs fonttools with brotli (for WOFF2) and the Latin Modern OpenType fonts. They are looked for where
TeX Live puts them on Debian and Ubuntu; set LM_DIR and LM_MATH if yours are somewhere else.
"""
import os, sys, json, base64
from fontTools.ttLib import TTFont
from fontTools.pens.t2CharStringPen import T2CharStringPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
from fontTools.misc.transform import Transform
from fontTools import subset

LM = os.path.join(os.environ.get("LM_DIR", "/usr/share/texmf/fonts/opentype/public/lm"), "")
LMM = os.environ.get("LM_MATH", "/usr/share/texmf/fonts/opentype/public/lm-math/latinmodern-math.otf")
out = sys.argv[1]
os.makedirs(out, exist_ok=True)

_cache = {}
def load(path):
    if path not in _cache:
        _cache[path] = TTFont(path)
    return _cache[path]

def add_parts(font, name, parts, width):
    """Append one glyph drawn from several source outlines, each through its own transform, to a CFF font.
    parts: [(source font, glyph name, Transform)]; an empty list makes a blank glyph (a space)."""
    cff = font["CFF "].cff
    td = cff.topDictIndex[0]
    nominal = getattr(td.Private, "nominalWidthX", 0)
    pen = T2CharStringPen(width - nominal, None)
    x0 = None
    for src_font, src_name, t in parts:
        gs = src_font.getGlyphSet()
        gs[src_name].draw(TransformPen(pen, t))
        bp = BoundsPen(gs)
        gs[src_name].draw(TransformPen(bp, t))
        if bp.bounds:
            x0 = bp.bounds[0] if x0 is None else min(x0, bp.bounds[0])
    cs = pen.getCharString(private=td.Private, globalSubrs=td.GlobalSubrs)
    chars = td.CharStrings
    if name in chars.charStrings:           # replace an existing glyph in place
        chars.charStringsIndex[chars.charStrings[name]] = cs
    else:
        chars.charStringsIndex.append(cs)
        chars.charStrings[name] = len(chars.charStringsIndex) - 1
        td.charset.append(name)
    font["hmtx"].metrics[name] = (width, int(round(x0 or 0)))
    return name

def add_glyph(font, name, src_font, src_name, t=Transform(), adv=None):
    """Append one glyph, copied through a transform, to a CFF font."""
    g = src_font.getGlyphSet()[src_name]
    width = int(round(g.width * t[0])) if adv is None else adv
    return add_parts(font, name, [(src_font, src_name, t)], width)

def bounds(src_font, name):
    gs = src_font.getGlyphSet()
    bp = BoundsPen(gs)
    gs[name].draw(bp)
    return bp.bounds

def add_ccmp(font, ligatures):
    """Give the font a ccmp feature that replaces (base, combining mark) by a drawn accented letter,
    for every script and language system, keeping the feature list sorted by tag."""
    from fontTools.ttLib.tables import otTables as ot
    from fontTools.otlLib import builder as otl
    gsub = font["GSUB"].table
    lookup = otl.buildLookup([otl.buildLigatureSubstSubtable(ligatures)])
    gsub.LookupList.Lookup.append(lookup)
    gsub.LookupList.LookupCount = len(gsub.LookupList.Lookup)
    li = len(gsub.LookupList.Lookup) - 1
    fr = ot.FeatureRecord()
    fr.FeatureTag = "ccmp"
    fr.Feature = ot.Feature()
    fr.Feature.FeatureParams = None
    fr.Feature.LookupListIndex = [li]
    fr.Feature.LookupCount = 1
    recs = gsub.FeatureList.FeatureRecord
    old = list(recs)
    order = sorted(old + [fr], key=lambda r: r.FeatureTag)       # stable: equal tags keep their order
    index = {id(r): i for i, r in enumerate(order)}
    gsub.FeatureList.FeatureRecord = order
    gsub.FeatureList.FeatureCount = len(order)
    for sr in gsub.ScriptList.ScriptRecord:
        systems = ([sr.Script.DefaultLangSys] if sr.Script.DefaultLangSys else []) + [l.LangSys for l in sr.Script.LangSysRecord]
        for ls in systems:
            ls.FeatureIndex = sorted([index[id(old[i])] for i in ls.FeatureIndex] + [index[id(fr)]])
            ls.FeatureCount = len(ls.FeatureIndex)
            if ls.ReqFeatureIndex != 0xFFFF:
                ls.ReqFeatureIndex = index[id(old[ls.ReqFeatureIndex])]

def map_cp(font, cp, name):
    for tb in font["cmap"].tables:
        if tb.isUnicode():
            tb.cmap[cp] = name

SUP = {0x2070: "0", 0x00B9: "1", 0x00B2: "2", 0x00B3: "3", 0x2074: "4", 0x2075: "5", 0x2076: "6", 0x2077: "7",
       0x2078: "8", 0x2079: "9", 0x207A: "+", 0x207B: "\u2212", 0x207C: "=", 0x207D: "(", 0x207E: ")"}
SUB = {0x2080: "0", 0x2081: "1", 0x2082: "2", 0x2083: "3", 0x2084: "4", 0x2085: "5", 0x2086: "6", 0x2087: "7",
       0x2088: "8", 0x2089: "9", 0x208A: "+", 0x208B: "\u2212", 0x208C: "=", 0x208D: "(", 0x208E: ")"}
SUP_IT = {0x207F: "n", 0x02E3: "x", 0x2071: "i", 0x02B2: "j"}
# upright subscript letters (labels such as the c of T_c), kept in the private-use area: U+E000 + the letter's code
SUB_RM = {0xE000 + ord(ch): ch for ch in "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"}
SUB_IT = {0x2090: "a", 0x2091: "e", 0x2092: "o", 0x2093: "x", 0x2095: "h", 0x2096: "k", 0x2097: "l", 0x2098: "m",
          0x2099: "n", 0x209A: "p", 0x209B: "s", 0x209C: "t", 0x1D62: "i", 0x2C7C: "j"}
# math symbols taken from Latin Modern Math when the text cut lacks them
SYMS = [0x2032, 0x2033, 0x2034, 0x2057, 0x2102, 0x210F, 0x2113, 0x211D, 0x2124, 0x2115, 0x211A,
        0x2190, 0x2191, 0x2192, 0x2193, 0x2194, 0x21A6, 0x21CC, 0x21D0, 0x21D2, 0x21D4,
        0x2200, 0x2202, 0x2203, 0x2205, 0x2207, 0x2208, 0x220B, 0x220E, 0x2211, 0x220F, 0x2216, 0x2218, 0x221D,
        0x2223, 0x2225, 0x2227, 0x2228, 0x2229, 0x222A, 0x222B, 0x222E, 0x223C, 0x2243, 0x2245, 0x2248, 0x2260,
        0x2261, 0x2264, 0x2265, 0x226A, 0x226B, 0x2272, 0x2273, 0x2282, 0x2283, 0x2286, 0x2287, 0x2295, 0x2297,
        0x2299, 0x22A5, 0x22C5, 0x22EF, 0x27E8, 0x27E9, 0x25C0, 0x25B6, 0x25B2, 0x25BC, 0x25CF, 0x25CB, 0x2713,
        0x2020, 0x2021, 0x2217, 0x221A, 0x221E, 0x2212, 0x00D7, 0x00B1, 0x00B7]

# Latin: ASCII, Latin-1, and the Latin Extended-A letters that occur in physicists' names
EXT_A = [0x100, 0x101, 0x102, 0x103, 0x104, 0x105, 0x106, 0x107, 0x10C, 0x10D, 0x10E, 0x10F, 0x110, 0x111, 0x118, 0x119, 0x11A, 0x11B,
         0x11E, 0x11F, 0x126, 0x127, 0x130, 0x131, 0x139, 0x13A, 0x13D, 0x13E, 0x141, 0x142, 0x143, 0x144, 0x147, 0x148, 0x150, 0x151,
         0x152, 0x153, 0x158, 0x159, 0x15A, 0x15B, 0x15E, 0x15F, 0x160, 0x161, 0x164, 0x165, 0x16E, 0x16F, 0x170, 0x171, 0x178, 0x179,
         0x17A, 0x17B, 0x17C, 0x17D, 0x17E, 0x218, 0x219, 0x21A, 0x21B, 0x237]
SPACES = {0x2002: 500, 0x2003: 1000, 0x2009: 167, 0x200A: 83, 0x202F: 167}
# accented letters that plain labels use and Unicode or the text cut cannot supply ready-made: (base, combining mark)
ACCENTED = [(0x3BC, 0x304), (0x3C6, 0x303), (0x3C6, 0x304), (0x3C8, 0x304), (0x52, 0x304), (0x67, 0x304), (0x67, 0x303), (0x70, 0x307),
            (0x6B, 0x302), (0x6E, 0x304), (0x78, 0x304), (0x78, 0x307), (0x3A6, 0x307), (0x44, 0x338)]
PRECOMPOSED = {(0x67, 0x304): 0x1E21, (0x70, 0x307): 0x1E57}
SPACING_MARK = {0x304: "macron", 0x303: "tilde", 0x307: "dotaccent", 0x302: "circumflex"}
SKEW = {0x3BC: 28, 0x3C6: 83, 0x3C8: 56}      # cmmi's skew kerns, in units of 1/1000 em
LATIN = (list(range(0x20, 0x7F)) + list(range(0xA0, 0x100)) + EXT_A + list(range(0x300, 0x30D)) + [0x327, 0x328, 0x338]
         + list(SPACES) + list(PRECOMPOSED.values())
         + list(range(0x2010, 0x2016)) + list(range(0x2018, 0x201F)) + [0x2020, 0x2021, 0x2022, 0x2026, 0x2030, 0x2039, 0x203A, 0x2044,
            0x20AC, 0x2122, 0xFB00, 0xFB01, 0xFB02, 0xFB03, 0xFB04])
GREEK = list(range(0x391, 0x3AA)) + list(range(0x3B1, 0x3CA)) + [0x3D1, 0x3D5, 0x3D6, 0x3F1, 0x3F5]
SCRIPTS = list(SUP) + list(SUB) + list(SUP_IT) + list(SUB_IT) + list(SUB_RM)
BASIC = LATIN + GREEK + SCRIPTS + SYMS
TITLES = LATIN + GREEK + SCRIPTS + [0x2212, 0xD7, 0xB7, 0x221E, 0x2192, 0x2032, 0x210F]

def build(tag, family, base, weight, style, script=None, script_it=None, greek="it", extras=True, unicodes=None, features=None):
    font = TTFont(LM + base)
    font.getGlyphOrder()
    cmap = font.getBestCmap()
    math = load(LMM); mcmap = math.getBestCmap()
    added = 0
    if extras:
        # lowercase Greek in math italic (bold italic for bold faces)
        g0 = 0x1D736 if greek == "bi" else 0x1D6FC
        for i in range(25):
            cp = 0x3B1 + i
            src = mcmap.get(g0 + i)
            if src:
                map_cp(font, cp, add_glyph(font, f"ts.greek{cp:04X}", math, src)); added += 1
        for cp, off in ((0x3F5, 26), (0x3D1, 27), (0x3F0, 28), (0x3D5, 29), (0x3F1, 30), (0x3D6, 31)):
            src = mcmap.get(g0 + off)
            if src:
                map_cp(font, cp, add_glyph(font, f"ts.greek{cp:04X}", math, src)); added += 1
        # symbols the text cut lacks
        for cp in SYMS:
            if cp not in cmap and cp in mcmap:
                map_cp(font, cp, add_glyph(font, f"ts.sym{cp:04X}", math, mcmap[cp])); added += 1
        # Planck's constant. Text that writes U+0127 means the physicists' h-bar, not the Maltese letter,
        # whose stroke all but vanishes at text sizes: both code points get the italic h-bar of the equations.
        if 0x210F in mcmap:
            hb = add_glyph(font, "ts.hbar", math, mcmap[0x210F]); added += 1
            map_cp(font, 0x127, hb); map_cp(font, 0x210F, hb)
        # the fixed spaces
        for cp, w in SPACES.items():
            if cp not in cmap:
                map_cp(font, cp, add_parts(font, f"ts.space{cp:04X}", [], w)); added += 1
        # accented letters, set the way TeX sets a math accent: centred on the letter's width plus its skew,
        # raised by whatever the letter stands above the x-height; reached through ccmp, so every shaper finds them
        base_font = load(LM + base)                       # an untouched copy to draw from
        bcmap = base_font.getBestCmap()
        xh = font["OS/2"].sxHeight or 431
        ligatures = {}
        if 0x338 not in cmap and "slash" in base_font.getGlyphSet():
            sw = base_font.getGlyphSet()["slash"].width
            map_cp(font, 0x338, add_parts(font, "ts.uni0338", [(base_font, "slash", Transform(1, 0, 0, 1, -sw - 132, 0))], 0)); added += 1
        now = font.getBestCmap()
        for bcp, mcp in ACCENTED:
            if 0x3B1 <= bcp <= 0x3C9:                     # lowercase Greek is the math italic drawn above
                src_f, src_g = math, mcmap.get((0x1D736 if greek == "bi" else 0x1D6FC) + (bcp - 0x3B1))
            else:
                src_f, src_g = base_font, bcmap.get(bcp)
            if not src_g or bcp not in now or mcp not in now:
                continue
            bw = src_f.getGlyphSet()[src_g].width
            bb = bounds(src_f, src_g)
            if mcp == 0x338:
                mg, mw = "slash", base_font.getGlyphSet()["slash"].width
                t = Transform(1, 0, 0, 1, (bw - mw) / 2, 0)
            else:
                mg = SPACING_MARK[mcp]
                if mg not in base_font.getGlyphSet():
                    continue
                mb = bounds(base_font, mg)
                rise = max(0, bb[3] - xh) if bb[3] > xh + 40 else 0
                t = Transform(1, 0, 0, 1, bw / 2 - (mb[0] + mb[2]) / 2 + SKEW.get(bcp, 0) + (0.25 * rise if style == "italic" else 0), rise)
            nm = add_parts(font, f"ts.acc{bcp:04X}{mcp:04X}", [(src_f, src_g, Transform()), (base_font, mg, t)], bw); added += 1
            ligatures[(now[bcp], now[mcp])] = nm
            if (bcp, mcp) in PRECOMPOSED:
                map_cp(font, PRECOMPOSED[(bcp, mcp)], nm)
        if ligatures:
            add_ccmp(font, ligatures)
        # scripts
        sf = load(LM + script); scm = sf.getBestCmap()
        sfi = load(LM + script_it); scmi = sfi.getBestCmap()
        k = 0.7
        up, down = Transform(k, 0, 0, k, 0, 363), Transform(k, 0, 0, k, 0, -150)
        for table, tr, src_font, src_cmap in ((SUP, up, sf, scm), (SUB, down, sf, scm), (SUP_IT, up, sfi, scmi), (SUB_IT, down, sfi, scmi), (SUB_RM, down, sf, scm)):
            for cp, ch in table.items():
                src = src_cmap.get(ord(ch))
                if src:
                    map_cp(font, cp, add_glyph(font, f"ts.script{cp:04X}", src_font, src, tr)); added += 1
    # rename: these are modified fonts
    name = font["name"]
    for rec in list(name.names):
        if rec.nameID in (1, 3, 4, 6, 16, 17, 18):
            name.removeNames(nameID=rec.nameID)
    ps = (family + "-" + tag).replace(" ", "")
    for nid, val in ((1, family), (2, "Regular"), (3, "TheorySpace:" + ps), (4, family + " " + tag), (6, ps)):
        name.setName(val, nid, 3, 1, 0x409)
    font["OS/2"].usWeightClass = weight
    opts = subset.Options()
    opts.layout_features = features or ["ccmp", "kern", "liga", "onum", "lnum", "tnum", "pnum", "frac", "zero", "cpsp", "locl"]
    opts.name_IDs = [0, 1, 2, 3, 4, 6, 13, 14]
    opts.notdef_outline = True
    opts.glyph_names = False
    opts.drop_tables += ["FFTM", "DSIG"]
    opts.desubroutinize = True
    opts.hinting = True
    font.getReverseGlyphMap(rebuild=True)          # glyphs were appended after the layout tables were read
    sub = subset.Subsetter(opts)
    sub.populate(unicodes=unicodes or BASIC)
    sub.subset(font)
    font.flavor = "woff2"
    path = os.path.join(out, f"{ps}.woff2")
    font.save(path)
    size = os.path.getsize(path)
    print(f"{ps:28s} base={base:28s} +{added:3d} glyphs  {len(font.getGlyphOrder()):4d} kept  {size/1024:6.1f} KB")
    return {"family": family, "weight": weight, "style": style, "file": os.path.basename(path), "size": size}

ASCII_PLUS = list(range(0x20, 0x7F)) + [0xA0, 0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2026, 0x2212, 0xD7, 0xB7]
CAPS = list(range(0x20, 0x7F)) + list(range(0xA0, 0x100)) + [0x2013, 0x2014, 0x2018, 0x2019, 0x201C, 0x201D, 0x2026]
faces = [
    build("Regular", "TS Roman",   "lmroman10-regular.otf", 400, "normal", "lmroman7-regular.otf", "lmroman7-italic.otf"),
    build("Italic",  "TS Roman",   "lmroman10-italic.otf",  400, "italic", "lmroman7-regular.otf", "lmroman7-italic.otf"),
    build("Bold",    "TS Roman",   "lmroman10-bold.otf",    700, "normal", "lmroman7-bold.otf",    "lmroman7-italic.otf", greek="bi"),
    build("Regular", "TS Small",   "lmroman8-regular.otf",  400, "normal", "lmroman6-regular.otf", "lmroman7-italic.otf"),
    build("Italic",  "TS Small",   "lmroman8-italic.otf",   400, "italic", "lmroman6-regular.otf", "lmroman7-italic.otf"),
    build("Bold",    "TS Small",   "lmroman8-bold.otf",     700, "normal", "lmroman6-bold.otf",    "lmroman7-italic.otf", greek="bi"),
    build("Regular", "TS Display", "lmroman17-regular.otf", 400, "normal", "lmroman12-regular.otf", "lmroman12-italic.otf", unicodes=TITLES),
    build("Regular", "TS Caps",    "lmromancaps10-regular.otf", 400, "normal", extras=False, unicodes=CAPS, features=["kern", "liga", "lnum", "onum"]),
    build("Regular", "TS Mono",    "lmmono10-regular.otf",  400, "normal", extras=False, unicodes=ASCII_PLUS, features=["zero"]),
]
json.dump(faces, open(os.path.join(out, "faces.json"), "w"), indent=1)
print("total", round(sum(f["size"] for f in faces) / 1024, 1), "KB")
