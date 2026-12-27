export type Builder = { id: string; name: string; role: string; from: string; text: string; /** what the photo shows, for people who do not see it */ alt: string };

/**
 * The three builders on the page "About us".
 * EXAMPLES, not real people of this project: names, places and texts are invented, the photos are free photos from Unsplash.
 * Before the site goes online the client has to send the real names, photos and texts (see "Before launch" in the README).
 * Change a photo: put it in v3/renders/pictures/builders/{id}.png (upright, 4:5), then `node pictures.mjs builders` in v3/website-tools.
 */
export const BUILDERS: Builder[] = [
  { id: "european", name: "Lukas Brenner", role: "Master builder, structure", from: "Zurich, Switzerland", text: "Lukas built the tower itself: forty floors, and the terrace that goes around each of them. He was here on the first day of the work, and on the last.", alt: "Lukas Brenner, with round glasses, a short beard and a dark work jacket, looks to the side" },
  { id: "asian", name: "Adrian Tan", role: "Master builder, interiors", from: "Singapore", text: "Adrian finished the homes: the wood, the stone and the light of all eight interiors. He checked every floor himself before the work was finished.", alt: "Adrian Tan, with black glasses and a dark suit, looks out of the picture to the right" },
  { id: "american", name: "Andre Coleman", role: "Construction manager", from: "Chicago, United States", text: "Andre held everything together: the glass, the garden and the water, and the people who worked on them. He handed over the finished tower.", alt: "Andre Coleman, in a blue blazer and a white shirt, stands with crossed arms before a light wall" },
];
