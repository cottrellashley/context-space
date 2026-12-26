/** Waits for things to come to rest. */
export interface Rest {
  /** Something has moved. */
  stir(): void;
  /** Do what is waiting to be done now, if anything is. */
  now(): void;
  end(): void;
}

/**
 * Do something once nothing has moved for a while: write the address, or say aloud what has been reached. Neither should
 * happen at every picture.
 */
export function atRest(then: () => void, wait = 450): Rest {
  let timer = 0;
  let last = 0;
  const look = (): void => {
    const left = last + wait - performance.now();
    timer = left > 0 ? window.setTimeout(look, left) : 0;
    if (!timer) then();
  };
  return {
    stir() {
      last = performance.now();
      if (!timer) timer = window.setTimeout(look, wait);
    },
    now() {
      if (!timer) return;
      clearTimeout(timer);
      timer = 0;
      then();
    },
    end() {
      clearTimeout(timer);
      timer = 0;
    },
  };
}
