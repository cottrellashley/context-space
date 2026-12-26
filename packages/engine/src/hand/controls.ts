import type { Stage } from '../stage/stage.ts';
import type { Body } from '../world/world.ts';
import { fingers } from './fingers.ts';
import { grip } from './grip.ts';
import { keys } from './keys.ts';
import { listen } from './listen.ts';
import { wheel } from './wheel.ts';

export interface ControlOptions {
  /** Scrolling and dragging up and down move through time. Turn it off where the page itself has to scroll. */
  readonly time?: boolean;
  /** Two fingers, or a wheel with a key held, go in and out. */
  readonly depth?: boolean;
  /** Assets can be taken hold of. */
  readonly hands?: boolean;
  /** A touch on something, or on nothing. Left out, a thing that is touched is chosen. */
  readonly onTouch?: (body: Body | undefined) => void;
}

/**
 * The two controls of the site, and the hand. Up and down is time, and closer and further is depth. One finger moves
 * time, two go in and out, and a thing that can be handled is handled by dragging it. The same holds for a wheel, a
 * trackpad and the keyboard. What is given back takes the controls off the stage again.
 */
export function controls(stage: Stage, options: ControlOptions = {}): () => void {
  const { host } = stage;
  const all: Required<ControlOptions> = {
    time: true,
    depth: true,
    hands: true,
    onTouch: (body) => {
      stage.chosen = body?.path;
    },
    ...options,
  };
  const held = grip(stage);
  const touched = fingers(stage, held, all);
  const rolled = wheel(stage, all, touched.pressed);
  const deaf = listen(host, [...touched.ears, ...rolled.ears, ...keys(stage, held, all)]);
  const undress = dress(host, all);
  return () => {
    deaf();
    rolled.end();
    undress();
  };
}

/** Tell the browser what to leave to the stage, and put it back afterwards. */
function dress(host: HTMLElement, { time, depth, hands }: Required<ControlOptions>): () => void {
  const style = host.style as CSSStyleDeclaration & Record<string, string>;
  const wear: Readonly<Record<string, string>> = {
    // a page that has to scroll goes on doing so under a finger that moves up or down
    touchAction: time ? 'none' : depth ? 'pan-y' : hands ? 'pan-y pinch-zoom' : 'auto',
    // a finger that rests must not begin to select words, or bring up what a phone has to say about them
    userSelect: 'none',
    webkitUserSelect: 'none',
    webkitTouchCallout: 'none',
    webkitTapHighlightColor: 'transparent',
    cursor: style.cursor,
  };
  const before = Object.keys(wear).map((name) => [name, style[name]] as const);
  Object.assign(style, wear);
  const tab = host.getAttribute('tabindex');
  if (tab === null) host.tabIndex = 0;
  return () => {
    for (const [name, was] of before) if (was !== undefined) style[name as 'cursor'] = was;
    if (tab === null) host.removeAttribute('tabindex');
  };
}
