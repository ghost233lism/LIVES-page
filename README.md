# LIVES

**Lifting In-the-Wild Videos into Editable 4D Scenes**

[Open the project page](https://ghost233lism.github.io/LIVES-page/) · [Video reconstructions](https://ghost233lism.github.io/LIVES-page/#examples) · [Method](https://ghost233lism.github.io/LIVES-page/#method) · [Results](https://ghost233lism.github.io/LIVES-page/#results)

The opening shot turns into an interactive reconstruction. Orbit the scene, drag objects, toggle layers, or compare materials with normals, depth, semantics and wireframes. The gallery pairs nine source videos with synchronized reconstructions.

The site supports English and Chinese. A WebGL 2 browser provides the interactive view. Other browsers can use the video comparisons.

## Local development

Use Node.js 24 and npm.

```sh
npm ci
npm run dev
```

Run `npm run build` to produce the static site in `dist/`. Run `npm run preview` to serve it locally. With Google Chrome installed, run `npm test` after building to check desktop and mobile playback, the 3D transition and the 1080p fallback.

## Site files

- `index.html` and `src/` contain the page, bilingual text and Three.js viewer.
- `public/media/scene/` contains the geometry, motion and camera data.
- `public/media/clips/` contains the opening, paired comparisons and preview loops.
- `public/media/research/` contains the method figures.
- `public/licenses/` contains third-party license notices.

## Publishing

Each push to `main` triggers the [GitHub Pages workflow](https://github.com/ghost233lism/LIVES-page/actions/workflows/pages.yml). It builds the site with Vite and publishes only `dist/`. Keep asset paths relative so the site works under `/LIVES-page/`.
