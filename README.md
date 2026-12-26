# The Workshop

A free, offline-first learning, arcade and game-building workshop. The app runs entirely in the browser with local storage and IndexedDB. No account or backend is required.

## Use the site

Open the website from the repository's **Settings → Pages** or the deployment link in **Actions**. Learn includes generated practice and quizzes, Arcade includes games such as Sudoku, and Studio lets you build and save 2D and 3D levels locally.

## Develop locally

Install Node.js 22.12 or later, then run:

```sh
npm ci
npm test
npm run dev
```

Run `npm run build` for a production build. To serve an existing build without installing packages, run `node scripts/serve-static.mjs` and open the address printed in the terminal.

## Publishing

The workflow in `.github/workflows/pages.yml` tests, builds and publishes the site on pushes to `main`. In repository **Settings → Pages**, set the source to **GitHub Actions**.

Projects, scores and study progress stay in each browser. Export projects for backups. Generated questions use templates and have not been teacher-reviewed.

## Level editor

Choose **Studio → Create a level**. Select a plane, choose a tool and click a grid cell. Add or erase blocks, place players, hostiles, moving platforms, quest items and an exit door. In 3D, use the height slider to edit layers. Each plane keeps its own layout.

Choose **Play level** to test. Use A/D or arrows in 2D, WASD or arrows in 3D, and Space to jump. Collect all quest items to unlock the door. The movement-speed slider adjusts player speed. Touch controls are available during play. Export a project file for backups.
