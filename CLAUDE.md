# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

React 19 + Vite 6 admin SPA (PrimeReact, Apollo Client, Formik/Yup). Deployed to GitHub Pages on push to `develop`.

Code comments, docs, commit messages and UI text are in Spanish; follow that.

## Proyecto relacionado

El backend (NestJS 11 + GraphQL schema-first) está en `../../backend/adm-backend` y sirve la API que consume este frontend. Es un repositorio git aparte, con su propio `CLAUDE.md`.

Los documentos GraphQL de aquí deben coincidir con los `.graphql` del backend (`src/modules/**/graphql/*.graphql`). Si un cambio en el frontend necesita un campo, filtro, query o mutation que el backend no expone, avisa de qué hay que cambiar allí: el `.graphql`, el DTO, la entidad (con su migración) y, para filtrar, el `filters-validator` del recurso. Recuerda que el control de acceso real lo hace el backend; los roles de este frontend son solo UX.

## Commands

```bash
npm run dev          # Vite dev server on port 3001
npm run dev:net      # expose on LAN
npm run build        # -> dist/
npm run lint         # eslint . (also lints vendored public/qz-tray.js; src already has known lint errors)
npm run theme:build  # regenerate src/theme/primereact.generated.css from the PrimeReact Lara theme + src/theme/tokens.css (run after upgrading primereact)
```

There are no tests and no typecheck script. `.env` needs `VITE_API_URL=<backend>/graphql`. It is bundled into the client, so never put secrets in it.

## Architecture

- `src/App.jsx`: providers and routes. Uses `HashRouter` because of GitHub Pages. Vite `base` is `/adm-frontend/`; change it together with `homepage` in `package.json` if hosting moves.
- `src/apollo/client.js`: Apollo with `credentials: "include"` (cookie auth) and a token-refresh mutation on unauthorized errors.
- `src/config/` (`routes.js`, `menuConfig.js`) plus `src/hooks/` (`usePermissions`, `useHasRole`, `useFilteredMenu`): role-based route guarding and menu filtering. This is UX only; the backend enforces access.
- `src/modules/<domain>/<resource>/{components,graphql,pages}` mirrors the backend modules. Its GraphQL documents must match the backend's schema-first `.graphql` files.
- `src/components/BaseTable`: shared table that drives backend `ListOptions` filtering, sorting and pagination (`src/enums/conditional-operation.enum.ts` mirrors the backend `ConditionalOperator`).
- The integrated-sale flow keeps pending sales in `localStorage` only.
- Styling: design tokens live in `src/theme/tokens.css` (see `src/theme/README.md`). Use the tokens rather than hard-coded colors.
