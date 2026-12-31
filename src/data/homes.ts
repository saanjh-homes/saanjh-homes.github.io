import { GROUPS, type HomeKey } from "./floors";
import { placeText, roomPicture } from "./rooms";

/** Words and colours of the eight homes, for the pages /homes and /homes/<key>. Floors, sizes and terraces come from floors.ts, the rooms from rooms.ts. */
type Words = {
  title: string;
  /** one sentence for cards and search engines */
  lead: string;
  story: [string, string];
  /** what one touches in this home, with the colour of it */
  materials: [name: string, colour: string][];
  /** the rooms in the slider over the whole screen, best first */
  show: string[];
};
const WORDS: Record<HomeKey, Words> = {
  garden: {
    title: "The Garden home",
    lead: "Light oak, linen and a wall that grows, closest to the garden and the fountain.",
    story: ["The lowest floors sit in the crowns of the trees. Inside, the garden simply goes on: a living wall in the great room, herbs on the kitchen shelf, ferns where the lift opens.", "Oak slats soften the light, and cane chairs stand where the morning sun arrives first."],
    materials: [["Oak slats", "#c8a97c"], ["Linen", "#e4dccb"], ["Sage plaster", "#8d9a7c"], ["Terracotta", "#b96a4b"]],
    show: ["great-room", "dining-room", "master-bathroom", "bedroom-04", "library", "terrace"],
  },
  timber: {
    title: "The Timber home",
    lead: "Cedar beams, saddle leather and a long fire, behind screens of timber.",
    story: ["Outside, timber screens stand along the terrace edge. Inside, cedar beams carry the same rhythm over a long open fire.", "It is the warmest home in the tower: leather that gets better with the years, lake stone at the door, and a soaking tub made of wood."],
    materials: [["Cedar", "#8f5431"], ["Saddle leather", "#a9592a"], ["Lake stone", "#7a756c"], ["Charred wood", "#2d2926"]],
    show: ["great-room-sunset", "library", "master-bedroom", "dining-room", "bedroom-04", "terrace"],
  },
  wave: {
    title: "The Wave home",
    lead: "Pale walls that move like water, and not a single hard corner.",
    story: ["On these floors the stone edge of the terrace rises and dips like a slow wave. The walls inside follow it, in soft white plaster and sea green.", "Even the kitchen island has no corner. The table is shaped like a flat stone from the lake."],
    materials: [["White plaster", "#ebe8e0"], ["Sea green", "#8fb7ad"], ["Fine terrazzo", "#d3d2cb"], ["Warm sand", "#d2c09f"]],
    show: ["great-room", "master-bathroom", "master-bedroom", "dining-room", "library", "terrace"],
  },
  pool: {
    title: "The Pool home",
    lead: "Private pools with a glass front on the terrace, and walnut and velvet inside.",
    story: ["Up to three pools stand on every one of these terraces, each with a front of clear glass. From the great room you look through the water to the lake.", "Inside it is calm and warm: walnut, olive velvet, clay, and a grand piano by the window."],
    materials: [["Walnut", "#6d472e"], ["Olive velvet", "#5b6130"], ["Clay", "#c47650"], ["Travertine", "#d9ceba"]],
    show: ["great-room-sunset", "terrace", "master-bedroom", "dining-room", "library", "master-bathroom"],
  },
  stone: {
    title: "The Stone home",
    lead: "Split limestone, rammed earth and black marble around a long fire.",
    story: ["Stone walls run from the living rooms out to the terrace edge and divide it into quiet rooms under the sky.", "Everything here has weight: a table cut from one plate of marble, a tub hewn from one block, books on dark iron."],
    materials: [["Split limestone", "#b4a993"], ["Rammed earth", "#a87e5a"], ["Black marble", "#28241f"], ["Leather", "#9c5d35"]],
    show: ["great-room-sunset", "dining-room", "library", "master-bathroom", "master-bedroom", "terrace"],
  },
  horizon: {
    title: "The Horizon home",
    lead: "Low, white and open, so that nothing stands higher than the line of the lake.",
    story: ["Fewer stone walls mean wider glass. The furniture stays low on purpose, and the far shore is always in view.", "Two day beds, a telescope, a kitchen island that floats on light. The rest is lake and sky."],
    materials: [["White plaster", "#f0eee8"], ["Pale blue stone", "#b4c6d0"], ["Light oak", "#cdb695"], ["Lake blue", "#4c7189"]],
    show: ["great-room", "terrace", "dining-room", "master-bedroom", "master-bathroom", "show-kitchen"],
  },
  sky: {
    title: "The Sky home",
    lead: "Midnight blue, brass and lit onyx, with terraces two storeys high.",
    story: ["High above the lake the evening comes earlier and stays longer. Lit onyx, midnight silk and small glass lights are made for it.", "On floors 31 and 33 the terrace opens to two storeys, each with a tall tree."],
    materials: [["Midnight velvet", "#27365f"], ["Brass", "#b99150"], ["Dark marble", "#1f1c1f"], ["Lit onyx", "#e0b277"]],
    show: ["great-room-sunset", "dining-room", "show-kitchen", "master-bathroom", "bedroom-04", "terrace"],
  },
  crown: {
    title: "The Crown home",
    lead: "Damask, parquet and crystal, on the five floors at the very top.",
    story: ["Each of the top floors steps back, with planted terraces on all sides. The rooms below the roof are the most festive of the tower.", "A marble fireplace, crystal chandeliers, a bed under a golden crown, and a library in walnut with a chess table."],
    materials: [["Blue damask", "#a8c0ce"], ["Gold", "#c39c56"], ["Parquet", "#a97548"], ["Wine red", "#7d2038"]],
    show: ["great-room", "master-bedroom", "library", "dining-room", "bedroom-04", "terrace"],
  },
};

export type Home = Words & {
  key: HomeKey;
  /** short name, for lists: "Garden" */
  name: string;
  from: number;
  to: number;
  size: string;
  /** what makes the terraces of these floors special */
  terrace: string;
  /** the building from close, on these floors */
  facade: string;
};
/** from the ground up */
export const HOMES: Home[] = GROUPS.map((g) => ({ ...WORDS[g.home], key: g.home, name: g.name.split(" ")[0], from: g.from, to: g.to, size: g.size, terrace: g.text, facade: g.image }));
export const homeByKey = (key: string) => HOMES.find((h) => h.key === key);
/** what is special about the terrace, short, for the line of facts on the homepage. The words come from the same texts as in floors.ts */
const TERRACE: Record<HomeKey, string> = {
  garden: "Closest to the garden",
  timber: "Timber screens for shade",
  wave: "Up to about 5.5 m deep",
  pool: "Up to three glass pools",
  stone: "Divided by stone walls",
  horizon: "The most open lake view",
  sky: "Two storeys on 31 and 33",
  crown: "Planted, stepped back",
};
export type Fact = { name: string; value: string; note: string };
/** the size and the plan of a home in four short facts */
export const factsOf = (h: Home): Fact[] => [
  { name: "Inside", ...(h.key === "crown" ? { value: "580 to 260 m²", note: "Smaller towards the roof" } : { value: "About 660 m²", note: "7,100 sq ft" }) },
  { name: "Terrace", value: h.key === "crown" ? "On all sides" : "About 280 m²", note: TERRACE[h.key] },
  { name: "Bedrooms", value: "Four suites", note: "Each with its own bathroom" },
  { name: "Lake side", value: "Great room", note: "With dining room and master suite" },
];
/** the floor a home is shown on, until the visitor picks another one */
export const showFloor = (h: Home) => h.from + 2;

/** picture and words of a room in this home. "great-room-sunset" is the great room in the evening */
export const roomIn = (h: Home, id: string) => {
  const evening = id === "great-room-sunset";
  const { name, text } = placeText(evening ? "great-room" : id, showFloor(h));
  return { id, room: evening ? "great-room" : id, name, text, ...roomPicture(id, showFloor(h)) };
};
