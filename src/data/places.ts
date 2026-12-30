export type PlaceId = "parking" | "garden" | "planted" | "pool";
export type Place = { id: PlaceId; name: string; /** name on small screens */ short: string; text: string; /** what the picture shows, for people who do not see it */ alt: string; /** a short film without sound, wide and upright */ film?: { wide: string; tall: string }; link?: { href: string; label: string } };

/** The pictures are taken from the model of the building itself, all in the same evening light: /img/grounds/{id} and {id}-tall */
export const PLACES: Place[] = [
  { id: "parking", name: "Arrival court", short: "Arrival", text: "Guests stop in front of the fountain. The cars of the residents have three levels of their own under the garden.", alt: "Five cars on lit stone bays in front of the tower at dusk, with the fountain behind them", link: { href: "/parking", label: "Walk through the parking" } },
  { id: "garden", name: "Garden", short: "Garden", text: "Water falls through a bronze ring nine metres high, in the middle of the arrival court.", alt: "A curtain of water falls through a tall bronze ring into a round pool in the garden, the tower behind it", film: { wide: "/video/garden.mp4", tall: "/video/garden-tall.mp4" } },
  { id: "planted", name: "Planted terraces", short: "Terraces", text: "Nine steps of flowers, from violet at the foot to gold at the top. Every step has a seat in the shade.", alt: "Stone steps full of flowers climb the hill beside the tower at dusk", link: { href: "/step-garden", label: "Walk up the garden" } },
  { id: "pool", name: "Pool", short: "Pool", text: "A pool with a timber deck, sun beds and a pavilion, in the quiet part of the park.", alt: "A long lit pool with a timber deck and sun beds between trees, the tower behind it" },
];
