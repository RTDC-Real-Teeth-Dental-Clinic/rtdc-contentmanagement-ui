# React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

You can also install [eslint-plugin-react-x](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://github.com/Rel1cx/eslint-react/tree/main/packages/plugins/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])
```

## Generated API contract and errors

Feature DTO exports are aliases of `src/core/api/generated/api.ts`, generated from the adjacent backend's
OpenAPI document. Keep local UI state types separate; do not duplicate backend DTO shapes.

```sh
npm run api:generate  # export the backend contract and regenerate UI types
npm run api:check     # fail if either generated artifact differs from the current backend
```

These commands require the .NET 9 SDK, restored backend dependencies, and the adjacent
`../rtdc-contentmanagement-api` checkout. They use Microsoft's metadata export tooling in the `Contract`
environment, with a random synthetic JWT key and no database migrations, seeding, queries, or media access.
Commit both `contracts/openapi.json` and `src/core/api/generated/api.ts` after changing the backend contract.
Run `api:check` alongside type checks and tests in verification/CI; production UI builds use the committed
types and do not require .NET or backend access.

Errors use `{ code, error, errors, traceId }`. `src/core/api/apiError.ts` validates the generated shape,
reads field-specific errors, and supports legacy `{ error }` messages during rolling upgrades. The editor
displays field errors without clearing unsaved values. Request-error screens display the server reference
for support. HTTP status remains authoritative for authentication, permissions, and retry behavior.

`tests/api-error-contract.test.tsx` covers error parsing, legacy/proxy/network responses, trace display,
retry behavior, and OpenAPI error declarations. The backend suite checks the real HTTP pipeline and
ensures validation failures do not perform writes, while successful JSON and file responses stay unchanged.

## Translation editor regression tests

The entry route handles URL parameters and the permission scope. Editor code lives in
`src/features/entries/editor/`:

- `EntryEditor` composes the form and responsive layout.
- `useEntryEditorData` loads prerequisites, entries, and localizations.
- `useEntryTranslation` selects the language, initializes form values, and guards language switches.
- `useEntryPublishing` handles saves, publishing confirmations, validation errors, and keyboard saves.
- `useEntryEditorSession` coordinates unsaved changes, navigation blocking, and confirmation locks.
- Publishing controls, translation tabs, metadata, relations, and the navigation dialog have dedicated components.
- `formValues` converts date and object fields between the form and API formats.

`src/features/entries/queries.ts` owns the shared editor/table query keys and successful-save cache updates.
Keep mutation targets captured at click time, and update caches through `cacheSavedEntry` so the original
entry and selected translation cannot be mixed. `tests/entry-cache.test.tsx` checks translation isolation,
new-entry cache seeding, and list invalidation across pages and languages.

Run `npm test` for component interaction tests and `npm run test:types` to type-check the tests.
The suite renders the editor, real Ant Design forms/dialogs, and relation controls with mocked API calls.
It covers language selection, publish/update/unpublish confirmations, keyboard saves, missing translations,
metadata, relation linking/unlinking, and language locks during pending or failed actions. Assertions verify
that requests target the selected translation and that the original translation stays unchanged.

Existing entries open in their own language; new entries start in the website's default language.
Publishing confirmations show the language name and code. A missing translation has no inherited metadata
or editable relations until it has been saved. These jsdom tests check behavior, not browser layout.

## Media library structure

The media route supplies the website ID and permission scope. `src/features/media/library/MediaLibrary.tsx`
composes the feature from these modules:

- `useMediaLibraryData`: folder/asset requests, selected-folder details, sorted children, and breadcrumbs.
- `useMediaFolderNavigation`: selection and tree expansion.
- `useMediaPermissions`: website-scoped media permissions passed to cards, navigation, and dialogs.
- `useMediaOperations`: permission-checked mutations, delete confirmations, clipboard feedback, and cache refreshes.
- `useMediaDialogs`: create, rename, and move dialog state, including unsaved names and destinations.
- `useMediaDragDrop`: drag state and self/descendant/current-parent drop checks.
- Sidebar, folder tree, content grid, cards, folder dialogs, and move picker have dedicated components.

`src/features/media/queries.ts` preserves shared media query keys and folder/website-summary invalidation.
Root folder IDs remain `null`; an `undefined` move destination means no selection and disables confirmation.
Dialogs close/reset after successful writes and retain input after failures. Mutation permissions are
checked again at execution time, including Enter submissions and drag-and-drop actions.

`tests/media-library.test.tsx` covers folder creation, rename retry, root moves, deletion, upload destinations,
drop constraints, and permissions revoked while a dialog is open. The existing request-state, permission,
keyboard, and responsive suites continue to exercise the route.

## Responsive browser tests

Run `npm run test:browser` to exercise the app in Chrome at 320, 390, 768, 1024, and 1280 pixel widths. These tests cover navigation drawers, editor and publishing controls, schema fields, wide tables, media selection, and short-screen dialogs. API responses use synthetic fixtures; the tests never connect to the application database or upload real files.

The local default uses an installed Google Chrome. For a bundled Chromium browser (for example, in CI):

```sh
npx playwright install --with-deps chromium
PLAYWRIGHT_CHANNEL=chromium npm run test:browser
```

`npm run test:browser:types` checks browser test types. `npm test` runs the component tests. Failed browser tests save screenshots and traces in the ignored `test-results/` directory.

Debug overlays are off by default so they do not cover mobile controls. To enable them locally, set `VITE_ENABLE_DEVTOOLS=true` in `.env.local`; they stay disabled in production.
