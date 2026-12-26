/**
 * The name of an asset as it stands by itself, under a drawing or at the head of a page. In a sentence it is "a stone" and
 * "the Earth". By itself it is "Stone" and "The Earth".
 */
export function heading(name: string): string {
  const bare = name.replace(/^an? /, '');
  return bare.charAt(0).toUpperCase() + bare.slice(1);
}
