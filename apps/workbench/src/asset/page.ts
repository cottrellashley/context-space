import {
  type Ago,
  type AnyFacts,
  Clock,
  controls,
  inkLayer,
  type Library,
  type Node,
  type Picture,
  Stage,
  World,
} from '@hkp/engine';
import type { AssetAddress } from '../address.ts';
import { Dial } from '../controls/dial.ts';
import { surfaceButton } from '../controls/surface.ts';
import type { Course } from '../controls/time-line.ts';
import { make } from '../make.ts';
import { atRest, type Rest } from '../rest.ts';
import { heading } from '../words/names.ts';
import { allSaid, Caption, standing, Teller } from './caption.ts';
import { Ground } from './ground.ts';
import { Heading } from './heading.ts';
import { Invitations } from './invitations.ts';
import { lifeLine, marksOf, within } from './life-line.ts';
import { Maker } from './maker.ts';
import { Notes } from './notes.ts';
import { Stopwatch } from './stopwatch.ts';

/** Brought smaller than this share of what fits, and let go, the reader has left. */
const LEFT = 0.72;
/** What the reader has done to a thing has come to rest when it has not changed for so many milliseconds. */
const STEADY = 300;

export interface AssetPageOptions {
  readonly library: Library;
  readonly address: AssetAddress;
  /** The moment to open at when the address names none. */
  readonly ago: Ago;
  /** Called after every picture. */
  readonly onPicture: () => void;
  /** Called when the page has come to rest somewhere else, so that the address can say so. */
  readonly onRest: () => void;
  readonly onLeave: () => void;
  /** Words for whoever listens and does not look. */
  readonly tell: (words: string) => void;
}

/** How a drawing was in the library when the reader went in to it. */
export interface Coming {
  readonly px: number;
  readonly seconds: number;
  readonly hand: unknown;
}

/** One asset, alive, on the whole of the screen. */
export class AssetPage {
  readonly id: string;
  readonly facts: AnyFacts;
  readonly element: HTMLElement;
  readonly clock: Clock;
  readonly course: Course;
  readonly #options: AssetPageOptions;
  readonly #world: World;
  /** What the picture is on. */
  readonly view: HTMLElement;
  readonly ground: Ground;
  readonly #words: HTMLElement;
  readonly #heading: Heading;
  readonly #invitations: Invitations;
  readonly #caption: Caption;
  readonly #teller = new Teller();
  readonly #notes: Notes;
  readonly #dial: Dial;
  readonly #maker: Maker;
  readonly #stopwatch = new Stopwatch();
  readonly #rest: Rest;
  readonly #ends: (() => void)[] = [];
  #stage!: Stage;
  #held: Node | undefined;
  /** The drawings that did not come. */
  readonly #lost = new Set<string>();
  /** How tall it was when it last came to rest. */
  #tall = 0;
  #was = '';
  #told = '';
  /** The timer of a fitting that has been put off. */
  #later = 0;
  /** What the reader has done to it, when that last changed, and how often it has been found changing still. */
  #hand: { state: unknown; at: number; looks: number } = { state: undefined, at: 0, looks: 0 };

  constructor(options: AssetPageOptions) {
    const { library, address } = options;
    this.#options = options;
    this.id = address.id;
    this.facts = library.facts(address.id);
    const tempo = lifeLine(this.facts);
    this.course = { tempo, marks: marksOf(this.facts, tempo) };
    this.clock = new Clock({ tempo, ago: address.ago ?? within(this.facts, options.ago) });
    this.#world = new World({ library, root: address.id });

    const goTo = (path: string, px?: number): void => this.ground.go(path, px);
    this.#heading = new Heading({ leave: options.onLeave, goTo });
    this.#invitations = new Invitations(goTo);
    this.#caption = new Caption(() => this.#openNotes());
    this.#notes = new Notes({
      onClose: () => {
        this.#caption.from.setAttribute('aria-expanded', 'false');
        this.#caption.from.focus({ preventScroll: true });
      },
      onMaker: () => {
        this.#maker.put(true);
        this.#maker.close.focus({ preventScroll: true });
      },
    });
    this.#dial = new Dial((complexity) => {
      this.#world.setDial(this.#held!, complexity);
      this.#stage.wake();
    });
    this.#maker = new Maker({
      library,
      stopwatch: this.#stopwatch,
      toHeight: (px) => goTo('', px),
      onPut: (open) => this.#makeRoom(open),
    });
    this.#rest = atRest(() => this.#settled());
    this.view = make('div', {
      class: 'view',
      tabindex: 0,
      role: 'application',
      'aria-label': `${heading(this.facts.name)}. Up and down go through time, plus and minus go in and out.`,
      'aria-describedby': 'caption',
    });
    this.ground = new Ground(this.view, this.#world.root);
    this.#words = make('div', { class: 'words' }, this.#invitations.element, this.#caption.element);
    const surface = surfaceButton();
    this.#ends.push(surface.end);
    this.element = make(
      'main',
      { class: 'asset' },
      this.view,
      this.ground.room,
      this.#heading.element,
      make('div', { class: 'corner' }, surface.element),
      this.#dial.element,
      this.#words,
      this.#notes.element,
      this.#maker.element,
    );
  }

  /** The stage, for whoever has a script that looks at it. */
  get stage(): Stage {
    return this.#stage;
  }

  /**
   * Put it on the page: as tall as fits, or as it was in the library if that is where it comes from. The page has to be in
   * the document by now, because the words are measured first and the picture gets the room that they leave.
   */
  open(from?: Coming): void {
    const { ground } = this;
    this.#hold(this.#world.root);
    this.#say(from?.px ?? 0, false);
    this.#measure();
    ground.lay(this.element);
    this.#stage = new Stage({
      host: this.view,
      world: this.#world,
      clock: this.clock,
      layers: [this.#stopwatch.under, inkLayer(), this.#stopwatch.over],
      fill: ground.share,
    });
    ground.stage = this.#stage;
    ground.go('', from?.px ?? ground.fit, 0);
    this.#take({ hand: from?.hand, ...this.#options.address });
    this.#tall = from ? ground.fit : this.#stage.camera.frame.px;
    if (from) this.#stage.shot(from.seconds);
    this.#ends.push(
      controls(this.#stage, { onTouch: () => {} }),
      this.#stage.onPicture((picture) => this.#show(picture)),
    );
    const refit = (): void => this.#refit();
    const watch = new ResizeObserver(refit);
    watch.observe(ground.room);
    // what can be done with it is known when its drawing has come
    watch.observe(this.#invitations.element);
    // the words take up another room once their own type is there
    document.fonts.addEventListener('loadingdone', refit);
    this.#ends.push(
      () => watch.disconnect(),
      () => document.fonts.removeEventListener('loadingdone', refit),
    );
  }

  /** The state of the page, for its address. */
  get address(): AssetAddress {
    const { ago } = this.clock;
    const dial = this.#world.dialOf(this.#world.root);
    return {
      page: 'asset',
      id: this.id,
      ago: ago === within(this.facts, 0) ? undefined : ago,
      complexity: dial === 0 ? undefined : dial,
      at: this.ground.standpoint,
      hand: this.#handled,
      maker: this.#maker.open || undefined,
    };
  }

  /** What the reader has done to it, if they have done anything and it has come to rest since. */
  get #handled(): unknown {
    const { root } = this.#world;
    const state = this.#world.handOf(root);
    const start = this.#options.library.get(this.id)?.form.hand?.start;
    return state === start || performance.now() - this.#hand.at < STEADY ? undefined : state;
  }

  /** Be as an address says. */
  go(address: AssetAddress): void {
    this.clock.set(address.ago ?? within(this.facts, 0));
    if (!address.at) this.ground.go('', this.ground.fit, 0);
    this.#take(address);
    this.#stage.wake();
  }

  /** What a key does that is not the picture's own. Says whether it did anything. */
  key(event: KeyboardEvent): boolean {
    if (event.key === 'Escape') {
      const { held } = this.ground.reached;
      if (this.#notes.open) this.#notes.close();
      else if (this.#maker.open) this.#maker.put(false);
      else if (this.ground.close) this.ground.go(held.path);
      else if (held.whole) this.ground.go(held.whole.path);
      else this.#options.onLeave();
      return true;
    }
    if (event.key === 'm') {
      this.#maker.put(!this.#maker.open);
      return true;
    }
    return false;
  }

  end(): void {
    clearTimeout(this.#later);
    this.#rest.end();
    this.#maker.end();
    for (const end of this.#ends) end();
    this.#stage.end();
    this.element.remove();
  }

  // ------------------------------------------------------------------------------------------------------- how it stands

  /** Keep room for the invitations, and for the longest caption there will be. */
  #measure(): void {
    const { style, clientWidth } = this.#words;
    style.setProperty('--row', `${this.#invitations.tallest(clientWidth)}px`);
    style.setProperty('--kept', `${this.#caption.tallest(allSaid(this.facts))}px`);
  }

  /** The window has another size, or the words need more of it. What is on its way is let come to its end first. */
  #refit(): void {
    clearTimeout(this.#later);
    if (this.#stage.camera.flying) {
      this.#later = window.setTimeout(() => this.#refit(), 100);
      return;
    }
    this.#caption.fit();
    this.#measure();
    this.ground.relay(this.element);
  }

  /** The maker's sheet has been laid out, or put away. */
  #makeRoom(open: boolean): void {
    this.#refit();
    this.#rest.stir();
    if (open) return;
    this.view.focus({ preventScroll: true });
    // a reader could not have made it so small, and would be taken to be leaving
    if (this.ground.reached.frame.px < this.ground.fit) this.ground.go('');
  }

  #take({ complexity, at, hand, maker }: AssetAddress): void {
    const { root } = this.#world;
    this.#maker.put(maker ?? false);
    this.#world.setDial(root, complexity ?? 0);
    if (at) this.ground.stand(at);
    const start = this.#options.library.get(this.id)?.form.hand?.start;
    if (hand !== undefined) this.#world.setHand(root, hand);
    else if (this.#world.handOf(root) !== start) this.#world.setHand(root, start);
  }

  // --------------------------------------------------------------------------------------------------- as it is now drawn

  #show(picture: Picture): void {
    const { held, frame } = this.ground.reached;
    const { ago } = this.clock;
    const dial = this.#world.dialOf(held);
    this.#hold(held);
    this.#say(frame.px, this.ground.close);
    this.#maker.show(held.facts, picture.bodies.find((body) => body.node === held)?.view.now, frame.px);
    this.#options.onPicture();

    // what moves of its own accord does not count, or a page with a pendulum on it would never be at rest
    const is = `${held.path} ${ago} ${dial} ${frame.px.toFixed(1)} ${frame.x.toFixed()} ${frame.y.toFixed()}`;
    if (is !== this.#was || picture.hurried) this.#rest.stir();
    this.#was = is;
    const state = this.#world.handOf(this.#world.root);
    if (state !== this.#hand.state) this.#hand = { state, at: performance.now(), looks: this.#hand.looks };
    if (picture.hurried) this.#hand.looks = 0;
  }

  /** The reader has come to a part, or to the whole. */
  #hold(held: Node): void {
    if (held === this.#held) return;
    this.#held = held;
    this.#dial.lay(held.facts.changes?.complexity ?? []);
    const { id } = held.facts;
    // it is on its way already, so this only waits for it with the rest
    this.#options.library.load(id).catch(() => {
      this.#lost.add(id);
      this.#stage.wake();
    });
  }

  /** What there is to say of what the reader has come to, when it is so tall. `close` is closer than all of it has room for. */
  #say(px: number, close: boolean): void {
    const held = this.#held!;
    const { ago, pace } = this.clock;
    const dial = this.#world.dialOf(held);
    const hand = this.#options.library.get(held.facts.id)?.form.hand;
    this.#heading.show({ held, ago, close });
    this.#invitations.show({ held, ago, pace, px, hint: hand?.hint, lost: this.#lost.has(held.facts.id) });
    this.#caption.show(this.#teller.tell(held.facts, standing(ago, px, dial)));
    this.#dial.show(dial);
  }

  /** Nothing has moved for a moment. */
  #settled(): void {
    // what has been thrown comes to rest a little later, or never, as a pendulum
    if (performance.now() - this.#hand.at < STEADY && this.#hand.looks++ < 10) this.#rest.stir();
    const { held, frame } = this.ground.reached;
    const { px } = frame;
    const smaller = px < this.#tall * 0.95;
    this.#tall = px;
    // an address or a maker can ask for it as small as this too, and that is not going away
    if (held === this.#world.root && smaller && px < this.ground.fit * LEFT && !this.#maker.open) {
      this.#options.onLeave();
      return;
    }
    const said = this.#caption.said;
    const words = `${heading(held.facts.name)}. ${said?.words ?? ''}`;
    if (said && words !== this.#told) {
      this.#told = words;
      this.#options.tell(words);
    }
    this.#options.onRest();
  }

  #openNotes(): void {
    const { said } = this.#caption;
    if (!said || !this.#held) return;
    if (this.#notes.open) {
      this.#notes.close();
      return;
    }
    this.#notes.show(this.#held.facts, said);
    this.#notes.lay();
    this.#caption.from.setAttribute('aria-expanded', 'true');
  }
}
