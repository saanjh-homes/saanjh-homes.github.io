import type { Step } from "@/components/ui/Steps";

/** The places outside the homes that have a walk of their own. The menu, the footer and the pages read this list */
export type PlaceKey = "step-garden" | "gym" | "parking";
export type Explore = { key: PlaceKey; name: string; line: string; image: string; alt: string };
export const EXPLORE: Explore[] = [
  { key: "step-garden", name: "Step garden", line: "Thirty-six steps through the flowers", image: "/img/places/step-garden-flowers", alt: "Bands of pink and coral flowers lie along a pale stone stair, behind them the lit tower in the evening" },
  { key: "gym", name: "Gym", line: "Cardio, weights and the garden", image: "/img/places/gym-run", alt: "Treadmills, cross trainers and bikes with lit screens stand in the sun at the glass" },
  { key: "parking", name: "Parking", line: "Three levels under the garden", image: "/img/places/parking-drive", alt: "A wide lane of pale stone under two flowing lines of light, with cars on both sides" },
];
export const placeLink = (k: PlaceKey) => `/${k}`;

/** One stop of a walk. The names under the line have to fit six times on a phone */
export type Stop = Step & { title: string; text: string; image: string; alt: string };

/** counted in the 3D model: 36 steps in nine flights, nine terraces */
export const GARDEN_STOPS: Stop[] = [
  { id: "foot", name: "The stair", title: "Up through the garden", text: "Thirty-six wide steps, nine terraces of flowers, and the evening just beginning.", image: "/img/places/step-garden-foot", alt: "A wide stair of pale stone climbs between terraces of flowers to a round pergola, the tower stands on the left" },
  { id: "flowers", name: "Flowers", title: "Every terrace, one colour", text: "Lavender below, then roses, coral and gold. The bands follow the curve of the hill down to the drive.", image: "/img/places/step-garden-flowers", alt: "Bands of pink and coral flowers lie along a pale stone stair, behind them the lit tower in the evening" },
  { id: "fountain", name: "Fountain", title: "Look back for a moment", text: "Below you the water falls through the bronze ring, and one after the other the homes switch on their light.", image: "/img/places/step-garden-fountain", alt: "The fountain with its bronze ring in a round pool, seen over flowers, with the lit tower on the right" },
  { id: "pergola", name: "Pergola", title: "A ring of leaves", text: "The last flight ends under it. A line of light runs inside the ring, and the water begins its way down here.", image: "/img/places/step-garden-pergola", alt: "A round pergola full of leaves with a line of light, beside it water in a stone channel" },
  { id: "view", name: "Evening", title: "The sun goes behind the lake", text: "From up here it sets between two mountains. A wooden bridge brings you back to the tower.", image: "/img/places/step-garden-view", alt: "Red leaves hang from a ring of light, behind them the sun sets between two mountains" },
];

export const GYM: Stop[] = [
  { id: "hall", name: "Hall", title: "A gym in the garden", text: "Glass from one end to the other, and behind it the lawn and the trees. Open day and night for the forty homes.", image: "/img/places/gym-hall", alt: "A long room with a dark timber ceiling and lines of light, cardio machines stand along the glass to the garden, lockers at the far wall" },
  { id: "run", name: "Run", title: "Run towards the trees", text: "Treadmills, cross trainers, bikes and rowing machines, each with a wide screen and a route of its own.", image: "/img/places/gym-run", alt: "Treadmills, cross trainers and bikes with lit screens stand in the sun at the glass" },
  { id: "lockers", name: "Lockers", title: "Come as you are", text: "Sixteen lockers, fresh towels in the light, and a leather seat to tie your shoes.", image: "/img/places/gym-lockers", alt: "A wall of dark lockers with bronze edges, in the middle a leather seat below lit shelves with towels" },
  { id: "strength", name: "Strength", title: "Steel, leather and iron", text: "Thirty weights on their shelves, two benches, a cable station, and a wall of mirrors behind them.", image: "/img/places/gym-strength", alt: "Weights on steel shelves in front of a mirror wall, with leather benches" },
  { id: "balance", name: "Balance", title: "Room to stretch", text: "Oak under your feet and a ring of light on the moss green wall. While you breathe, the day ends outside.", image: "/img/places/gym-balance", alt: "Two mats on an oak floor in front of a moss green wall with a ring of light" },
  { id: "garden", name: "Garden", title: "And then, the evening", text: "Only the glass stands between you and the garden. The steps full of flowers begin a short walk from here.", image: "/img/places/gym-garden", alt: "The garden in the last light, seen through the glass of the gym" },
];

/** 40 places on each of three levels. The number is a draft until the client confirms it */
export const PARKING: Stop[] = [
  { id: "levels", name: "Levels", title: "Three levels under the garden", text: "One hundred and twenty places, three for every home. You arrive at the fountain, and your car goes on without you.", image: "/img/places/parking-cut", alt: "The parking cut open: three lit levels with cars, one above the other, with edges of bronze on a dark ground" },
  { id: "sand", name: "Sand", title: "Sand, the first level", text: "Every level has its own colour, so nobody has to remember a number. Two lines of light show the way round.", image: "/img/places/parking-drive", alt: "A wide lane of pale stone under two flowing lines of light, with cars on both sides" },
  { id: "lift", name: "Car lift", title: "The car takes the lift", text: "Two glass lifts carry the cars between the levels. Stay in your seat, or ride down beside it.", image: "/img/places/parking-lift", alt: "A green car stands in a lift of glass and bronze" },
  { id: "moss", name: "Moss", title: "Moss, where the cars charge", text: "There is a charger at every place. Green light means the car is charging, warm light means the place is free.", image: "/img/places/parking-charge", alt: "Chargers on a ribbed wall, each with one line of light, and cars in front of them" },
  { id: "lake", name: "Lake", title: "Lake, the quiet level", text: "For the cars that rest longer. Five of them stand here tonight, and you may walk round every one.", image: "/img/places/parking-lake", alt: "Five cars in front of a deep blue ribbed wall" },
  { id: "home", name: "Home", title: "The lift to your door", text: "A few steps from the car to a cabin of walnut. It opens inside your own home.", image: "/img/places/parking-lobby", alt: "Open walnut doors, behind them a lift cabin with a bronze mirror" },
];
