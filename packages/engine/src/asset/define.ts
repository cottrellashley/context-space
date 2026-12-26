import type { Asset, Data, Facts, Form, Values } from './types.ts';

/**
 * Write down what an asset is. The function changes nothing: it is there so that the names and the kinds of the
 * values are known to the drawing, and so that a slip shows up while it is being written.
 */
export const facts = <V extends Values>(given: Facts<V>): Facts<V> => given;

/** Put the two halves of an asset together. */
export const asset = <V extends Values, H = undefined, D extends Data = Data>(
  given: Facts<V>,
  form: Form<V, H, D>,
): Asset<V, H, D> => ({ facts: given, form });
