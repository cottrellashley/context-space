const SMALL = (
  'no one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen ' +
  'seventeen eighteen nineteen'
).split(' ');
const TENS = '- - twenty thirty forty fifty sixty seventy eighty ninety'.split(' ');

/** A number as it is said: 116 is "a hundred and sixteen". From a thousand on it is written in figures. */
export function inWords(n: number): string {
  if (n < 20) return SMALL[n]!;
  if (n < 100) return TENS[Math.trunc(n / 10)]! + (n % 10 ? `-${SMALL[n % 10]}` : '');
  if (n >= 1000) return n.toLocaleString('en-GB');
  const hundreds = `${n < 200 ? 'a' : SMALL[Math.trunc(n / 100)]} hundred`;
  return n % 100 ? `${hundreds} and ${inWords(n % 100)}` : hundreds;
}
