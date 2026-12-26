import { afterAll, afterEach, beforeAll, expect } from 'vitest';
import { type Lab, startLab, type Tab } from './browser.ts';

/** A browser for the tests of one file. Every page that a test opens is closed after it, and must have had no errors. */
export function useLab(args?: string[]): Lab['open'] {
  let lab: Lab;
  let tabs: Tab[] = [];
  beforeAll(async () => {
    lab = await startLab(args);
  });
  afterAll(() => lab?.close());
  afterEach(async () => {
    const errors = tabs.flatMap((tab) => tab.errors);
    await Promise.all(tabs.map((tab) => tab.close()));
    tabs = [];
    expect(errors).toEqual([]);
  });
  return async (...how) => {
    const tab = await lab.open(...how);
    tabs.push(tab);
    return tab;
  };
}
