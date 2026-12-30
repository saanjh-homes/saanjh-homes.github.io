export type FloorGroup = { name: string; from: number; to: number; text: string; size: string; image: string; /** private glass pools stand on the terraces */ pools?: true; /** the interior of these floors */ home: HomeKey };
export type HomeKey = "pool" | "timber" | "garden" | "wave" | "stone" | "horizon" | "sky" | "crown";

const FULL = "About 660 m² (7,100 sq ft) inside";

export const GROUPS: FloorGroup[] = [
  { name: "Garden Floors", from: 1, to: 5, text: "The thickest planting, closest to the garden and the fountain.", size: FULL, image: "/img/floors/01-05", home: "garden" },
  { name: "Timber Floors", from: 6, to: 10, text: "Timber screens stand along the terrace edge, for shade and privacy.", size: FULL, image: "/img/floors/06-10", home: "timber" },
  { name: "Wave Floors", from: 11, to: 15, text: "The stone edge rises and dips. Terraces reach about 5.5 m.", size: FULL, image: "/img/floors/11-15", home: "wave" },
  { name: "Pool Floors", from: 16, to: 20, text: "Private pools with a glass front, up to three on each floor.", size: FULL, image: "/img/floors/16-20", pools: true, home: "pool" },
  { name: "Stone Floors", from: 21, to: 25, text: "Stone walls run out to the terrace edge and divide it into quiet rooms.", size: FULL, image: "/img/floors/21-25", home: "stone" },
  { name: "Horizon Floors", from: 26, to: 30, text: "Fewer stone walls, so wider glass and a more open view of the lake.", size: FULL, image: "/img/floors/26-30", home: "horizon" },
  { name: "Sky Floors", from: 31, to: 35, text: "Terraces two storeys high on floors 31 and 33, each with a tall tree.", size: FULL, image: "/img/floors/31-35", home: "sky" },
  { name: "Crown Homes", from: 36, to: 40, text: "Each floor steps back, with planted terraces on all sides.", size: "About 580 to 260 m² inside", image: "/img/floors/36-40", home: "crown" },
];

export const groupOf = (floor: number) => GROUPS.findIndex((g) => floor >= g.from && floor <= g.to);
/** 1 to 8: which five floors */
export const groupNo = (floor: number) => groupOf(floor) + 1;
export const hasPools = (floor: number) => !!GROUPS[groupOf(floor)]?.pools;
/** which interior stands on this floor */
export const homeOf = (floor: number): HomeKey => GROUPS[groupOf(floor)]?.home ?? "pool";

/** what the visitor should know about the home that stands on his floor */
export const floorNote = (floor: number) => {
  const g = GROUPS[groupOf(floor)];
  if (!g) return "";
  // the top floors are smaller than the plan the 3D home stands on: say so
  return floor > 35 ? "Crown interior, shown on a full floor plan. The top floors step back: about 580 to 260 m² inside." : `${g.name.split(" ")[0]} interior.`;
};
/** size of the home under its title. The top floors step back */
export const homeLead = (floor: number) =>
  floor > 35 ? "One home, the whole floor. Each floor steps back, with planted terraces on all sides." : "One home, the whole floor. About 660 m² (7,100 sq ft) inside and 280 m² (3,000 sq ft) of terrace.";
