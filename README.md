# Listem

Tame your work, shopping list and whatnot you need to do with Listem task management app.

## Demo

[You can see it in action right here.](https://arturt.github.io/listem/)

## Features

Progressive Web App with realtime database.

* Lists
  * create list
  * rename list
  * share list with other users
  * manage access to list
  * soft delete list (move to trash)

* Items
  * add item to list
  * rename item
  * search items by name
  * tick and untick item
  * remove item permanently

* Trash
  * restore list
  * remove list permanently

## Technology stack

* Firebase
* Angular
* TypeScript
* Sass
* HTML

## Deployment

The app is hosted on GitHub Pages, at <https://arturt.github.io/listem/>. Pages serves the root of the `gh-pages` branch, which contains only the built files. The source code lives on `main`.

Deployment is manual. Pushing to `main` does not deploy anything.

### How to deploy

Use the Node.js version from `.nvmrc`. You also need push access to the `origin` remote.

```sh
npm install
npm run clean:dist
npm run github-deploy:prod
```

* The build uses your working directory, including uncommitted changes, so commit and push to `main` first.
* `clean:dist` matters because everything in `dist` is published, including files left over from previous builds.
* Do not use `npm run github-deploy` for a release. It is a shortcut for `github-deploy:dev`, which publishes a development build to the same place.

### What the deploy command does

1. Builds the production version of the app into `dist`, with URLs prefixed with the repository name taken from the `origin` remote (`/listem/`).
2. Adds an empty `.nojekyll` file, so that GitHub Pages serves the files as they are.
3. Commits the content of `dist` to the `gh-pages` branch, with the message `Updates`, and pushes it to `origin`.

GitHub Pages then publishes the branch, which can take a few minutes. The configuration is in `config/webpack.github-deploy.js`.

### How users get the new version

The service worker (`src/service-worker.js`) loads pages from the network first and uses the cache only when offline, so a new version is visible the next time the app is opened or refreshed. Other files are loaded from the cache first. JavaScript and CSS files have a content hash in their names, so a new build is never mixed up with an old one.

Increase the version in `CACHE_NAME` in `src/service-worker.js` before a deploy when:

* you changed a file whose name stays the same, such as an icon in `src/assets`; otherwise users keep the cached copy
* you want tabs that are already open to reload on their own; this happens when the user comes back to the tab, and only if the service worker file has changed

### Hosting under a different path

The `/listem/` path is hardcoded in `src/index.html`, `src/404.html` and `src/assets/icon/manifest.json`. Update these files if you rename the repository or host the app elsewhere.
