/**
 * Preloaded by `bun test` in this app (see bunfig.toml), before `@starivaprint/db`
 * constructs its default client. Database tests inject PGlite instances, so
 * nothing connects to this placeholder URL.
 */
process.env.POSTGRES_URL = "postgres://test:test@localhost:5432/test";
process.env.ADMIN_EMAILS = "admin@test.local";
process.env.LOG_LEVEL = "warn";
