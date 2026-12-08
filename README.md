# AxiomLab — Computational Knowledge Engine

AxiomLab is a local-first, deterministic mathematical and scientific computational knowledge engine built with TypeScript, React, Tailwind CSS, Decimal.js, Math.js, KaTeX, and Plotly.

Unlike prompt-wrapper tools that rely on language models to guess math, AxiomLab parses and routes natural-language and symbolic queries through dedicated, unit-tested mathematical and scientific modules. It works immediately after `npm install` with zero required API keys or database accounts, while providing ready-to-enable adapters for Firebase Auth/Firestore cloud sync and optional server-side AI explanations.

---

## Main Features

- **Natural-Language & Symbolic Query Studio**: Supports expressions, equations, English number words (`"twenty-five percent of eight hundred"`), Unicode operators (`×`, `÷`, `²`, `π`, `√`), equation symbol toolbar, syntax guide, and ambiguity clarification prompts.
- **Arbitrary-Precision Arithmetic (`Decimal.js`)**: 50-digit decimal precision eliminating IEEE-754 floating-point drift (`0.1 + 0.2 = 0.3`), exact rational fraction detection, percentages, ratios, factorials, and complex arithmetic.
- **Symbolic Algebra**: Simplification, polynomial expansion, quadratic & rational-root factorization, linear/quadratic/complex equation solving, numerical root bracketing, and Gaussian elimination for multi-variable linear systems.
- **Calculus**: Symbolic first and higher-order derivatives, critical points, symbolic elementary antiderivatives, adaptive Simpson definite integration with error bounds, and directional limit evaluation.
- **Linear Algebra**: Matrix addition/subtraction/multiplication, transpose, determinant, inverse (with singularity rejection), rank, RREF, trace, eigenvalues/eigenvectors, and `Ax = b`.
- **Statistics & Probability**: Sample vs. population variance/standard deviation, quartiles/IQR, OLS linear regression with scatter plot, normal confidence intervals, combinatorics (`C(n,r)`, `P(n,r)`), Bayes' theorem, Binomial, Normal, and Poisson distributions.
- **Unit Conversions & Dimensional Validation**: 16 categories (Length, Area, Volume, Mass, Time, Speed, Acceleration, Force, Energy, Power, Pressure, Temperature, Frequency, Angle, Data Storage, Electrical) with exact affine temperature formulas and strict dimensional mismatch rejection.
- **Physics, Chemistry & Engineering**: Kinematics, Newtonian force, kinetic/potential energy, universal gravitation, ideal gas law, waves, Coulomb's law, IUPAC 118-element molar mass, exact rational chemical equation balancer, aqueous pH/pOH, dilution, Ohm's law, parallel/series resistors, and axial stress.
- **Interactive Graphing Workbench (`Plotly.js`)**: Multi-function 2D Cartesian plots (with asymptote discontinuity breaks), parametric curves, polar curves, 3D surfaces, histograms, and scatter/regression charts.
- **Local-First Persistence (`IndexedDB`) & Dataset Analyzer**: Automatic local computation history, saved/favorite calculations, and CSV/JSON/TXT dataset import with column statistics and regression plotting.
- **Non-Blocking Web Worker Execution**: Heavy calculations and plots execute off the main UI thread with timeout and cancellation (`Escape` / Cancel).

---

## Screenshots

To add genuine screenshots for your repository:

1. Start the local application (`npm run dev`) and open `http://localhost:3000`.
2. Capture screenshots of:
   - The Compute workspace with a calculus or linear-system result + KaTeX & Plotly output (`docs/screenshots/compute-studio.png`)
   - The Interactive Graphing Workbench (`docs/screenshots/graphing-studio.png`)
   - The Datasets statistical analyzer (`docs/screenshots/datasets-view.png`)
3. Save them under `docs/screenshots/` and reference them with standard Markdown image syntax.

---

## Technology Stack

- **Frontend**: React 19, TypeScript, Vite, Tailwind CSS v4, Lucide Icons
- **Computation**: `decimal.js`, `mathjs`, custom TypeScript symbolic/numerical modules, Web Workers
- **Math Rendering & Visualization**: `katex`, `plotly.js-dist-min` (lazy-loaded)
- **Backend & Validation**: Express (`server.ts`), `zod`, optional `@google/genai` server-side explanation adapter
- **Persistence & Cloud (Optional)**: Browser `IndexedDB` (default guest mode), Firebase Auth & Firestore adapter (`firebase`)
- **Testing**: Vitest, React Testing Library, jsdom

---

## Architecture Overview

```text
User Query
  └─> Input Validation & Normalization (Unicode, number words, injection checks)
       └─> Deterministic Query Interpreter (Intent classification & parameter extraction)
            └─> Domain Engine Router (Arithmetic, Algebra, Calculus, Linear Algebra, Stats, Units, Science, Graphing)
                 └─> Verification & Formatting (Exact vs. approximate, KaTeX, steps, assumptions)
                      └─> Result View + Optional Server-Side AI Tutor Explanation
```

### Folder Structure

```text
├── api/                     # Vercel serverless function adapter (/api/compute)
├── netlify/functions/       # Netlify serverless function adapter
├── src/
│   ├── components/
│   │   ├── mathematics/     # KatexBlock, EquationToolbar, ComputationResultView
│   │   └── visualization/   # Lazy-loaded PlotlyChart component
│   ├── engine/              # UI-independent deterministic math & science engines
│   │   ├── algebra/
│   │   ├── arithmetic/
│   │   ├── calculus/
│   │   ├── constants/       # CODATA 2022 constants, 118 IUPAC elements, concept library
│   │   ├── datasets/        # Secure CSV/JSON/TXT parser
│   │   ├── formatting/
│   │   ├── geometry/
│   │   ├── graphing/
│   │   ├── interpreter/
│   │   ├── linear-algebra/
│   │   ├── number-theory/
│   │   ├── numerical/
│   │   ├── probability/
│   │   ├── router/
│   │   ├── scientific/      # Physics, Chemistry, Engineering modules
│   │   ├── statistics/
│   │   ├── trigonometry/
│   │   ├── units/
│   │   └── validation/
│   ├── features/            # Explore, Graphing, Datasets, Workspace, Settings views
│   ├── services/            # Web Worker client, IndexedDB store, Firebase adapter, AI client
│   ├── tests/               # Vitest unit & UI integration suites
│   ├── types/               # Shared TypeScript contracts
│   └── workers/             # Web Worker entrypoint
├── server.ts                # Full-stack Express + Vite server
├── firestore.rules          # User-ownership Firestore security rules
├── storage.rules            # Firebase Storage upload restrictions
├── vercel.json              # Vercel build & security headers
└── netlify.toml             # Netlify build & function redirects
```

---

## Prerequisites & Windows / VS Code Local Setup

1. Install **Node.js LTS** (v20 or v22 recommended) from [nodejs.org](https://nodejs.org/).
2. Open the project folder in **Visual Studio Code** on Windows.
3. Open the VS Code integrated terminal (`Ctrl + \``) and install dependencies:
   ```powershell
   npm install
   ```
4. *(Optional)* Copy `.env.example` to `.env` if you want to configure optional Firebase cloud sync or Gemini AI explanations:
   ```powershell
   Copy-Item .env.example .env
   ```
   **No `.env` edits are required to run the full computational engine locally.**
5. Start the development server:
   ```powershell
   npm run dev
   ```
6. Open `http://localhost:3000` in your browser.

---

## Available Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Starts the Express + Vite full-stack development server on port 3000 |
| `npm run build` | Builds the production frontend bundle into `dist/` |
| `npm run start` | Serves the application via `tsx server.ts` |
| `npm run typecheck` | Runs strict TypeScript compiler checks (`tsc --noEmit`) |
| `npm run lint` | Runs TypeScript static checks (`tsc --noEmit`) |
| `npm run test` | Executes the Vitest unit and React Testing Library test suite |

---

## Supported Operations Summary

- **Arithmetic**: `+ - * / ^ ! mod`, `sqrt`, `cbrt`, `ln`, `log10`, `log2`, `exp`, percentages, ratios, complex numbers.
- **Algebra**: `solve ...`, systems (`solve x + y = 10 and 2x - y = 5`), `factor ...`, `expand ...`, `simplify ...`.
- **Calculus**: `derivative of ...`, `second derivative of ...`, `integrate ...`, `integrate ... from a to b`, `limit of ... as x -> a`.
- **Linear Algebra**: `det`, `inv`, `transpose`, `rank`, `rref`, `trace`, `eigenvalues of [[...]]`, matrix `+`, `-`, `*`.
- **Statistics & Probability**: `mean`, `median`, `mode`, `variance`, `standard deviation`, `quartiles`, `linear regression (x1,y1), ...`, `confidence interval mean=... sd=... n=...`, `C(n,r)`, `P(n,r)`, `bayes`, `binomial`, `normal`, `poisson`.
- **Number Theory & Numerical Methods**: `is N prime`, `prime factors of N`, `gcd(...)`, `lcm(...)`, `a^b mod m`, `fibonacci N`, `newton <expr> x0=...`, `bisection <expr> on [a, b]`.
- **Conversions & Science**: `convert <val> <unit> to <unit>`, `kinetic energy`, `potential energy`, `kinematics`, `ideal gas`, `gravitation`, `coulomb`, `wave`, `molar mass of <formula>`, `balance <reactants -> products>`, `pH of [H+] = ...`, `dilution`, `ohms law`, `parallel/series resistors`, `stress`.

---

## API Documentation

### `GET /api/health`
Returns engine health and whether optional AI explanation is configured.

### `POST /api/compute`
Evaluates a query deterministically on the server.
```json
{
  "query": "derivative of x^3 + 2x",
  "options": { "angleUnit": "rad", "precision": 10 }
}
```

### `POST /api/datasets/validate`
Validates and parses a CSV, JSON, or TXT dataset (max 5 MB), returning structured column statistics.

### `POST /api/ai/explain`
Optional server-side endpoint using `@google/genai` (`gemini-4-hydrogen`). It strictly explains an **already verified** `ComputationResult` and returns `{ "available": false }` gracefully when `GEMINI_API_KEY` is unset.

---

## Authentication, Database & Storage Configuration (Optional)

AxiomLab defaults to **Guest Mode** using browser `IndexedDB`. To activate cloud accounts and synchronization:

1. Create a Firebase project and enable **Authentication** (Email/Password and/or Google) and **Cloud Firestore**.
2. Deploy `firestore.rules` and `storage.rules` to enforce strict user-level ownership (`users/{userId}/...`).
3. Populate the `VITE_FIREBASE_*` keys in `.env` (or your hosting provider's environment variables).
4. Keep any server-side secrets (`GEMINI_API_KEY`) strictly unprefixed (never prefix secrets with `VITE_`).

---

## Security Architecture

- **Input Validation**: Query length limits, delimiter balancing, prototype-pollution & script pattern rejection, and `zod` schema validation on all `/api/*` routes.
- **No Raw HTML Injection**: KaTeX renders via `katex.render()` DOM API; uploaded datasets are strictly parsed as data and never executed.
- **HTTP Security Headers & Rate Limiting**: Configured in `server.ts`, `vercel.json`, and `netlify.toml` (CSP, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, `Permissions-Policy`, and 120 req/min API rate limiting).
- **Remaining Operational Note**: In-memory rate limiting in `server.ts` resets on server restart and is per-instance; for high-traffic multi-instance deployments, back rate limiting with Redis or an edge WAF.

---

## Deployment

### Vercel
1. Push this repository to GitHub.
2. Import the repository in Vercel. `vercel.json` automatically configures `npm run build`, `dist/` output, SPA rewrites, security headers, and `/api/compute`.
3. Optionally configure `GEMINI_API_KEY` and `VITE_FIREBASE_*` environment variables in Vercel Project Settings.

### Netlify
1. Import the repository in Netlify. `netlify.toml` automatically configures `npm run build`, `dist/`, `netlify/functions/compute.ts`, SPA redirects, and security headers.
2. Note: Express `server.ts` is used for local Node.js / container hosting; serverless deployments on Vercel and Netlify execute `/api/compute` via `api/compute.ts` and `netlify/functions/compute.ts`.

---

## Known Limitations & Optional Python SymPy Service

- **Symbolic Integration**: The built-in TypeScript symbolic integrator supports polynomials, linear combinations, basic trigonometric, exponential, and `1/x` forms. Non-elementary antiderivatives (e.g., `exp(-x^2)`) explicitly return `unsupported` and recommend definite numerical integration via adaptive Simpson quadrature.
- **Advanced Symbolic Algebra (Optional SymPy Service)**: Operations requiring full Risch integration, multivariate Groebner bases, or symbolic differential equation solving would require an optional separate Python/SymPy microservice. AxiomLab intentionally keeps Python optional so local Node.js setup and Vercel/Netlify deployment remain single-step.

---

## License

MIT — see [LICENSE](./LICENSE).
