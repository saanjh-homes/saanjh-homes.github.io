# Saanjh website, version 3

Next.js, TypeScript, Tailwind CSS, GSAP and Three.js.

## Start it on your computer

You need Node.js 20.9 or newer (check with `node -v`). Open a terminal in this folder:

```bash
npm install
npm run dev
```

Then open http://localhost:3000. Stop it with Ctrl + C.

Check the code (TypeScript and ESLint, must be clean before every commit):

```bash
npm run check
```

Check the finished version, as visitors will get it:

```bash
npm run build
npm start
```

### Put it live on GitHub Pages

Live: https://saanjh-homes.github.io

```bash
npm run github
```

This sends the project to GitHub, which builds the site and puts it live a few minutes later. GitHub Pages only serves files, so there the browser asks Open-Meteo for the weather itself, and the forms check everything but cannot send. Search engines are kept out of this preview. For the full version use a host that runs Node.

### Styles

Change styles in `src/app/globals.css` or with Tailwind classes in the components. `npm run dev` and `npm run build` turn them into `src/app/styles.css`, so do not edit that file by hand.

If the weather always shows "Clear" for Geneva, the program that started the server is not allowed to use the internet. Start it in the normal Terminal app.

## Settings

Copy `.env.example` to `.env.local` and fill in what you have. The site also works without them.

| Name | What it does | Without it |
|---|---|---|
| `OPENWEATHER_API_KEY` | Live weather from OpenWeather | Open-Meteo is used. Its free service is for non-commercial use only, so set the key before launch |
| `REQUEST_WEBHOOK_URL` | Address that receives price questions, visits and messages as JSON. `topic` says which one it is. The old name `VISIT_WEBHOOK_URL` still works | The forms check everything, then say that they are not connected yet |
| `NEXT_PUBLIC_SITE_URL` | The real web address | Search engines are kept out (`robots.txt`) |

On your own computer the site takes the main city of your time zone. On Vercel or Netlify it takes the city of the visitor's connection.

## Pages

| Address | What is there |
|---|---|
| `/` | Living view with your weather and hour, one day of light, night fog, the weather to try, choose a floor and fly to it, the eight kinds of terraces, the park in four pinned slides (parking, garden film, planted terraces, pool), cars, a slider with all eight homes, a short walk from the great room to the balcony |
| `/homes` | The eight homes: a 3D tower to ride down with the scroll, the same room in all eight interiors |
| `/homes/sky` (and garden, timber, wave, pool, stone, horizon, crown) | One home: a walk through its rooms, afternoon and evening, plan, choose the floor, next home |
| `/residence` | The home of the chosen floor in 3D: "Walk" (follows the scroll), "Look around" (mouse or finger), "From above". "Exit walk" and Escape leave the walk at any point, "Back to tower" goes home. No menu here. `/residence?floor=7&room=library` opens a floor and a room |
| `/cars` | Five original cars in 3D. `/cars?car=coupe` opens a car directly |
| `/about` | The tower grows floor by floor with the scroll, eight kinds of light, the park, the three builders (`src/data/builders.ts`) |
| `/contact` | Message form. Every filled field lights eight floors of the tower |
| `/visit` | Visit form. `/visit?floor=7` keeps the chosen floor |
| `/terms`, `/privacy` | Drafts in `src/data/legal.ts`. A lawyer of the client has to check them |

## Where things are

```
src/app              pages, weather and form routes, sitemap
src/components       sections, rooms, cars, menu
src/components/homes, about, contact, legal   the pages from 27 December 2026
src/components/tower the 3D tower of these pages
src/components/world the 3D layer behind the homepage, the control for time of day and weather
src/components/ui    small parts: loader, way of the sun, row of choices, weather icons, text animation
src/data             names, texts, floors, rooms, places outside, cars: change words here
src/lib              sun and moon times, weather, scroll, the scene director
src/lib/tour.ts      time of day and way of exploring in the 3D home
src/lib/journey.ts   which section of the homepage uses the 3D layer now
src/webgl/tower      the 3D tower drawn from code
src/webgl            the living view and the car hall, with their shaders
src/webgl/world      the 3D home, the flights
public/scene         one picture for each light, two data maps, moon
public/world         the 3D home: rooms (GLB), light, materials, views, places, flight pictures
public/models        the five cars (GLB) and their ground shadows
public/img           room, floor and car pictures as AVIF in four widths, `img/grounds` the four slides of the park, `img/model` pictures that stand in until a 3D model has loaded
public/video         the garden film (wide and upright, no sound)
```

## How the living view works

The tower is not a flat photo. Every light and weather was rendered in Blender from the same camera. The graphics card mixes these pictures and draws rain, snow, fog, lightning, moon, stars, wind in the trees and the chosen floors on top. Two small data maps say how far away each point is and which floor it belongs to.

- `src/lib/director.ts` decides what is shown: the real weather, or what the section on screen asks for.
- `src/webgl/looks.ts` turns an hour and a kind of weather into light.
- `src/webgl/LivingScene.ts` draws it. It lowers its own sharpness when a device is slow, stops when it is off screen, and frees its memory when you leave the page.
- Without 3D graphics the site shows the finished pictures. With "reduce motion" or "Calm view" nothing falls or flashes.

If the Blender camera of the homepage changes, `shaders/common.ts`, `webgl/camera.ts`, `webgl/world/pictures.ts`, `webgl/world/flight.ts` and the pictures in `public/scene` must change together (`v3/website-tools/bake_site.py`).

## How the 3D home works

The homes are real 3D models, not a set of pictures. You can stand anywhere in them. There are eight interiors, one for each group of five floors: Garden (1 to 5), Timber (6 to 10), Wave (11 to 15), Pool (16 to 20, the home of floor 18), Stone (21 to 25), Horizon (26 to 30), Sky (31 to 35) and Crown (36 to 40). Walls, doors and glass are the same, everything inside is different.

- **Light.** Five lights were calculated in Blender for every wall, floor and piece of furniture: morning sun, afternoon sun, evening sun, open sky, lamps. The browser mixes them, so every hour of the day has real shadows and real reflected light. `src/webgl/world/light.ts` holds the strength of each light for each hour.
- **Moving.** `rig.ts` is the head of the visitor. Only one way of moving is active at a time: the scroll, the mouse, a flight, or the view from above. `walks.ts` holds the walks (`FULL_WALK` for `/residence`, `LAKE_WALK` for the homepage). It is written by `v3/website-tools/world/walk.mjs`, which finds the way through the real doors, never closer than 25 cm to a wall or a chair and never faster than 1 metre per second: do not edit it by hand. `path.ts` holds the best place to stand in each room and the free ways between two rooms.
- **Scroll and speed.** One second of walking is always the same piece of scroll (190 px, 120 px on a phone). The scroll only says where to go, the visitor walks there at his own pace and starts and stops softly (`glide` in `rig.ts`). A very strong scroll changes the picture softly instead of running through the rooms.
- **The floor.** `tour.floor` is the one place that knows the chosen floor. Every page reads it from there. `homeOf(floor)` in `data/floors.ts` gives the interior. `floorNote()` names the interior on screen, `homeLead()` says the size. If the visitor changes to a floor with another interior, the old rooms leave the memory and the new ones load (`HomeWorld.move`).
- **Time of day and weather.** `SkyControl.tsx` is the only control. Both glide in the 3D home, in the flights and in the places outside. Clouds, rain, snow, fog and lightning are five numbers (`tourSky` in `lib/tour.ts`).
- **Room look.** Finer plaster, cloth with yarn and nap, wide soft contact shadows, calmer pools, lamps also by day. When the camera stands still, twelve slightly moved pictures are added up (`gather` in `world/post.ts`), so lines are clean. The eye gets used to dark and bright rooms (`getUsedTo` in `HomeWorld.ts`). Phones get a lighter version without the fine plaster, the contact shadows and the added pictures.
- **Tower.** `webgl/tower`: the shape comes from code, behind the glass are photographs of our own eight homes (`public/world/tower`, made by `v3/website-tools/window_rooms.py`). `finish.ts` there makes the soft shadows, the glow and the photo look, also for the car hall.
- **View outside.** The lake and the hills are look-around pictures from Blender, one for each time of day.
- **Flight to a floor.** `flight.ts`. The picture of the tower and the picture of the chosen five floors keep their depth, so the camera really moves through them. In front of the terraces they change into the 3D home, then the ceiling lifts off.
- **The park.** `Places.tsx` with the words in `data/places.ts`. The section stays on screen until all four slides were shown, one slide for each step of the scroll, then the page goes on. No 3D here: three pictures and one film, all made from the Blender model of the building in the same evening light. A strong scroll cannot skip a slide, a real jump (End key, browser back) can. The film (`ui/Film.tsx`) has no buttons and no sound. With less motion, calm view or data saving its first picture stays.
- **Eight homes.** `HomeSlider.tsx` holds the screen (ScrollTrigger `homes`) until every home was shown. `EACH` = scroll for one home, `REST` = seconds each one stands still. Screens lower than 560 px get a usual slider.
- **No menu bar.** `Header.tsx` hides it while a part with `data-bare` is at the top of the screen (`bare` in `Window.tsx`).
- **Last section.** `WalkHome.tsx`: only the great room and the balcony, also in its choice of places. The other rooms are on `/residence`.
- **Weak devices.** Phones and computers with little memory get smaller pictures. If a device is slow, the picture gets a little smaller while the camera moves and sharp again when it stands. Without 3D graphics the site shows finished pictures of the rooms and places.

To change a text, a stop on the walk or the direction in which a place is shown, edit `src/data`, `path.ts` and the list of places in `walk.mjs`. To change walls or furniture, the home must be calculated again: see `v3/website-tools/world/README.md`.

## Page speed

Measured with Lighthouse on the finished build on 27 December 2026: phone 91 (3D home) to 100, computer 98 to 100, on every page. It works because text and a finished picture are there at once and everything heavy waits for the visitor (`src/lib/awake.ts`, `src/components/ui/Later.tsx`). The 3D itself is therefore not part of the number: it loads a moment later, 3 to 10 MB. SEO shows 63 to 69 until `NEXT_PUBLIC_SITE_URL` is set, with an address it is 100.

Measure again: `npm run build`, `npx next start -p 3200`, then `npx lighthouse http://localhost:3200/`. Never measure `npm run dev`.

## Changing a picture

Pages use AVIF. Put the new PNG in `v3/renders/pictures`, run `node pictures.mjs` in `v3/website-tools`.

Next.js keeps finished copies of pictures. If you replace a picture and still see the old one, give the new file a new name, or stop the site and delete the `.next` folder.

## Before launch

- The name and all texts are drafts, also the terms and the privacy policy: the lawyer of the client has to check them. Company name, address and email: `SITE.company` in `src/data/site.ts`.
- **The three builders on "About us" are examples.** Names, places and texts are invented, the photos are free photos of people who have nothing to do with the project. Real names, photos and texts of the client have to replace them, or the section has to go: `src/data/builders.ts`, photos in `v3/renders/pictures/builders` (upright, 4:5), then `node pictures.mjs builders`. Never put the examples online.
- No prices are shown. "Contact us for pricing" opens the form.
- `public/scene/moon.webp` comes from a Moon map whose source file does not name its author. Replace it with the NASA CGI Moon Kit map and add the credit.
- Weather services ask for a credit. It is in the footer.
