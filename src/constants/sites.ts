// Points the CLI at an unreleased renderer build (a cli.mjs path) instead of
// the one shipped in the package.
export const NOTRA_SITES_RUNTIME_ENV_VAR = 'NOTRA_SITES_RUNTIME';

// Overrides where the Sites toolchain is installed on first use.
export const NOTRA_SITES_CACHE_DIR_ENV_VAR = 'NOTRA_SITES_CACHE_DIR';

// Written into an installed toolchain folder once its dependencies are in place.
export const SITES_READY_FILE = '.notra-ready';

// A package the renderer needs at runtime; if it resolves next to the shipped
// renderer, the toolchain is already installed (for example in this repo).
export const SITES_PROBE_PACKAGE = 'astro/package.json';
