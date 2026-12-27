/** Original cars made for this project. No brand, no badge. Colour names come from the client's brief. */
export type Car = { id: "coupe" | "hybrid" | "suv" | "wedge" | "track"; name: string; paint: string; swatch: string; image: string; model: string; text: string };

export const CARS: Car[] = [
  { id: "coupe", name: "Grand coupe", paint: "Isle of Man Green Metallic", swatch: "#0f5a4b", image: "/img/cars/car-coupe.webp", model: "/models/coupe.glb", text: "A long bonnet and a quiet cabin, made for long drives." },
  { id: "hybrid", name: "Hybrid hypercar", paint: "Rosso Corsa", swatch: "#c3110c", image: "/img/cars/car-hybrid.webp", model: "/models/hybrid.glb", text: "Strong curves over the wheels and a low nose." },
  { id: "suv", name: "Luxury SUV", paint: "Black Crystal", swatch: "#14161b", image: "/img/cars/car-suv.webp", model: "/models/suv.glb", text: "High, calm and spacious, with a grille of horizon lines." },
  { id: "wedge", name: "Supercar", paint: "Azzurro Thetys", swatch: "#b1cee3", image: "/img/cars/car-wedge.webp", model: "/models/wedge.glb", text: "A sharp wedge shape with the engine behind the seats." },
  { id: "track", name: "Track hypercar", paint: "Slipstream Green", swatch: "#1a5226", image: "/img/cars/car-track.webp", model: "/models/track.glb", text: "Low and wide, with a teardrop cabin and a tall rear wing." },
];
