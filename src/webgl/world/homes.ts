import type { HomeKey } from "@/data/floors";

/** What differs between the interiors. Walls, doors and glass are the same on every floor. */
export type HomeDef = {
  /** folder with rooms, light, plants and tiles */
  dir: string;
  /** pictures of the surfaces, in the order the rooms count them. See LAY in v3/website-tools/world/homes/<name>/look.py */
  tiles: string[];
  /** tiles in the folder of this home. The others are shared and lie in /world/tiles/ */
  own: string[];
  /** how much stronger sky, lamps and sun are inside: the eye gets used to dark wood */
  gain: [number, number, number];
  /** the low evening sun falls straight on the walls: a little less of it where they are white */
  evening: number;
  /** dark velvet drinks the light of the few cinema lamps: how much stronger they are there */
  cinema?: number;
};
export const HOMES: Record<HomeKey, HomeDef> = {
  pool: { dir: "/world/", tiles: ["plaster", "boucle", "weave", "stone", "travertine", "oak", "walnut", "timber", "paving", "slab", "bathstone", "rug", "art", "limewash"], own: [], gain: [1, 1, 1], evening: 1 },
  timber: {
    dir: "/world/homes/timber/",
    tiles: ["plaster", "boucle", "weave", "smoked", "travertine", "cedar", "beam", "timber", "paving", "rock", "front", "wool", "art", "limewash", "stave", "char", "leather", "ink", "soap", "slate"],
    own: ["smoked", "cedar", "beam", "rock", "front", "wool", "art", "stave", "char", "leather", "ink", "soap", "slate"],
    gain: [1.65, 1.65, 0.9],
    evening: 0.5,
  },
  garden: {
    dir: "/world/homes/garden/",
    tiles: ["plaster", "boucle", "weave", "oak", "travertine", "lath", "solid", "timber", "paving", "stone", "cane", "jute", "herbs", "limewash", "cord", "mural", "terrazzo", "slab", "limestone", "moss"],
    own: ["oak", "lath", "solid", "stone", "cane", "jute", "herbs", "cord", "mural", "terrazzo", "slab", "limestone", "moss"],
    gain: [1.25, 1.25, 0.95],
    evening: 0.55,
  },
  wave: {
    dir: "/world/homes/wave/",
    tiles: ["plaster", "boucle", "weave", "floor", "travertine", "ash", "solid", "timber", "paving", "shell", "terrazzo", "rug", "art", "limewash", "mural"],
    own: ["floor", "ash", "solid", "shell", "terrazzo", "rug", "art", "mural"],
    gain: [1.0, 1.0, 0.9],
    evening: 0.5,
    cinema: 1.9,
  },
  stone: {
    dir: "/world/homes/stone/",
    tiles: ["plaster", "boucle", "weave", "floor", "travertine", "pale", "basalt", "timber", "paving", "nero", "slab", "rug", "rock", "limewash", "lava", "wenge", "leather", "earth", "art", "gravel"],
    own: ["floor", "pale", "basalt", "nero", "slab", "rug", "rock", "lava", "wenge", "leather", "earth", "art", "gravel"],
    gain: [1.65, 1.65, 1.0],
    evening: 0.8,
    cinema: 2.2,
  },
  horizon: {
    dir: "/world/homes/horizon/",
    tiles: ["plaster", "boucle", "weave", "ash", "travertine", "solid", "quartz", "timber", "paving", "stone", "tile", "rug", "art", "limewash", "mural"],
    own: ["ash", "solid", "quartz", "stone", "tile", "rug", "art", "mural"],
    gain: [1.0, 1.0, 0.9],
    evening: 0.5,
    cinema: 2.4,
  },
  sky: {
    dir: "/world/homes/sky/",
    tiles: ["plaster", "boucle", "weave", "floor", "travertine", "oak", "nero", "timber", "paving", "onyx", "silk", "rug", "art", "limewash", "mural"],
    own: ["floor", "oak", "nero", "onyx", "silk", "rug", "art", "mural"],
    gain: [1.9, 1.9, 1.1],
    evening: 1,
    cinema: 1.8,
  },
  crown: {
    dir: "/world/homes/crown/",
    tiles: ["plaster", "boucle", "weave", "floor", "travertine", "walnut", "cal", "timber", "paving", "parquet", "silk", "rug", "art", "limewash", "damask", "nero"],
    own: ["floor", "walnut", "cal", "parquet", "silk", "rug", "art", "damask", "nero"],
    gain: [1.1, 1.1, 0.9],
    evening: 0.5,
    cinema: 2.4,
  },
};
