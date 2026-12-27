import type { Stage } from './stage.ts';
import { lasts, momentOf, type Story } from './story.ts';

export interface Playing {
  readonly story: Story;
  readonly scene: number;
  readonly sec: number;
  /** The eye is still on its way to the scene. */
  readonly coming: boolean;
  readonly held: boolean;
  readonly over: boolean;
}

/**
 * Tells a story on a stage. The clock of a scene only runs once the eye is there. The reader can hold it, go back and on,
 * or leave at any time, and whoever takes the view into their own hands holds the story by that.
 */
export class Teller {
  readonly #stage: Stage;
  readonly #tell: (now: Playing | undefined) => void;
  #now: Playing | undefined;
  #way: AbortController | undefined;

  constructor(stage: Stage, tell: (now: Playing | undefined) => void = () => {}) {
    this.#stage = stage;
    this.#tell = tell;
  }
  get now(): Playing | undefined {
    return this.#now;
  }
  play(story: Story): void {
    this.#to(story, 0);
  }
  /** Goes to another scene, and tells it from its beginning. */
  scene(i: number): void {
    if (this.#now && i >= 0 && i < this.#now.story.scenes.length) this.#to(this.#now.story, i);
  }
  /** Stops where it is, or goes on from there. Whoever has looked elsewhere meanwhile is taken back first. */
  hold(held: boolean, back = false): void {
    const n = this.#now;
    if (!n || n.held === held) return;
    if (!held && n.over) this.#to(n.story, 0);
    else if (!held && back) this.#to(n.story, n.scene, n.sec);
    else {
      // whoever holds it on the way has the view to themselves, and the journey is over
      if (held && n.coming) this.#way?.abort();
      this.#set({ ...n, held });
      if (!held && n.coming) this.#to(n.story, n.scene, n.sec);
    }
  }
  close(): void {
    this.#way?.abort();
    this.#set(undefined);
  }
  step(dt: number): void {
    const n = this.#now;
    if (!n || n.held || n.coming) return;
    const long = lasts(n.story.scenes[n.scene]!);
    const sec = Math.min(long, n.sec + dt);
    if (sec < long) this.#set({ ...n, sec }, true);
    else if (n.scene + 1 < n.story.scenes.length) this.#to(n.story, n.scene + 1);
    else this.#set({ ...n, sec, held: true, over: true });
  }

  #to(story: Story, scene: number, sec = 0): void {
    this.#way?.abort();
    const own = new AbortController();
    this.#way = own;
    const before = this.#now?.story === story ? this.#now.scene : undefined;
    this.#set({ story, scene, sec, coming: true, held: false, over: false });
    const { view } = story.scenes[scene]!;
    const same =
      before !== undefined &&
      before === scene - 1 &&
      JSON.stringify(story.scenes[before]!.view) === JSON.stringify(view);
    const there = (): void => {
      if (!own.signal.aborted && this.#now) this.#set({ ...this.#now, coming: false });
    };
    // nobody sets out for where they are
    if (same) there();
    else this.#stage.go(view, own.signal).then(there, () => {});
  }
  /** `quiet` is for a clock that went on and nothing else. */
  #set(now: Playing | undefined, quiet = false): void {
    this.#now = now;
    this.#stage.show(now && momentOf(now.story, now.scene, now.sec));
    if (!quiet) this.#tell(now);
  }
}
