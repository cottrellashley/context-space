/* What came from what.

   Everything on the chart came out of something that was there before it. When a thing is held, what it came from stays, back to the first
   particles, and the rest goes pale. Nothing is drawn between them.

     DESCENT.links     child, parent
     DESCENT.say       the same in words, a sentence for each thing */

// child, parent. Common knowledge, chosen and not complete.
const DESCENT = {
  links: [
    ["atom", "particle"], ["sun", "atom"], ["galaxy", "sun"], ["molecule", "atom"], ["molecule", "sun"], ["snowflake", "molecule"], ["stone", "sun"], ["stone", "atom"],
    ["earth", "stone"], ["earth", "sun"], ["youngEarth", "stone"], ["youngEarth", "sun"], ["oceanEarth", "stone"], ["earlierEarth", "stone"],
    ["cell", "molecule"], ["cell", "earth"], ["jellyfish", "cell"], ["ant", "cell"], ["leaf", "cell"], ["leaf", "sun"], ["tree", "leaf"], ["dinosaur", "cell"], ["dinosaur", "tree"],
    ["brain", "cell"], ["person", "brain"], ["person", "leaf"],
    ["handAxe", "stone"], ["handAxe", "brain"], ["handprint", "person"], ["tablet", "earth"], ["tablet", "brain"], ["lyre", "tree"], ["lyre", "person"], ["boat", "tree"], ["boat", "person"], ["town", "earth"], ["town", "person"], ["dolmen", "stone"], ["dolmen", "person"],
    ["phone", "stone"], ["phone", "icosahedron"], ["phone", "quantifiers"], ["book", "tree"], ["book", "brain"], ["violin", "tree"], ["violin", "person"], ["ship", "tree"], ["ship", "person"], ["temple", "stone"], ["temple", "person"], ["city", "stone"], ["city", "person"],
    ["eye", "brain"], ["quantifiers", "brain"], ["icosahedron", "brain"], ["tokens", "brain"],
  ],
  say: {
    particle: "The first things there were. Everything else on the page is made of them.", atom: "An atom is particles that stay together.", sun: "The Sun is atoms, fallen together until they burn.", galaxy: "A galaxy is stars, and what is left over for more of them.",
    molecule: "A molecule is atoms, and most of its atoms were made inside stars.", snowflake: "A snowflake is one kind of molecule, keeping step.", stone: "A stone is what old stars left behind.", earth: "The Earth is stone and iron that gathered round a new Sun.",
    youngEarth: "The Earth is stone and iron that gathered round a new Sun.", oceanEarth: "The Earth is stone and iron that gathered round a new Sun.", earlierEarth: "The Earth is stone and iron that gathered round a new Sun.",
    cell: "A cell is molecules that copy themselves, in the water of the Earth.", jellyfish: "A jellyfish is cells that move together.", ant: "An ant is cells, and so is every ant beside it.", leaf: "A leaf is cells that live on the light of the Sun.", tree: "A tree is what its leaves have made out of air and light.", dinosaur: "A dinosaur is cells, fed by leaves.",
    brain: "A brain is cells that speak to one another.", person: "You are cells, fed by leaves, with a brain that can ask.", handAxe: "A hand axe is a stone, and an idea of what it is for.", handprint: "The first pictures are of the hands that made them.",
    tablet: "A tablet is wet clay, and somebody with something to say.", lyre: "A lyre is wood from a tree, and hands to play it.", boat: "A boat is a tree that people sail in.", town: "The first towns are mud brick, and people who stay.", dolmen: "A dolmen is stones that people have lifted.",
    phone: "A phone is sand from stone, and logic and mathematics running in it.", book: "A book is paper from trees, and what somebody thought.", violin: "A violin is wood from a tree, and hands to play it.", ship: "A ship was a forest, and is sailed by people.", temple: "A temple is stone, and what people believed.", city: "A city is stone again, and people who live close together.",
    eye: "Philosophy is a brain that looks at itself.", quantifiers: "Logic is how one thought follows from another.", icosahedron: "Mathematics is found in a mind, and matter obeys a part of it.", tokens: "Counting begins in the mind, with things that can be held.",
  },
};

// What a thing does to the space it stands in: how heavily it pulls, and which way and how strongly it turns
const NATURE = { galaxy: { pull: 0.5, turn: 1.5 }, sun: { pull: 1.3, turn: 0.35 }, earth: { pull: 0.8, turn: 0.5 }, earlierEarth: { pull: 0.8, turn: 0.5 }, oceanEarth: { pull: 0.8, turn: 0.5 }, youngEarth: { pull: 0.8, turn: 0.5 }, atom: { pull: 0.3, turn: 1.1 }, molecule: { pull: 0.35 }, cell: { turn: -0.4 }, brain: { pull: 0.7 }, city: { pull: 0.7 }, town: { pull: 0.5 } };
