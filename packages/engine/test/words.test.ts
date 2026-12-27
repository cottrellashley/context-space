import { type Form, form } from '@hkp/contract';
import { describe, expect, it } from 'vitest';
import { gasOf } from '../src/draw/words.ts';

describe('a shader', () => {
  it('lets a form use a name that the engine uses too', () => {
    const shader =
      'const NEVER = 3.0;\nfn medium(s: Stretch) -> Medium { return Medium(vec3f(NEVER), vec3f(0.0)); }';
    const mist: Form = form({
      ...{ id: 'mist', about: 'Mist', draws: [], asks: {} },
      parts: [{ draw: 'volume', within: { ball: 1 }, shader }],
    });
    const { code } = gasOf(mist, mist.parts[0] as never, 4);
    expect(code).toContain('const NEVER_own = 3.0;');
    expect(code).toContain('vec3f(NEVER_own)');
    expect(code.match(/const NEVER\b/g)).toHaveLength(1);
  });
});
