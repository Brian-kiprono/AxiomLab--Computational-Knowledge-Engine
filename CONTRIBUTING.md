# Contributing to AxiomLab

Thank you for your interest in contributing to AxiomLab.

## Engineering Principles

1. **Mathematical Correctness First**: Every computational capability must be backed by deterministic algorithms, explicit input validation, and reference unit tests in `src/tests/`.
2. **Honest Limitations**: Never fabricate symbolic results or silently ignore singular matrices, division by zero, or non-convergent numerical iterations. Return clear, structured error or unsupported states.
3. **Engine / UI Separation**: Place all mathematical and scientific logic under `src/engine/`, never inside React UI components.
4. **Security**: Never commit `.env` files, API keys, or credentials. Validate all external payloads with `zod` on API endpoints.

## Development Workflow

```bash
npm install
npm run typecheck
npm run test
npm run build
```

Submit pull requests against `main` with passing unit tests and TypeScript checks.
