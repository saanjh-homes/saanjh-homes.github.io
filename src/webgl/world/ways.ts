import { homeOf, type HomeKey } from "@/data/floors";
import { TOUR } from "@/lib/pace";
import { Track } from "./path";
import * as pool from "./walks";
import * as timber from "./timber/walks";
import * as crown from "./crown/walks";
import * as sky from "./sky/walks";
import * as horizon from "./horizon/walks";
import * as stone from "./stone/walks";
import * as wave from "./wave/walks";
import * as garden from "./garden/walks";

/** the two walks of every interior: the full tour on the page of the home, and the short way out to the lake on the homepage */
const RAW = { pool, timber, garden, wave, stone, horizon, sky, crown } satisfies Record<HomeKey, Pick<typeof pool, "FULL_WALK" | "LAKE_WALK">>;
type Ways = { full: Track; lake: Track };
/** made when a home is opened for the first time: nobody visits all of them */
const made = new Map<HomeKey, Ways>();
export function wayIn(home: HomeKey): Ways {
  let w = made.get(home);
  if (!w) made.set(home, (w = { full: new Track(RAW[home].FULL_WALK, TOUR), lake: new Track(RAW[home].LAKE_WALK) }));
  return w;
}
export const wayOf = (floor: number) => wayIn(homeOf(floor));
