# Engineering foundation

The web application and versioned HTTP API use a same-origin interface. Vite
forwards `/api` to Express during development. The diagnostics page checks API liveness
with the shared health contract. API readiness separately checks authenticated
PostgreSQL connectivity with `SELECT 1`.

`apps/api/src/app.ts` constructs the Express application and accepts a database
probe for testing. `server.ts` owns the HTTP listener, connection pool, and signal
handling. Keep server secrets, database access, and migration logic on the API
side. Put public schemas in `packages/contracts` and import them through the
package's public entry point.

The renderer workspace has no React or server dependencies. Preserve its
independent browser-facing boundary when adding Canvas and MediaRecorder
in their approved phases. Product media stays local to the browser.
