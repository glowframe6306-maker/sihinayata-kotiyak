# Admin authentication

The admin portal authenticates the Owner on the server using `ADMIN_USERNAME` and `ADMIN_PASSWORD`. These values are read only by Vercel Functions and must be configured as Vercel environment variables; never commit them or place them in browser storage.

The session and login rate limits use Upstash Redis over its HTTPS REST API. Configure these additional Vercel environment variables from the Upstash database connection details:

- `UPSTASH_REDIS_REST_URL`
- `UPSTASH_REDIS_REST_TOKEN`

The sign-in endpoints fail closed if any required setting is missing or the Redis service is unavailable. Do not paste the values into source files or chat.

Sessions use a random, HTTP-only, same-site cookie and a server-side Redis record that expires after eight hours. Logout deletes that record. Login attempts are rate-limited per client IP and Owner account. The dashboard route and session checks validate the server-side role and permission before returning protected content.

The Owner Dashboard is served only after server-side Owner-role and permission checks. Its overview, user, quiz, application, report, and settings sections currently show unavailable states because this project has no server-side data models or APIs for those records. Legacy registrations created before the server-side Registration flow are stored in each visitor's browser and are not a shared Owner data source. Do not expose those browser-local records or secrets through the Owner Dashboard.

## Registration records and uploaded images

The Owner Registration page reads submitted records from Neon Postgres and delivers image files through authenticated server routes backed by a **private** Vercel Blob store. The existing Upstash REST credentials are used for registration request rate limiting; they do not store registration data or files.

Registration accepts JPEG and PNG images only, with the existing three-file and 5 MB per-file limits. Before a registration is marked submitted, the server retrieves each private Blob and decodes its contents to verify the format, declared MIME type, and filename extension; malformed or oversized content is rejected.

Before registration submissions can be stored:

1. Provision a Neon Postgres database and configure its `DATABASE_URL` for the required environment.
2. Apply `db/migrations/001_registration_ticket_system.sql` to that database. The application does not run schema migrations automatically.
3. Create a private Vercel Blob store and connect it to the project. Vercel supplies `BLOB_STORE_ID` and short-lived `VERCEL_OIDC_TOKEN` credentials to connected deployments. The code creates short-lived, per-file upload URLs; private image bytes are never served from public Blob URLs.
4. Ensure the existing `UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` configuration is present for rate limiting.

No database, Blob store, production environment setting, or migration was provisioned or changed as part of the code update. Until these services are provisioned and the migration is applied, registration submission and the Owner registration list fail closed with an unavailable state; the public form does not show success without a server-confirmed saved record.

Earlier public registrations were stored only in each submitter's `localStorage` under `skl_regs`, and contained only the client-generated reference, name, category, and browser timestamp. Age, phone, dream, and photo bytes were not retained there. Those historical details and images cannot be recovered or migrated from this repository; existing browser-local entries are left untouched. New server-side submissions retain all form values, consent time, ticket number, and original uploaded files.

Run local tests with `npm test`. The registration tests use in-memory test doubles and do not write to production storage or verify deployed provider configuration.
