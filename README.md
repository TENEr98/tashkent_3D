<div align="center">

# 3D Tashkent

**A living 3D model of Tashkent: 80 landmarks, moving streets, one city you can fly through.**

![Flying over 3D Tashkent](docs/demo.gif)

Live demo: coming soon at **view-tashkent3d.uz** · [Quick start](#quick-start) · [Landmarks](#landmarks) · [Roadmap](#roadmap)

[Русская версия ниже](#по-русски)

</div>

---

Tashkent has blue domes, Soviet modernism and glass towers standing within a few blocks of each other. This project rebuilds that mix in 3D in the browser, with one goal: someone who lives here should know where they are within two seconds.

It is a city, not a set of renders. Streets have traffic, crossings have lights, pavements have people, and you can look at any of it from any angle.

## What's inside

- **80 landmarks**, from Chorsu Bazaar to Magic City, with every museum and the big hotels, and over a hundred restaurants and wedding halls with guests at the tables
- **Streets with life in them:** cars, buses, traffic lights, pedestrians, ambulances and fire engines
- **The metro:** walk into any station; 15 are built in detail after photographs, the others say that they are still being built
- **A free camera**, from bird's-eye view down to the pavement, or on foot and behind the wheel
- **Real data:** streets, buildings and bus routes from OpenStreetMap, live weather, and building sites from the public register

## Quick start

You need [Node.js](https://nodejs.org) 22. The city data is already in the repository.

```bash
git clone https://github.com/TENEr98/tashkent_3D.git
cd tashkent_3D
npm install
npm run dev
```

Then open http://localhost:5173. If `git clone` complains about the hash algorithm, update git: this repository uses SHA-256.

## Where things are

| Folder | What is in it |
| --- | --- |
| [`frontend`](frontend) | the site, all that opens in the browser: pages and buttons in `src`, Tashkent itself in `tashkent` (landmarks, metro, cars, customs, buildings sent in by residents), the map, models, sounds and pictures in `public` |
| [`backend`](backend) | a small server in Rust that prepares lighter pieces of the city for phones. The site works without it |
| [`engine`](engine) | the engine: roads, cars, people, sky. It knows nothing about Tashkent and can show any city |
| [`tools`](tools) | for developers, never sent to a visitor: the map builder, Blender scripts, the photo studio, checks |
| [`docs`](docs) | how it works, how to help, what is real and what is invented |
| [`deploy`](deploy) | putting it on a server |

## Landmarks

| Chorsu Bazaar | Tashkent Circus |
|:---:|:---:|
| ![Chorsu Bazaar](frontend/public/places/bazar-chorsu.jpg) | ![Tashkent Circus](frontend/public/places/tashkentskiy-tsirk.jpg) |
| **Amir Timur Museum** | **Alisher Navoi metro station** |
| ![Amir Timur Museum](frontend/public/places/gosudarstvennyy-muzey-istorii-temuridov.jpg) | ![Alisher Navoi metro station](docs/metro.jpg) |

![One street in April, July, October and January](docs/shots/trees-seasons.jpg)

## What is real and what is not

Streets, building outlines, parks, metro lines and bus routes come from the map. Landmarks are built by hand from map outlines and photographs. Ordinary facades, most trees, cars, people and bus intervals are invented, and about 92% of building heights are estimates. The full list is in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) (in Russian).

## Roadmap

- [x] Morning, day, sunset and night, with lit windows and street lamps
- [ ] Traffic without jams (in progress), and emergency vehicles that drive to a real call
- [ ] Districts with their own character: mahallas, Soviet blocks, business towers
- [x] Trees with real crowns, plane trees and poplars, through all four seasons
- [ ] The cars Tashkent actually drives: Cobalt, Gentra, Spark
- [x] All the museums, the big hotels, restaurants and wedding halls

Everything else is in the [issues](https://github.com/TENEr98/tashkent_3D/issues), each with its limits and acceptance criteria.

## Contributing

You don't need to write code to help. If you live in Tashkent and a building looks wrong, [open an issue](https://github.com/TENEr98/tashkent_3D/issues/new/choose) with a photo and one sentence about what's off.

You can also add a building yourself: put a 3D model and a short description into a folder and send a pull request. The steps are in [CONTRIBUTING.md](docs/CONTRIBUTING.md) (in Russian). Good places to start: [good first issue](https://github.com/TENEr98/tashkent_3D/labels/good%20first%20issue).

## Built with

TypeScript, React, [Three.js](https://threejs.org) and Vite. The site is static files, any web server can give them out.

Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Weather and air quality: [Open-Meteo](https://open-meteo.com). Settlement history: WSF Evolution, DLR. Building sites: the [Shaffof qurilish](https://dshk.shaffofqurilish.uz) register of the Ministry of Construction of Uzbekistan. Authors of the 3D models are listed in [credits.html](frontend/public/credits.html).

## License

The code is under the [MIT License](LICENSE). It does not cover the models, photos and data in `frontend/public/`: they keep their own licenses, listed in [docs/DEVELOPMENT.md](docs/DEVELOPMENT.md) and [credits.html](frontend/public/credits.html). A few models and the building register may be used for non-commercial purposes only.

---

## По-русски

**Живой 3D-Ташкент: 80 достопримечательностей, улицы с движением и город, по которому можно летать.**

Голубые купола, советский модернизм и стеклянные башни стоят в Ташкенте в паре кварталов друг от друга. Проект собирает всё это в 3D прямо в браузере, и цель у него одна: житель города должен за две секунды понять, где он находится.

По улицам ездят машины, на перекрёстках работают светофоры, по тротуарам идут люди, можно спуститься в метро, а камеру поднять над городом или опустить до уровня пешехода.

Запуск описан в разделе [Quick start](#quick-start), что в какой папке лежит, в разделе [Where things are](#where-things-are), по-русски в [docs](docs). Если какое-то здание не похоже на настоящее, [создайте issue](https://github.com/TENEr98/tashkent_3D/issues/new/choose) с фотографией и парой слов о том, что не так. Своё здание можно добавить самому: [как это сделать](docs/CONTRIBUTING.md).

---

<div align="center">

If you recognised a place you know, leave a star. It helps other people find the city.

</div>
