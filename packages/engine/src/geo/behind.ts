/**
 * The part of a short straight way that is out of sight.
 *
 * What cannot be seen is what lies past the right edge and past the left edge as well, which is to say behind. `right` and
 * `left` say how far past each edge a point is, and are less than nothing before it. They change evenly along the way, so the
 * points where it goes out of sight and comes back are exact.
 */
export class Behind {
  /** Where it goes out of sight and where it comes back, as shares of the way. */
  leaves = 0;
  returns = 1;

  /** From a to b. Says whether any of it is out of sight. */
  hides(rightA: number, leftA: number, rightB: number, leftB: number): boolean {
    let leaves = 0;
    let returns = 1;
    if (rightA <= 0) {
      if (rightB <= 0) return false;
      leaves = rightA / (rightA - rightB);
    } else if (rightB <= 0) returns = rightA / (rightA - rightB);
    if (leftA <= 0) {
      if (leftB <= 0) return false;
      leaves = Math.max(leaves, leftA / (leftA - leftB));
    } else if (leftB <= 0) returns = Math.min(returns, leftA / (leftA - leftB));
    this.leaves = leaves;
    this.returns = returns;
    return leaves < returns;
  }
}
