import { hasPools, homeOf, type HomeKey } from "./floors";

/** The rooms, as they are on floor 18. The walls are the same on every floor. x and y are metres on the plan, seen from the lake side. */
export type Room = { id: string; name: string; area: number; box: [number, number, number, number] | null; label: [number, number]; image: string; focus: string; side: "lake" | "garden" | "all"; text: string };

export const ROOMS: Room[] = [
  { id: "great-room", name: "Great Room", area: 107, box: [-6.2, 8, -10.2, -2.6], label: [0.9, -4], image: "/img/rooms/great-room.webp", focus: "66% 50%", side: "lake", text: "Two seating areas and a grand piano, with the lake along the whole glass side." },
  { id: "dining-room", name: "Dining Room", area: 64, box: [8, 18.6, -10.2, -3], label: [13.4, -9], image: "/img/rooms/dining-room.webp", focus: "66% 50%", side: "lake", text: "A walnut table for twelve, in front of the lake and the mountains." },
  { id: "show-kitchen", name: "Show Kitchen", area: 55, box: [8, 18.6, -3, 2.2], label: [15.2, -1.9], image: "/img/rooms/show-kitchen.webp", focus: "56% 50%", side: "lake", text: "A stone island with six seats. A second kitchen for the chef is next door." },
  { id: "master-bedroom", name: "Master Bedroom", area: 79, box: [-18.6, -6.2, -10.2, -2.8], label: [-12.2, -7.9], image: "/img/rooms/master-bedroom.webp", focus: "34% 50%", side: "lake", text: "Wake up to the lake. With its own sitting area, dressing room and bathroom." },
  { id: "master-bathroom", name: "Master Bathroom", area: 31, box: [-18.6, -11.4, -2.8, 1.6], label: [-14.6, -0.9], image: "/img/rooms/master-bathroom.webp", focus: "48% 50%", side: "lake", text: "A tub by the window, two basins and a walk-in shower." },
  { id: "bedroom-02", name: "Bedroom 02", area: 24, box: [-18.6, -12.4, 4.4, 10.2], label: [-15.4, 7.6], image: "/img/rooms/bedroom-02.webp", focus: "70% 50%", side: "garden", text: "Warm clay tones, with its own bathroom and wardrobe room." },
  { id: "bedroom-03", name: "Bedroom 03", area: 31, box: [-12.4, -6.2, 5.2, 10.2], label: [-9.4, 8.6], image: "/img/rooms/bedroom-03.webp", focus: "34% 50%", side: "garden", text: "Dusk blue and charcoal, with its own bathroom." },
  { id: "bedroom-04", name: "Bedroom 04", area: 29, box: [6.4, 12.2, 5.2, 10.2], label: [9.4, 8.4], image: "/img/rooms/bedroom-04.webp", focus: "52% 50%", side: "garden", text: "The guest suite, with its own bathroom." },
  { id: "library", name: "Library", area: 29, box: [-6.2, -0.4, 5.2, 10.2], label: [-3.3, 6.4], image: "/img/rooms/library.webp", focus: "62% 50%", side: "garden", text: "A lit walnut book wall and a desk by the window." },
  { id: "cinema", name: "Cinema", area: 34, box: [-0.4, 6.4, 5.2, 10.2], label: [2.6, 8.2], image: "/img/rooms/cinema.webp", focus: "62% 50%", side: "garden", text: "Eight deep seats, soft walls and a ceiling of small lights." },
  { id: "wellness-room", name: "Wellness Room", area: 39, box: [12.2, 18.6, 2.2, 10.2], label: [15.6, 6.4], image: "/img/rooms/wellness-room.webp", focus: "50% 55%", side: "garden", text: "Space for training, a sauna and massage, next to the terrace." },
  { id: "terrace", name: "Terrace", area: 280, box: null, label: [-1.5, -12.6], image: "/img/rooms/terrace.webp", focus: "48% 60%", side: "all", text: "Wraps the whole home. On the lake side: two chairs, a private pool and the sunset." },
];

const LOC = [-19.5, -47, 47];
const AIM = [0, -0.6, 0];
const norm = (v: number[]) => { const l = Math.hypot(...v); return v.map((n) => n / l); };
const cross = (a: number[], b: number[]) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const FW = norm(AIM.map((n, i) => n - LOC[i]));
const RT = norm(cross(FW, [0, 0, 1]));
const UP = cross(RT, FW);
const dot = (a: number[], b: number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
/** Place of a point of the plan inside the opened-floor picture, in per cent. Uses the same camera as Blender. */
export function onPlan([x, y]: [number, number], z = 1.5) {
  const v = [x - LOC[0], y - LOC[1], z - LOC[2]];
  const k = (50 / 36) / dot(v, FW);
  return { left: `${(50 + dot(v, RT) * k * 100).toFixed(2)}%`, top: `${(50 - dot(v, UP) * k * (16 / 9) * 100).toFixed(2)}%` };
}

/** parts of the home without an entry in the list, for the walk */
const EXTRA: Record<string, { name: string; text: string }> = {
  gallery: { name: "Gallery", text: "The lift opens straight into your home. The lake is the first thing you see." },
  dressing: { name: "Dressing Room", text: "Between the bedroom and the bathroom, with lit shelves and an island in stone." },
  hall: { name: "Garden Hall", text: "Bedrooms, library, cinema and wellness lie along the quiet side of the home." },
  balcony: { name: "Balcony", text: "Two chairs, the lake and the mountains." },
};
/** without the glass pools: they stand only on the Pool Floors */
const DRY = { terrace: { name: "Terrace", text: "Wraps the whole home. On the lake side: two chairs, planting and the sunset." } } as Record<string, { name: string; text: string }>;
/** the other interiors have their own words */
const OTHER: Partial<Record<HomeKey, Record<string, string>>> = {
  timber: {
    gallery: "The lift opens between walls of lake stone. The lake is the first thing you see.",
    "great-room": "Saddle leather around a long fire, under beams of cedar, with the lake along the whole glass side.",
    "dining-room": "One long oak table for twelve, in front of the lake and the mountains.",
    "show-kitchen": "An island with a thick oak top and six leather stools. A second kitchen for the chef is next door.",
    "master-bedroom": "A bed against a wall of cedar, and a stone fireplace with the lake beside it.",
    "master-bathroom": "A wooden soaking tub by the window, two stone basins and a wall of cedar.",
    dressing: "Between the bedroom and the bathroom, with lit oak shelves and an island in dark stone.",
    "bedroom-02": "Forest green and pale wool, with its own bathroom and wardrobe room.",
    "bedroom-03": "Charred wood and leather, with a desk by the window and its own bathroom.",
    "bedroom-04": "The guest suite: a four-poster bed in oak, with its own bathroom.",
    library: "A wall of books with a ladder, a long desk and two leather armchairs.",
    cinema: "Eight deep leather seats, dark walls and a ceiling of small lights.",
    "wellness-room": "A cedar sauna, a massage table and space for training, next to the terrace.",
    terrace: "Wraps the whole home. Timber screens give shade, and two chairs face the sunset.",
  },
  garden: {
    gallery: "The lift opens between ferns and pressed plants. The lake is the first thing you see.",
    "great-room": "Linen and cane chairs under a ceiling of oak slats, a wall that grows, and the lake along the whole glass side.",
    "dining-room": "One long oval oak table for twelve, with herbs down the middle and the lake in front.",
    "show-kitchen": "A white island with oak slats and six woven stools, fresh herbs on a shelf above. A second kitchen for the chef is next door.",
    "master-bedroom": "A bed against a sage green wall, and a small winter garden with two cane chairs by the lake.",
    "master-bathroom": "An oval terrazzo tub by the window, next to a wall of living plants.",
    dressing: "Between the bedroom and the bathroom, with lit oak shelves and an island in terrazzo.",
    "bedroom-02": "Terracotta and white linen, with a hanging cane chair by the window and its own bathroom.",
    "bedroom-03": "Deep forest green and light oak, with a desk by the window and its own bathroom.",
    "bedroom-04": "The guest suite: a wall of painted leaves, tone in tone, with its own bathroom.",
    library: "An oak book wall, a round desk and a collection of pressed plants.",
    cinema: "Eight deep seats in green, walls of oak slats and a ceiling of small lights.",
    "wellness-room": "Space for training, a sauna and massage, next to the green terrace.",
    terrace: "Wraps the whole home, with the thickest planting of the tower. Two chairs face the sunset.",
  },
  wave: {
    gallery: "The lift opens to pale walls that move like water. The lake is the first thing you see.",
    "great-room": "One long curved sofa in front of a wall of plaster waves, with the lake along the whole glass side.",
    "dining-room": "A table like a flat stone from the lake, with twelve round chairs.",
    "show-kitchen": "An island without a single corner and six round stools. A second kitchen for the chef is next door.",
    "master-bedroom": "A soft round bed against a wave in sea green, and two round chairs by the lake.",
    "master-bathroom": "A tub shaped like a shell by the window, and a floor of fine terrazzo.",
    dressing: "Between the bedroom and the bathroom, with lit shelves and a rounded island.",
    "bedroom-02": "Deep sea green, with a headboard like an open shell and its own bathroom.",
    "bedroom-03": "A wall like sand after the tide, with a rounded desk by the window and its own bathroom.",
    "bedroom-04": "The guest suite: warm sand walls in long soft folds, with its own bathroom.",
    library: "A lit book wall, a rounded desk and four round pictures of sand and water.",
    cinema: "Eight deep seats, walls in soft dark folds and a ceiling of small lights.",
    "wellness-room": "Space for training, a sauna and massage, next to the terrace.",
    terrace: "Wraps the whole home. Round bowls with plants stand like pebbles, and two chairs face the sunset.",
  },
  stone: {
    gallery: "The lift opens in front of a wall of rammed earth. The lake is the first thing you see.",
    "great-room": "A long fire in a wall of split limestone, leather and wool around it, and the lake along the whole glass side.",
    "dining-room": "A table cut from one plate of black marble, with twelve leather chairs in front of the lake.",
    "show-kitchen": "An island in black marble with six leather stools. A second kitchen for the chef is next door.",
    "master-bedroom": "A bed on a stone base, a long leather back, and a wall of split limestone behind it.",
    "master-bathroom": "A tub hewn from one block of stone by the window, and a floor of dark slate.",
    dressing: "Between the bedroom and the bathroom, with lit dark shelves and an island in black marble.",
    "bedroom-02": "Rammed earth with light behind it, with its own bathroom and wardrobe room.",
    "bedroom-03": "Large plates of lava stone, with a desk by the window and its own bathroom.",
    "bedroom-04": "The guest suite: a round arch of pale stone with light around it, and its own bathroom.",
    library: "Books on dark iron shelves, a marble desk and a wall of rammed earth.",
    cinema: "Eight deep seats between walls of lava stone, under a ceiling of small lights.",
    "wellness-room": "Space for training, a sauna and massage, next to the terrace.",
    terrace: "Wraps the whole home. Stones from the lake and tall grasses line the edge, and two chairs face the sunset.",
  },
  horizon: {
    gallery: "The lift opens between long white walls. The lake is the first thing you see.",
    "great-room": "Low sofas, two day beds and a telescope for the far shore. Nothing stands higher than the line of the lake.",
    "dining-room": "A thin white table for twelve, with low things on it, so that nothing hides the view.",
    "show-kitchen": "A long white island that floats on light, with six stools. A second kitchen for the chef is next door.",
    "master-bedroom": "A wide low bed that floats above the floor, and a long sofa that looks out to the lake.",
    "master-bathroom": "A slim tub along the window, one long basin for two and a wall in pale blue stone.",
    dressing: "Between the bedroom and the bathroom, with lit ash shelves and a white island.",
    "bedroom-02": "Hills in the morning mist cover the whole wall behind the bed. With its own bathroom.",
    "bedroom-03": "Wide boards of pale ash, with a desk by the window and its own bathroom.",
    "bedroom-04": "The guest suite: a night blue wall with one line of light, like the hour after sunset. With its own bathroom.",
    library: "A white book wall, a long slim desk and two wide pictures of the lake.",
    cinema: "Eight deep seats, night blue walls and a ceiling of small lights.",
    "wellness-room": "Space for training, a sauna and massage, next to the terrace.",
    terrace: "Wraps the whole home. Low grasses in long white troughs keep the view open, and two chairs face the sunset.",
  },
  sky: {
    gallery: "The lift opens between tall plates of lit onyx. The lake is the first thing you see.",
    "great-room": "A round velvet sofa under a cloud of glass lights, a wall of lit onyx, and the lake far below.",
    "dining-room": "An oval table in black marble on two brass feet, with twelve velvet chairs above the lake.",
    "show-kitchen": "A bar with a front of lit onyx and six stools. A second kitchen for the chef is next door.",
    "master-bedroom": "A velvet bed against midnight silk with fine lines of gold, and two chairs by the lake.",
    "master-bathroom": "A black tub on a ring of brass by the window, between dark marble and lit onyx.",
    dressing: "Between the bedroom and the bathroom, with lit black shelves and an island in dark marble.",
    "bedroom-02": "Champagne velvet and bronze mirror, with its own bathroom and wardrobe room.",
    "bedroom-03": "Plum velvet in squares with thin brass lines, a desk by the window and its own bathroom.",
    "bedroom-04": "The guest suite: a moon of lit onyx rises behind the bed. With its own bathroom.",
    library: "A black book wall with brass, a marble desk and three pictures of the night.",
    cinema: "Eight deep seats, plum walls and a ceiling of small lights.",
    "wellness-room": "Space for training, a sauna and massage, beside a plate of lit onyx.",
    terrace: "Wraps the whole home, high above the lake. Two chairs face the sunset.",
  },
  crown: {
    gallery: "The lift opens between carved panels, marble and gold. The lake is the first thing you see.",
    "great-room": "A marble fireplace, crystal chandeliers and a grand piano, with the lake along the whole glass side.",
    "dining-room": "A walnut table for twelve under two crystal chandeliers, in front of the lake and the mountains.",
    "show-kitchen": "Carved ivory fronts and an island in white marble, with six seats. A second kitchen for the chef is next door.",
    "master-bedroom": "A bed under a golden crown with silk to both sides, blue damask walls and a sitting area by the lake.",
    "master-bathroom": "A tub on golden feet by the window, marble arches and a washstand for two.",
    dressing: "Between the bedroom and the bathroom, with lit shelves, a marble island and a crystal light.",
    "bedroom-02": "Sage green damask and parquet, with its own bathroom and wardrobe room.",
    "bedroom-03": "Golden damask, a writing desk under a painting of the lake, and its own bathroom.",
    "bedroom-04": "The guest suite: wine red damask and a bed under a golden crown, with its own bathroom.",
    library: "Walnut panels, a fireplace in black marble, a desk and a chess table.",
    cinema: "Eight deep leather seats, wine red velvet with golden cords and a ceiling of small lights.",
    "wellness-room": "Space for training, a sauna and massage, under a crystal light.",
    terrace: "Wraps the whole home. Stone urns with clipped green line the edge, and two chairs face the sunset.",
  },
};
const plainText = (id: string, floor: number) => (hasPools(floor) ? undefined : DRY[id]) ?? EXTRA[id] ?? ROOMS.find((r) => r.id === id) ?? ROOMS[0];
/** name and words for a place in the home of this floor */
export function placeText(id: string, floor = 18): { name: string; text: string } {
  const plain = plainText(id, floor);
  const text = OTHER[homeOf(floor)]?.[id];
  return text ? { name: plain.name, text } : plain;
}
/** finished pictures for visitors without 3D, from the home of this floor. "plan", "balcony" and "great-room-sunset" are pictures too */
export function roomPicture(id: string, floor: number): { image: string; focus: string } {
  const home = homeOf(floor);
  if (home !== "pool") return { image: `/img/rooms/${home}/${id}.webp`, focus: "50% 50%" };
  if (id === "balcony") return { image: "/img/places/balcony.webp", focus: "50% 50%" };
  return { image: `/img/rooms/${id}.webp`, focus: id === "great-room-sunset" ? "60% 50%" : (ROOMS.find((r) => r.id === id)?.focus ?? "50% 50%") };
}
/** the plan pictures of the newer homes are seen from the garden side, with the lake at the far edge */
export const planTurned = (floor: number) => homeOf(floor) !== "pool";
/** place of a room name on the plan picture of this floor */
export const planSpot = (r: Room, floor: number) => onPlan(planTurned(floor) ? [r.label[0], -r.label[1]] : r.label);
