# Saanjh

**Forty homes above Lake Geneva, one on each floor.** A website where you see the tower in the weather and at the hour of your own city, choose a floor, look down into the open home and walk through it in 3D.

**[Open the live preview](https://saanjh-homes.github.io)**

[![The Saanjh tower at sunset above Lake Geneva](public/scene/share.jpg)](https://saanjh-homes.github.io)

This is a preview. Name, texts, sizes and people are drafts, all pictures are computer images.

## What you can do on the site

- **See the tower live.** Sun, rain, snow, fog, lightning and stars follow the real weather and the clock of your city. At night the moon is always full, and a shooting star crosses the sky about every ten seconds. You can also choose the hour and the weather yourself.
- **Choose one of 40 floors.** Scroll, point at the tower or use the slider. The tower draws itself with your floor in golden light, and through this floor you look down into the open home. "Step inside" starts the walk.
- **Walk through the home.** Three ways: "Walk" follows the scroll, "Look around" follows the mouse or the finger, "From above" shows the whole floor.
- **Compare eight interiors.** Every five floors have their own rooms, materials and light, from morning to night. Each home shows its rooms one after the other over the whole screen.
- **Visit the park and the places around the homes.** Arrival court, garden with the fountain, planted terraces and pool. Three walks of their own: up the step garden, through the gym, and through the three levels of the parking, where the five cars stand.
- **Move with two arrows.** On every page they go one part up or down, in the 3D home from room to room.
- **Ask a question.** One contact form for pricing, a visit or a message, on its own page and as a popup.

It works on phone, tablet and computer. With "reduce motion" the page is calm. Visitors without a graphics card, or with JavaScript turned off, get a message that says how to turn it on, and can go on with finished pictures.

## The eight homes

| [<img src="public/img/share/garden.jpg" width="210" alt="The great room of the Garden home">](https://saanjh-homes.github.io/homes/garden/) | [<img src="public/img/share/timber.jpg" width="210" alt="The great room of the Timber home">](https://saanjh-homes.github.io/homes/timber/) | [<img src="public/img/share/wave.jpg" width="210" alt="The great room of the Wave home">](https://saanjh-homes.github.io/homes/wave/) | [<img src="public/img/share/pool.jpg" width="210" alt="The great room of the Pool home">](https://saanjh-homes.github.io/homes/pool/) |
|---|---|---|---|
| **Garden**, floors 1 to 5 | **Timber**, floors 6 to 10 | **Wave**, floors 11 to 15 | **Pool**, floors 16 to 20 |
| [<img src="public/img/share/stone.jpg" width="210" alt="The great room of the Stone home">](https://saanjh-homes.github.io/homes/stone/) | [<img src="public/img/share/horizon.jpg" width="210" alt="The great room of the Horizon home">](https://saanjh-homes.github.io/homes/horizon/) | [<img src="public/img/share/sky.jpg" width="210" alt="The great room of the Sky home">](https://saanjh-homes.github.io/homes/sky/) | [<img src="public/img/share/crown.jpg" width="210" alt="The great room of the Crown home">](https://saanjh-homes.github.io/homes/crown/) |
| **Stone**, floors 21 to 25 | **Horizon**, floors 26 to 30 | **Sky**, floors 31 to 35 | **Crown**, floors 36 to 40 |

## What is new

**31 December 2026**
- The open page is marked golden in the menu, in the panel "Explore", in the menu of the phone and in the footer.
- At night the moon is always full, on the homepage, behind the homes and on the still pictures of the tower.
- Gym and parking get everything ready before the walk begins, and the step garden loads its pictures one after the other, so the walks run without stops.
- The small tower that followed the mouse is gone.
- The homepage opens with a loader: the forty floors draw themselves, then the menu and the words come. It takes two to three seconds. If a picture or a script does not arrive, the page opens anyway, after 12 seconds at the latest.
- A floor opens through its own line in the drawing of the tower, in place of the flight. "Step inside" stands in the middle of the building.
- The rooms of each home stand one after the other over the whole screen and open like sliding doors.
- The gym is new: treadmills, cross trainers, bikes and rowing machines with screens, lockers, weights on steel shelves.
- The step garden has three calculated pictures between each two, so the walk is smoother.
- Parking and gym stay sharp while the mouse moves, and the parking stands on dark ground without the garden behind it.
- At night a shooting star with a long tail crosses the sky about every ten seconds, at a random second.
- Visitors without a graphics card, or with JavaScript turned off, get a clear message and can go on with pictures.
- New pictures and 3D files reach every visitor at once, also when the browser has kept old ones.
- The first picture of the parking and the step garden is the same view as the 3D that follows.
- The full tour of a home goes a little slower, so that every room can be seen.

**30 December 2026**
- The walk up the step garden has all its pictures, wide ones and upright ones for phones.
- The gym: a floor of oiled oak with a soft sheen, new kettlebells.
- The way back from a home, the gym, the parking or the step garden always leads to "Choose a floor", on the floor you have seen.
- The walk at the end of the homepage always shows the rooms with their ceiling.
- Old links to `/cars` lead to the parking, also on GitHub Pages.
- The menu bar has no ground of its own over the tower, the park and the walks, so the top of the building can be seen.
- Cleaner edges of leaves and flowers in the step garden.
- An FPS meter for tests, only with `?fps` in the address.

**29 December 2026**
- Three new walks, in the menu under "Explore": step garden, gym, and a parking with three levels, chargers and car lifts. The page of the cars is gone, the five cars stand in the parking.
- Number plates on all cars.
- On phones nothing stays empty at the lower edge when the bar of the browser slides away.
- The sofa of the Wave home looks at the lake.

**28 December 2026**
- Two arrow buttons on every page to go one part up or down.
- One contact page instead of "Contact" and "Book a visit". The form asks for country and city. Old links to `/visit` still work.
- The walks through the homes are twice as fast, and the eight homes on the homepage need less scrolling.
- The year in the footer changes by itself.

**27 December 2026**
- New pages: the eight homes, About us, Contact, Terms, Privacy.
- New look: the rooms of the eight homes behind the windows of the 3D tower, finer materials and light in the homes, softer light in the car hall.
- Fixes for phones: controls of the 3D home on a phone held sideways, answers of the forms, faster way back to the tower.

## Built with

Next.js 16, React 19, TypeScript, Tailwind CSS 4, Three.js, GSAP with ScrollTrigger, and Lenis. The homepage view, the homes, the park and the cars were made in Blender, the 3D tower of the other pages is drawn from code.

## Start it on your computer

You need Node.js 20.9 or newer (check with `node -v`).

```bash
npm install
npm run dev
```

Then open http://localhost:3000. Stop it with Ctrl + C.

| Command | What it does |
|---|---|
| `npm run dev` | Starts the site for working on it |
| `npm run check` | TypeScript and ESLint, must be clean before every commit |
| `npm run build`, then `npm start` | The finished version for a host that runs Node, as visitors will get it |
| `npm run build:github` | The finished version as plain files in the folder `out`, for GitHub Pages |
| `npm run github` | Sends the project to this repository and puts it live |

If the weather always shows "Clear" for Geneva, the program that started the server is not allowed to use the internet. Start it in the normal Terminal app.

## Put it live

```bash
npm run github -- "What has changed"
```

This copies the project to the upload folder `saanjh-homes.github.io` beside this one, commits it and pushes it. GitHub then builds the site and puts it live in about two minutes (`.github/workflows/deploy.yml`). If the terminal is not signed in to GitHub, open the upload folder in GitHub Desktop and press "Push origin".

GitHub Pages only serves files, so this preview is a little different from the full version:

| | GitHub Pages (preview) | Host with Node (full version) |
|---|---|---|
| Weather | The browser asks Open-Meteo itself, for the main city of the time zone | The server asks, for the city of the connection |
| Forms | Check everything, but cannot send. They say so | Send to `REQUEST_WEBHOOK_URL` |
| Search engines | Kept out | Let in as soon as `NEXT_PUBLIC_SITE_URL` is set |

## Settings

Only for the full version. Copy `.env.example` to `.env.local` and fill in what you have. The site also works without them. Never commit `.env.local`.

| Name | What it does | Without it |
|---|---|---|
| `OPENWEATHER_API_KEY` | Live weather from OpenWeather | Open-Meteo is used. Its free service is for non-commercial use only, so set the key before launch |
| `REQUEST_WEBHOOK_URL` | Address that receives price questions, visits and messages as JSON, always with `country` and `city`. `topic` says which one it is. The old name `VISIT_WEBHOOK_URL` still works | The forms check everything, then say that they are not connected yet |
| `NEXT_PUBLIC_SITE_URL` | The real web address | Search engines are kept out (`robots.txt`) |

## Pages

| Address | What is there |
|---|---|
| `/` | Living view with your weather and hour, one day of light, night fog, the weather to try, choose a floor and look into it from above, the eight kinds of terraces, the park in four pinned slides (parking, garden film, planted terraces, pool), cars, a slider with all eight homes, a short walk from the great room to the balcony |
| `/homes` | The eight homes: a 3D tower to ride down with the scroll, the same room in all eight interiors |
| `/homes/sky` (and garden, timber, wave, pool, stone, horizon, crown) | One home: its rooms one after the other over the whole screen, afternoon and evening, plan, choose the floor, next home |
| `/residence` | The home of the chosen floor in 3D: "Walk" (follows the scroll), "Look around" (mouse or finger), "From above". "Exit walk" and Escape leave the walk at any point, "Back to tower" goes home. No menu here. `/residence?floor=7&room=library` opens a floor and a room |
| `/step-garden` | Up the stair through the flowers to the pergola and the sunset. A row of finished pictures with depth, mixed into one soft walk |
| `/gym` | Through the gym: machines at the glass, lockers, weights, a place to stretch, from the afternoon into the evening |
| `/parking` | Three levels under the garden with chargers, two car lifts and the five cars. `/parking?car=coupe` opens a car directly. The old address `/cars` leads here |
| `/about` | The tower grows floor by floor with the scroll, eight kinds of light, the park, the three builders (`src/data/builders.ts`) |
| `/contact` | The main form: a question, pricing or a visit. Every filled field lights more floors of the tower. `/contact?floor=7` keeps the chosen floor. The old address `/visit` leads here |
| `/terms`, `/privacy` | Drafts, the words are in `src/data/legal.ts` |

## Where things are

```
src/app              pages, weather and form routes, sitemap
src/components       sections, rooms, menu, arrow buttons
src/components/places  the pages of the three walks outside the homes
src/components/homes, about, contact, legal   the parts of these pages
src/components/tower the 3D tower of these pages
src/components/notice  the messages for visitors without a graphics card or without JavaScript
src/components/world the 3D layer behind the homepage, the control for time of day and weather
src/components/ui    small parts: loader, way of the sun, row of choices, weather icons, text animation
src/data             names, texts, floors, rooms, places outside, cars: change words here
src/lib              sun times, weather, scroll, the scene director
src/lib/file.ts      the mark in the address of every picture and 3D file
src/lib/tour.ts      time of day and way of exploring in the 3D home
src/lib/journey.ts   which section of the homepage uses the 3D layer now
src/webgl/tower      the 3D tower drawn from code
src/webgl            the living view, with its shaders
src/webgl/places     the walks through parking, gym and step garden
src/webgl/world      the 3D home, the opened floor
public/scene         one picture for each light, two data maps, the full moon
public/world         the 3D home: rooms (GLB), light, materials, views, places
public/models        the five cars (GLB) and their ground shadows
public/img           room, floor and car pictures as AVIF in four widths, `img/grounds` the four slides of the park, `img/model` pictures that stand in until a 3D model has loaded
public/video         the garden film (wide and upright, no sound)
```

Some notes below name files in `v3/website-tools`, `v3/renders` or `v3/3d-models`. These are the Blender files and tools of the project. They are not in this repository.

## Changing texts, styles and pictures

- **Texts:** all words, names, floors and rooms are in `src/data`.
- **Styles:** `src/app/globals.css`, or Tailwind classes in the components. `npm run dev` and `npm run build` turn them into `src/app/styles.css`, so do not edit that file by hand.
- **Pictures:** pages use AVIF in four widths. Put the new PNG in `v3/renders/pictures`, then run `node pictures.mjs` in `v3/website-tools`.
- **A new file under an old name** reaches every visitor at once. Each address carries a mark made from the content (`?v=...`: `marks()` in `next.config.ts`, `file()` in `src/lib/file.ts`). So every address of a file in `public` that the code asks for goes through `file()`.

## How it works

<details>
<summary><b>The living view of the homepage</b></summary>

The tower is not a flat photo. Every light and weather was rendered in Blender from the same camera. The graphics card mixes these pictures and draws rain, snow, fog, lightning, moon, stars, wind in the trees and the chosen floors on top. Two small data maps say how far away each point is and which floor it belongs to.

- `src/lib/director.ts` decides what is shown: the real weather, or what the section on screen asks for.
- `src/webgl/looks.ts` turns an hour and a kind of weather into light.
- `src/webgl/LivingScene.ts` draws it. It lowers its own sharpness when a device is slow, stops when it is off screen, and frees its memory when you leave the page.
- Screens with more points than the picture (2K and larger) get the tower as a second picture, three times finer (`public/scene/tower-<look>.webp`). It loads last and fades in. `SHARP` in `LivingScene.ts` names the lights that have one.
- **Shooting star:** `src/webgl/shooting.ts`, `EVERY` is the number of seconds.
- Without 3D graphics the site shows the finished pictures. With "reduce motion" or "Calm view" nothing falls or flashes.

If the Blender camera of the homepage changes, `shaders/common.ts`, `webgl/camera.ts` and the pictures in `public/scene` must change together (`v3/website-tools/bake_site.py`, `tower_hd.py`).

</details>

<details>
<summary><b>The 3D homes, the tower and the park</b></summary>

The homes are real 3D models, not a set of pictures. You can stand anywhere in them. There are eight interiors, one for each group of five floors: Garden (1 to 5), Timber (6 to 10), Wave (11 to 15), Pool (16 to 20, the home of floor 18), Stone (21 to 25), Horizon (26 to 30), Sky (31 to 35) and Crown (36 to 40). Walls, doors and glass are the same, everything inside is different.

- **Light.** Five lights were calculated in Blender for every wall, floor and piece of furniture: morning sun, afternoon sun, evening sun, open sky, lamps. The browser mixes them, so every hour of the day has real shadows and real reflected light. `src/webgl/world/light.ts` holds the strength of each light for each hour.
- **Moving.** `rig.ts` is the head of the visitor. Only one way of moving is active at a time: the scroll, the mouse, or the view from above. `walks.ts` holds the walks (`FULL_WALK` for `/residence`, `LAKE_WALK` for the homepage). It is written by `v3/website-tools/world/walk.mjs`, which finds the way through the real doors, never closer than 25 cm to a wall or a chair and never faster than 1 metre per second: do not edit it by hand. The site plays them faster: `HURRY` in `lib/pace.ts` (2) for the walk on the homepage, the parking and the gym, `TOUR` (1.5) for the full tour of a home. `path.ts` holds the best place to stand in each room and the free ways between two rooms.
- **Scroll and speed.** One second of walking is always the same piece of scroll (110 px, 72 px on a phone: `perSecond` in `lib/pace.ts`). The scroll only says where to go, the visitor walks there at his own pace and starts and stops softly (`glide` in `rig.ts`). A very strong scroll changes the picture softly instead of running through the rooms.
- **The floor.** `tour.floor` is the one place that knows the chosen floor. Every page reads it from there. `homeOf(floor)` in `data/floors.ts` gives the interior. `floorNote()` names the interior on screen, `homeLead()` says the size. If the visitor changes to a floor with another interior, the old rooms leave the memory and the new ones load (`HomeWorld.move`).
- **Time of day and weather.** `SkyControl.tsx` is the only control. Both glide in the 3D home and in the places outside. Clouds, rain, snow, fog and lightning are five numbers (`tourSky` in `lib/tour.ts`).
- **Room look.** Finer plaster, cloth with yarn and nap, wide soft contact shadows, calmer pools, lamps also by day. When the camera stands still, twelve slightly moved pictures are added up (`gather` in `world/post.ts`), so lines are clean. The eye gets used to dark and bright rooms (`getUsedTo` in `HomeWorld.ts`). Phones get a lighter version without the fine plaster, the contact shadows and the added pictures.
- **Tower.** `webgl/tower`: the shape comes from code, behind the glass are photographs of our own eight homes (`public/world/tower`, made by `v3/website-tools/window_rooms.py`). `finish.ts` there makes the soft shadows, the glow and the photo look.
- **Walks outside the homes.** `components/places/usePlaceWalk.ts` holds the section and loads, `webgl/places/Guide.ts` leads the visitor (same idea as `rig.ts`), and one of two stages draws. `PlaceWorld.ts`: parking and gym, 3D parts with calculated light, a floor that mirrors, moving lifts. `PictureWorld.ts`: the step garden, 87 Blender pictures with their depth and three calculated ones between each two, always the two nearest ones mixed; upright screens have their own pictures. Tools: `v3/website-tools/places/README.md`.
- **View outside.** The lake and the hills are look-around pictures from Blender, one for each time of day.
- **Opening a floor.** `openFloor` in `sections/OpenedFloor.tsx`. Dark ground comes over the page, `ui/Rising.tsx` draws the tower with the chosen floor in lamp light, and through this floor the visitor looks into the open home. `prepareFloor` in `world/fromAbove.ts` loads every room behind it and draws the view once, so nothing is left to do when the loader goes. A visitor who rests on a floor gets it prepared before the click (`WorldLayer.tsx`). One floor up or down with the same interior needs no loader. "Step inside" (`ui/StepInside.tsx`) stands still in the middle.
- **Why nothing stops.** Work for the graphics card is cut into small pieces (`chores.ts`), wall and cloth pictures are unpacked beside the page (`tiles.worker.ts`). The canvas never changes its size in motion: only the number of points that are really calculated changes (`size.ts`), and when the camera stands still the picture is added up to the full sharpness of the screen. In parking and gym this sum is carried along while the camera moves (`carry` in `world/post.ts`), so the picture stays sharp.
- **The park.** `Places.tsx` with the words in `data/places.ts`. The section stays on screen until all four slides were shown, one slide for each step of the scroll, then the page goes on. No 3D here: three pictures and one film, all made from the Blender model of the building in the same evening light. A strong scroll cannot skip a slide, a real jump (End key, browser back) can. The film (`ui/Film.tsx`) has no buttons and no sound. With less motion, calm view or data saving its first picture stays.
- **Rooms of a home.** `homes/RoomSlider.tsx`: the scroll goes from room to room, the next one opens from the middle like sliding doors.
- **Eight homes.** `HomeSlider.tsx` holds the screen (ScrollTrigger `homes`) until every home was shown. `EACH` = scroll for one home, `REST` = seconds each one stands still. Screens lower than 560 px get a usual slider.
- **Arrow buttons.** `PageArrows.tsx` stands on every page, `lib/parts.ts` finds the next part: the top of each section, and inside a held section the places named in `data-stops`. In the 3D home the arrows go from room to room.
- **Menu bar.** `Header.tsx` hides it while a part with `data-bare` is at the top of the screen (`bare` in `Window.tsx`). Over parts with `data-clear` (tower, park, walks) it has no ground, so it never covers the top of the building.
- **The open page** is marked golden in the menu bar, in the panel "Explore" ("You are here"), in the menu of the phone and in the footer. `openAt()` in `lib/path.ts` decides it, the look stands in `globals.css` (`[aria-current]`). "Floors" is marked while "Choose a floor" is on the screen.
- **First loader.** `components/scene/Loader.tsx` with `lib/opening.ts`: the tower draws itself on a full screen, then the words of the first section come. If a script does not arrive, the page opens by itself after 12 seconds (`src/app/layout.tsx`).
- **Last section.** `WalkHome.tsx`: only the great room and the balcony, also in its choice of places. The other rooms are on `/residence`.
- **Weak devices.** Phones and computers with little memory get smaller pictures. If a device is slow, the picture gets a little smaller while the camera moves and sharp again when it stands.
- **No graphics card, no JavaScript.** `src/lib/canDraw.ts` asks the browser once what it can do. If the processor would have to draw, or there is no 3D at all, the 3D never starts and `components/notice/NoGraphics.tsx` says how to turn it on. "Continue with pictures" shows the finished pictures for the rest of the visit. Contact, terms and privacy come without the message. `NoScript.tsx` does the same when JavaScript is off. While you work on the site, `/?graphics=slow` and `/?graphics=none` show the messages.

To change a text, a stop on the walk or the direction in which a place is shown, edit `src/data`, `path.ts` and the list of places in `walk.mjs`. To change walls or furniture, the home must be calculated again: see `v3/website-tools/world/README.md`.

</details>

## Page speed

Measured with Lighthouse on the finished build on 28 December 2026: phone 91 (3D home) to 100, computer 98 to 100, on every page. It works because text and a finished picture are there at once and everything heavy waits for the visitor (`src/lib/awake.ts`, `src/components/ui/Later.tsx`). The 3D itself is therefore not part of the number: it loads a moment later, 3 to 10 MB. SEO shows 63 to 69 until `NEXT_PUBLIC_SITE_URL` is set, with an address it is 100.

Measure again: `npm run build`, `npx next start -p 3200`, then `npx lighthouse http://localhost:3200/`. Never measure `npm run dev`.

## FPS meter

Add `?fps` to an address, for example http://localhost:3000/?fps. It stays on for this tab until its cross is clicked or an address with `?fps=off` is opened. Visitors never see it. The finished build (`npm run build`, `npm start`) is quicker than `npm run dev`, so judge the speed there.

## Before launch

- [ ] Name, logo, texts and sizes are confirmed. Company name, address and email are in `SITE.company` in `src/data/site.ts`.
- [ ] Terms and privacy policy had a legal check.
- [ ] The three builders on "About us" are real people. Now they are placeholders: "Lorem ipsum" names and drawn figures. Words in `src/data/builders.ts`, photos in `v3/renders/pictures/builders` (upright, 4:5), then `node pictures.mjs builders`.
- [ ] The forms are connected (`REQUEST_WEBHOOK_URL`) and the weather has its key (`OPENWEATHER_API_KEY`).
- [ ] The real web address is set (`NEXT_PUBLIC_SITE_URL`).
- [ ] Credit of the Moon: `public/scene/moon-full.webp`, the night view of the lake and the night picture of the tower are made from the map `v3/website-tools/world/moon_nasa_lro.jpg`, whose source does not name its author. Replace it with the NASA CGI Moon Kit map, run `world/full_moon.py`, `world/flight.py`, `world/moon_still.py`, and add its credit.
- [ ] The site was tested on real phones and in Safari.

No prices are shown on the site. "Contact us for pricing" opens the form. Weather data comes from Open-Meteo and OpenWeather, the credit is in the footer.
