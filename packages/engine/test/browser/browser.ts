/**
 * A real browser for the half of the engine that touches the page. The page is served by Vite straight from the source,
 * and fingers, wheels and keys go in through the browser's own door, so what is tested is what a reader does.
 */
import { fileURLToPath } from 'node:url';
import {
  type Browser,
  type BrowserContextOptions,
  type CDPSession,
  chromium,
  type Page,
} from 'playwright-core';
import { createServer, type ViteDevServer } from 'vite';
import { watch } from './watch.ts';

/** A phone of today: 390 by 844, three pixels to one, and fingers. */
export const PHONE = {
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 3,
  hasTouch: true,
  isMobile: true,
} satisfies BrowserContextOptions;

export const DESK = {
  viewport: { width: 1360, height: 850 },
  deviceScaleFactor: 1,
} satisfies BrowserContextOptions;

/** The browser that is named, or the one Playwright finds, or the Chrome that is on the machine. */
async function launch(args: string[]): Promise<Browser> {
  const named = process.env.HKP_BROWSER;
  if (named) return chromium.launch({ executablePath: named, args });
  try {
    return await chromium.launch({ args });
  } catch (error) {
    if (!String(error).includes("Executable doesn't exist")) throw error;
    return chromium.launch({ channel: 'chrome', args });
  }
}

export interface Lab {
  readonly browser: Browser;
  /** An empty page with the engine on it, as `window.lab`. See `page/lab.ts`. */
  open(options?: BrowserContextOptions, how?: { readonly still?: boolean }): Promise<Tab>;
  close(): Promise<void>;
}

export interface Tab {
  readonly page: Page;
  readonly cdp: CDPSession;
  readonly fingers: Fingers;
  /** What went wrong on the page: errors, and what was written to the console as one. */
  readonly errors: string[];
  close(): Promise<void>;
}

export async function startLab(args: string[] = []): Promise<Lab> {
  const root = fileURLToPath(new URL('./page', import.meta.url));
  const server: ViteDevServer = await createServer({
    root,
    configFile: false,
    logLevel: 'error',
    appType: 'mpa',
    cacheDir: fileURLToPath(new URL('../../../../node_modules/.vite-lab', import.meta.url)),
    server: { host: '127.0.0.1', port: 0, hmr: false, watch: null },
    optimizeDeps: { noDiscovery: true, include: [] },
  });
  await server.listen();
  const address = server.resolvedUrls!.local[0]!;
  const browser = await launch(args);
  return {
    browser,
    async open(options = PHONE, { still = false } = {}) {
      const context = await browser.newContext({
        ...options,
        reducedMotion: still ? 'reduce' : 'no-preference',
      });
      const page = await context.newPage();
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(String(error)));
      page.on('console', (message) => {
        if (message.type() === 'error') errors.push(message.text());
      });
      await page.addInitScript(watch);
      await page.goto(address);
      await page.waitForFunction(() => 'lab' in window);
      const cdp = await context.newCDPSession(page);
      return { page, cdp, fingers: new Fingers(cdp), errors, close: () => context.close() };
    },
    async close() {
      await browser.close();
      await server.close();
    },
  };
}

export type Spot = readonly [x: number, y: number];

/**
 * Fingers on the glass. Each has a number of its own. They carry their own time: the browser tells the page when a
 * touch was made and not when it was dealt with, so a throw has the speed it was given on a machine that is busy too.
 */
export class Fingers {
  readonly #cdp: CDPSession;
  readonly #down = new Map<number, Spot>();
  #time = 0;

  constructor(cdp: CDPSession) {
    this.#cdp = cdp;
  }

  async down(id: number, at: Spot): Promise<void> {
    this.#begin();
    this.#down.set(id, at);
    await this.#send('touchStart', [...this.#down]);
  }

  /** Move any of the fingers that are down, some milliseconds after whatever they did last. */
  async move(to: Readonly<Record<number, Spot>>, ms = 16): Promise<void> {
    this.wait(ms);
    for (const [id, at] of Object.entries(to)) this.#down.set(Number(id), at);
    await this.#send('touchMove', [...this.#down]);
  }

  async up(id: number, ms = 0): Promise<void> {
    this.wait(ms);
    const at = this.#down.get(id)!;
    this.#down.delete(id);
    await this.#send('touchEnd', [[id, at]]);
  }

  /** The system takes the fingers away, as when a reader swipes to another app. */
  async cancel(): Promise<void> {
    this.#down.clear();
    await this.#send('touchCancel', []);
  }

  /** Nothing moves for a while. */
  wait(ms: number): void {
    this.#time += ms / 1000;
  }

  /** One finger along a line at an even pace, and lifted without stopping. */
  async swipe(
    from: Spot,
    to: Spot,
    options: { ms?: number; steps?: number; rest?: number } = {},
  ): Promise<void> {
    const { ms = 160, steps = 10, rest = 0 } = options;
    await this.down(1, from);
    for (let i = 1; i <= steps; i++) {
      const u = i / steps;
      await this.move({ 1: [from[0] + (to[0] - from[0]) * u, from[1] + (to[1] - from[1]) * u] }, ms / steps);
    }
    await this.up(1, rest);
  }

  async tap(at: Spot): Promise<void> {
    await this.down(1, at);
    await this.up(1, 40);
  }

  #begin(): void {
    // the first finger sets the time, and what follows is counted from it
    if (this.#down.size === 0) this.#time = Math.max(this.#time + 0.001, Date.now() / 1000);
  }

  async #send(type: 'touchStart' | 'touchMove' | 'touchEnd' | 'touchCancel', points: [number, Spot][]) {
    await this.#cdp.send('Input.dispatchTouchEvent', {
      type,
      touchPoints: points.map(([id, [x, y]]) => ({ id, x, y })),
      timestamp: this.#time,
    });
  }
}
