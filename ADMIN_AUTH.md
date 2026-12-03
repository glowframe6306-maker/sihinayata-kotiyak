# Admin authentication

The admin portal authenticates the Owner on the server using `ADMIN_USERNAME` and `ADMIN_PASSWORD`. These values are read only by Vercel Functions and must be configured as Vercel environment variables; never commit them or place them in browser storage.

The session and login rate limits use Upstash Redis over its HTTPS REST API. Configure these additional Vercel environment variables from the Upstash database connection details:

- `UPSTASH_REDIS_REST_URL`
- `UPSTASH_REDIS_REST_TOKEN`

The sign-in endpoints fail closed if any required setting is missing or the Redis service is unavailable. Do not paste the values into source files or chat.

Sessions use a random, HTTP-only, same-site cookie and a server-side Redis record that expires after eight hours. Logout deletes that record. Login attempts are rate-limited per client IP and Owner account. The dashboard route and session checks validate the server-side role and permission before returning protected content.

Run the focused local tests with `node --test tests/admin-auth.test.js`. They use synthetic test-only credentials and a mocked Redis service; they do not verify deployed Vercel configuration or production login.
