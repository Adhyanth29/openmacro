# OpenMacro

An open-source, on-device nutrition tracker: fast food logging, barcode scanning, a smoothed weight trend, an adaptive expenditure (TDEE) estimate and a weekly coach that sets calorie and macro targets.

It is a clean-room project. The algorithms are written from public descriptions and standard energy-balance maths (see [`docs/adr`](docs/adr)); no code or assets come from any commercial app.

## Features

- **Logging:** search, barcode scan, recent and frequent foods (2 taps to re-log), quick add, custom foods, copy previous day.
- **Fruit and vegetables:** 1,100+ generic items from USDA SR Legacy ship with the app and work offline.
- **Barcode lookup:** this phone's cache, then [Open Food Facts](https://world.openfoodfacts.org), then [USDA FoodData Central](https://fdc.nal.usda.gov). Store brands (Albert Heijn, Jumbo, Tesco, Walmart Great Value, Kroger, …) are found when they are in those databases. Store websites are never scraped ([ADR 0001](docs/adr/0001-no-store-scraping.md)).
- **Weight trend:** an exponential moving average of daily weigh-ins.
- **Expenditure:** a 42-day regression of weight change against intake on complete days, blended with a Mifflin-St Jeor prior ([ADR 0002](docs/adr/0002-stateless-expenditure.md)).
- **Weekly check-in:** target = expenditure + goal rate; it moves at most 150 kcal per week and never goes below 1200 kcal (women) or 1500 kcal (men).
- **Private by default:** all data lives in SQLite on the phone. Export and import go through a JSON backup file. On Android the app asks GitHub once a day whether a newer release exists; nothing about you is sent.

Terms are defined in [`GLOSSARY.md`](GLOSSARY.md).

## Run it

```bash
npm install
npx expo start      # scan the QR code with Expo Go (Android/iOS)
npx jest            # algorithm, provider and backup tests
npx tsc --noEmit && npx eslint .
```

Builds for the stores: `npx eas-cli@latest build` (no Mac needed for iOS).

For US barcodes, add a free USDA API key (from api.data.gov/signup) in Settings. Without one, the app uses USDA's rate-limited demo key.

## Layout

| Path | What lives there |
|---|---|
| `src/core` | Pure TypeScript domain logic (trend, expenditure, coach, food maths), fully unit-tested |
| `src/data` | Food providers (Open Food Facts, USDA) and the barcode/search catalog |
| `src/db` | SQLite schema, migrations, queries, backup |
| `src/app` | Screens (expo-router) |
| `src/ui` | Design tokens, components, charts |

## Data and licences

- Code: MIT (see `LICENSE`).
- Open Food Facts data: [Open Database License](https://opendatacommons.org/licenses/odbl/1-0/).
- USDA FoodData Central data: public domain.
- Not medical advice.
