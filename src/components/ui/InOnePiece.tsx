/**
 * The browser may show a page while half of its text is still on the way: first only the menu, a moment later the words.
 * This asks it to wait for the element with this id, so menu and words come in one picture.
 * Measured on 30 December 2026: with it 49 of 50 runs of the phone speed test had 100, without it 2 of 12 fell to 85.
 * The other half of the same repair is lib/firstPicture.ts. Browsers that do not know it show the page as before.
 */
export function InOnePiece({ id }: { id: string }) {
  return <link rel="expect" href={`#${id}`} blocking="render" />;
}
