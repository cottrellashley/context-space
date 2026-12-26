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
  type Standpoint,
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
import { fitIn, groundFor, type Room } from './fit.ts';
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
/** The most characters that it may take up in an address. */
const LONG = 400;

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
  readonly #view: HTMLElement;
  readonly #room = make('div', { class: 'room' });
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
  /** How tall it is when all of it is in the room that is left for it. */
  #fit = 0;
  #held: Node | undefined;
  #was = '';
  #told = '';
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

    const goTo = (path: string, px?: number): void => this.#goTo(path, px);
    this.#heading = new Heading({ leave: options.onLeave, goTo });
    this.#invitations = new Invitations(goTo);
    this.#caption = new Caption(() => this.#openNotes());
    this.#notes = new Notes(() => {
      this.#caption.from.setAttribute('aria-expanded', 'false');
      this.#caption.from.focus({ preventScroll: true });
    });
    this.#dial = new Dial((complexity) => {
      this.#world.setDial(this.#stage.camera.held, complexity);
      this.#stage.wake();
    });
    this.#maker = new Maker({
      library,
      stopwatch: this.#stopwatch,
      toHeight: (px) => this.#goTo('', px),
      onPut: () => {
        this.#rest.stir();
        this.#stage.wake();
      },
    });
    this.#rest = atRest(() => this.#settled());
    this.#view = make('div', {
      class: 'view',
      tabindex: 0,
      role: 'application',
      'aria-label': `${heading(this.facts.name)}. Up and down go through time, plus and minus go in and out.`,
      'aria-describedby': 'caption',
    });
    this.#words = make('div', { class: 'words' }, this.#invitations.element, this.#caption.element);
    this.element = make(
      'main',
      { class: 'asset' },
      this.#view,
      this.#room,
      this.#heading.element,
      make('div', { class: 'corner' }, surfaceButton()),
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

  get view(): HTMLElement {
    return this.#view;
  }

  get fit(): number {
    return this.#fit;
  }

  /** A height in pixels as the stage takes it. */
  fill(px: number): number {
    this.#loosen(px);
    return px / this.#side;
  }

  /** The middle of the picture on the screen. */
  get middle(): { x: number; y: number } {
    const box = this.#view.getBoundingClientRect();
    return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
  }

  /**
   * Put it on the page: as tall as fits, or as it was in the library if that is where it comes from. The page has to be in
   * the document by now, because the words are measured first and the picture gets the room that they leave.
   */
  open(from?: Coming): void {
    const { address } = this.#options;
    this.#hold(this.#world.root);
    this.#say(from?.px ?? 0);
    this.#measure();
    const side = this.#lay();
    this.#stage = new Stage({
      host: this.#view,
      world: this.#world,
      clock: this.clock,
      layers: [this.#stopwatch.under, inkLayer(), this.#stopwatch.over],
      fill: (from?.px ?? this.#fit) / side,
    });
    this.#loosen(from?.px ?? this.#fit);
    this.#take({ hand: from?.hand, ...address });
    if (from) this.#stage.shot(from.seconds);
    this.#ends.push(
      controls(this.#stage, { onTouch: () => {} }),
      this.#stage.onPicture((picture) => this.#show(picture)),
    );
    const refit = (): void => this.#refit();
    const watch = new ResizeObserver(refit);
    watch.observe(this.#room);
    // the words take up another room once their own type is there
    document.fonts.addEventListener('loadingdone', refit);
    this.#ends.push(
      () => watch.disconnect(),
      () => document.fonts.removeEventListener('loadingdone', refit),
    );
  }

  /** The state of the page, for its address. */
  get address(): AssetAddress {
    const { camera } = this.#stage;
    const { ago } = this.clock;
    const dial = this.#world.dialOf(this.#world.root);
    const at = this.#standpoint(camera.standpoint);
    return {
      page: 'asset',
      id: this.id,
      ago: ago === within(this.facts, 0) ? undefined : ago,
      complexity: dial === 0 ? undefined : dial,
      at,
      hand: this.#handled,
      maker: this.#maker.open || undefined,
    };
  }

  /** What the reader has done to it, if they have done anything and it has come to rest since. */
  get #handled(): unknown {
    const { root } = this.#world;
    const state = this.#world.handOf(root);
    const start = this.#options.library.get(this.id)?.form.hand?.start;
    if (state === start || performance.now() - this.#hand.at < STEADY) return undefined;
    // a very long address would be of no use to anybody
    return (JSON.stringify(state)?.length ?? LONG) < LONG ? state : undefined;
  }

  /** Be as an address says. */
  go(address: AssetAddress): void {
    this.clock.set(address.ago ?? within(this.facts, 0));
    if (!address.at) this.#goTo('', this.#fit, 0);
    this.#take(address);
    this.#stage.wake();
  }

  /** What a key does that is not the picture's own. Says whether it did anything. */
  key(event: KeyboardEvent): boolean {
    if (event.key === 'Escape') {
      if (this.#notes.open) this.#notes.close();
      else if (this.#maker.open) this.#maker.put(false);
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
    this.#rest.end();
    this.#maker.end();
    for (const end of this.#ends) end();
    this.#stage.end();
    this.element.remove();
  }

  // ---------------------------------------------------------------------------------------------------- where things are

  get #side(): number {
    return Math.min(this.#view.clientWidth, this.#view.clientHeight);
  }

  /** Leave room for the longest caption there will be. */
  #measure(): void {
    this.#words.style.setProperty('--kept', `${this.#caption.tallest(allSaid(this.facts))}px`);
  }

  /** Lay the stage so that its middle is in the middle of what the words leave. Gives its shorter side. */
  #lay(): number {
    const box = this.#room.getBoundingClientRect();
    const page = this.element.getBoundingClientRect();
    const room: Room = {
      left: box.left - page.left,
      top: box.top - page.top,
      width: box.width,
      height: box.height,
    };
    const ground = groundFor(room, page);
    const { style } = this.#view;
    style.left = `${ground.left}px`;
    style.top = `${ground.top}px`;
    style.width = `${ground.width}px`;
    style.height = `${ground.height}px`;
    this.#fit = fitIn(this.facts, room);
    return Math.min(ground.width, ground.height);
  }

  /** The window has another size, or the words need more of it. What is on its way is let come to its end first. */
  #refit(): void {
    const { camera } = this.#stage;
    if (camera.flying) {
      setTimeout(() => this.#refit(), 100);
      return;
    }
    const share = camera.frame.px / this.#fit;
    const before = this.#fit;
    this.#measure();
    this.#lay();
    if (this.#fit === before) return;
    // the camera hears of the new size from the stage. What was fitted to the room is fitted to it again.
    requestAnimationFrame(() => {
      if (camera.held === this.#world.root && Math.abs(share - 1) < 0.02) this.#goTo('', this.#fit, 0);
    });
  }

  /** Let the camera go as far out as this height, and no further than is of use. */
  #loosen(px: number): void {
    const least = Math.min(px, this.#fit * 0.4) / this.#side;
    this.#stage.camera.limits = { ...this.#stage.camera.limits, out: least * 0.98 };
  }

  #goTo(path: string, px = this.#fitOf(path), seconds?: number): void {
    this.#stage.go(path, { fill: this.fill(px), ...(seconds === undefined ? {} : { seconds }) });
  }

  /** How tall to show a part, or the whole of it. */
  #fitOf(path: string): number {
    const node = this.#world.find(path);
    if (!node || node === this.#world.root) return this.#fit;
    const { width, height } = this.#room.getBoundingClientRect();
    return fitIn(node.facts, { left: 0, top: 0, width, height });
  }

  /** Where the reader stands, or nothing if it is where the page begins. */
  #standpoint(at: Standpoint): Standpoint | undefined {
    const usual = this.#fit / this.#side;
    const same = at.in === '' && Math.abs(at.size / usual - 1) < 0.02 && Math.hypot(at.x, at.y) < 0.01;
    return same ? undefined : at;
  }

  #take({ complexity, at, hand, maker }: AssetAddress): void {
    const { root } = this.#world;
    this.#world.setDial(root, complexity ?? 0);
    if (at) {
      this.#loosen(at.size * this.#side);
      this.#stage.camera.stand(at);
    }
    const start = this.#options.library.get(this.id)?.form.hand?.start;
    if (hand !== undefined) this.#world.setHand(root, hand);
    else if (this.#world.handOf(root) !== start) this.#world.setHand(root, start);
    this.#maker.put(maker ?? false);
  }

  // --------------------------------------------------------------------------------------------------- as it is now drawn

  #show(picture: Picture): void {
    const { held, frame } = this.#stage.camera;
    const { ago } = this.clock;
    const dial = this.#world.dialOf(held);
    this.#hold(held);
    this.#say(frame.px);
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

  /** The camera has taken hold of a part, or of the whole. */
  #hold(held: Node): void {
    if (held === this.#held) return;
    this.#held = held;
    this.#dial.lay(held.facts.changes?.complexity ?? []);
  }

  /** What there is to say of what the camera holds, when it is so tall. */
  #say(px: number): void {
    const held = this.#held!;
    const { ago, pace } = this.clock;
    const dial = this.#world.dialOf(held);
    const hand = this.#options.library.get(held.facts.id)?.form.hand;
    this.#heading.show(held, ago);
    this.#invitations.show({ held, ago, pace, px, hint: hand?.hint });
    this.#caption.show(this.#teller.tell(held.facts, standing(ago, px, dial)));
    this.#dial.show(dial);
  }

  /** Nothing has moved for a moment. */
  #settled(): void {
    const { camera } = this.#stage;
    // what has been thrown comes to rest a little later, or never, as a pendulum
    if (performance.now() - this.#hand.at < STEADY && this.#hand.looks++ < 10) this.#rest.stir();
    if (camera.held === this.#world.root && camera.frame.px < this.#fit * LEFT && !this.#maker.open) {
      this.#options.onLeave();
      return;
    }
    const said = this.#caption.said;
    const words = `${heading(camera.held.facts.name)}. ${said?.words ?? ''}`;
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
