export type Builder = { id: string; name: string; role: string; from: string; text: string; /** what the photo shows, for people who do not see it */ alt: string };

const FOLLOWS = "Placeholder: a figure with a safety helmet. The photo follows.";

/**
 * The three builders on the page "About us".
 * PLACEHOLDERS: "Lorem ipsum" names and drawn figures, so nobody takes them for real people. Roles, places and texts are drafts.
 * When the client sends the real people: change the names, texts and `alt` here, and put each photo in
 * v3/renders/pictures/builders/{id}.png (upright, 4:5), then `node pictures.mjs builders` in v3/website-tools.
 */
export const BUILDERS: Builder[] = [
  { id: "one", name: "Lorem Ipsum", role: "Master builder, structure", from: "Zurich, Switzerland", text: "Built the tower itself: forty floors, and the terrace that goes around each of them. Here on the first day of the work, and on the last.", alt: FOLLOWS },
  { id: "two", name: "Dolor Sit", role: "Master builder, interiors", from: "Singapore", text: "Finished the homes: the wood, the stone and the light of all eight interiors. Checked every floor in person before the work was finished.", alt: FOLLOWS },
  { id: "three", name: "Amet Consectetur", role: "Construction manager", from: "Chicago, United States", text: "Held everything together: the glass, the garden and the water, and the people who worked on them. Handed over the finished tower.", alt: FOLLOWS },
];
