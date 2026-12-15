# FunDay

FunDay is a Romanian-language planner with the Diana Quest PWA, companion, sprints, and seasonal progress. This release covers Phase 1 of v2. The existing public installation is available on [GitHub Pages](https://svladut.github.io/FunDay/).

## Run locally

Use Node.js 22.18 or newer, Java 21, Maven 3.9 or newer, and MySQL 8. Use Docker Desktop or Docker Engine with Compose for the bundled MySQL setup.

1. Copy `backend/.env.example` to `backend/.env`. Supply unique values for `DB_PASSWORD` and `MYSQL_ROOT_PASSWORD`. Generate the JWT secret with `openssl rand -base64 32` and set `JWT_SECRET`. Set `DEMO_EMAIL` and `DEMO_PASSWORD` for an optional demo account.
2. Copy `frontend/.env.example` to `frontend/.env.development.local` or add its values to your existing local file. Run `npm ci --prefix frontend`.
3. Run `docker compose --env-file backend/.env up --build -d`, then `npm run dev` from the repository root. Open [the frontend](http://localhost:5173/). [API health](http://localhost:8080/actuator/health) and [Swagger UI](http://localhost:8080/swagger-ui.html) are available locally.

Without Docker, create a MySQL 8 database called `quest` with `utf8mb4` and `utf8mb4_0900_ai_ci`. Grant the application login privileges only on `quest.*`. Export the backend environment values and run `mvn -f backend/pom.xml spring-boot:run -Dspring-boot.run.profiles=dev`. Maven reads the environment of the process that starts it.

## Configuration

| Environment variables | Purpose |
| --- | --- |
| `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD` | MySQL connection. Default port 3306 and schema `quest`. |
| `DB_SSL_MODE` | Connector/J TLS mode. Default `REQUIRED`. Use `VERIFY_IDENTITY` with a trust store containing the provider CA for cloud MySQL. |
| `JWT_SECRET` | Base64 encoding of at least 32 random bytes. Set the same value across instances serving the same session domain. |
| `CORS_ALLOWED_ORIGINS` | Exact comma-separated browser origins, with scheme and optional port. Omit trailing slashes. |
| `COOKIE_SECURE`, `COOKIE_SAME_SITE` | Development can use HTTP cookies. Production forces `Secure`. SameSite defaults to `Lax`. |
| `APP_TIMEZONE`, `APP_FRONTEND_URL`, `PORT` | Default user zone, base URL for account links, and API port. |
| `DEMO_EMAIL`, `DEMO_PASSWORD` | Optional demo credentials in the `dev` profile. The demo account initializes with the original sample data. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`, `SMTP_AUTH`, `SMTP_STARTTLS` | Optional reset and email verification. With SMTP unset, only the dev profile logs the link. |
| `VITE_API_URL`, `VITE_AUTH_TRANSPORT` | API origin and refresh transport, set at frontend build time. An empty origin enables the original local-only mode. |
| `VITE_DEV_SEASON_START` | Development-only first season start-date override. Keep it in the ignored frontend env file. |

## Data and synchronization

- Account mode keeps a browser cache and persistent outbox per account. A signed-in user can keep working offline. Changes retry after reconnect, on tab visibility, or on the next scheduled check.
- Each mutation has a UUID idempotency key. The server serializes writes per owner, assigns increasing revisions and retains tombstones. Simple records use last-write-wins by server revision. Progress and the XP, scroll credit and chest ledgers append immutable records keyed by action. Server-side totals derive from those records. The browser continues to calculate the existing game rules from self-reported activity in this phase.
- Account export contains profile details, sessions, and owned records. Account deletion removes the user's database rows and the matching cache in the active browser. Offline devices receive session revocation when they reconnect. Browser caches may contain optional weight entries. New accounts start with fresh data. The local-only PWA retains its browser JSON tools.
- Calendar rules use each user's IANA timezone. Season dates and the original content remain in the frontend registry in Phase 1. See the [season guide](docs/HOW_TO_ADD_A_SEASON.md).

## Tests and builds

```sh
npm ci --prefix frontend
npm run lint
npm run type-check
npm test
npm run validate:content
npm run build
npm run test:browser
mvn -f backend/pom.xml verify
```

The reproduction steps use a Chromium browser or an existing Microsoft Edge installation. Set `DIANA_BROWSER` to its executable or `DIANA_WEBKIT=1` for WebKit. The browser smoke test uses a build with the API origin unset. For `npm run test:accounts`, allow `http://localhost:5174` in the local API CORS origins, build with `VITE_API_URL=http://localhost:8080`, and leave port 5174 free for the test preview. Maven runs integration tests with Testcontainers MySQL and generates `backend/target/openapi.json`. To use a disposable MySQL test database instead, set `TEST_DB_URL`, `TEST_DB_USER` and `TEST_DB_PASSWORD`. Keep both test suites isolated from the live cluster.

## Deploy and operate

1. Build the [backend Dockerfile](backend/Dockerfile) and deploy to any Java container host. Set `SPRING_PROFILES_ACTIVE=prod` and the backend variables in the host's secret store. Use HTTPS and check `/actuator/health`.
2. Provision `quest` on MySQL 8 using the collation above. Restrict connectivity to the API host. The Flyway login requires migration DDL and data access on that schema. When using separate migration and runtime principals, provide Flyway's separate datasource environment variables and restrict the runtime login to its queries.
3. Set `VITE_API_URL` to the HTTPS API origin before building the frontend. Publish `frontend/dist` to a static host. The Pages workflow supports the `FUNDAY_API_URL` and `FUNDAY_AUTH_TRANSPORT` repository variables. Use a same-site frontend and API when possible so Safari can use the HttpOnly refresh cookie. For a cross-site API, `VITE_AUTH_TRANSPORT=header` stores the rotated refresh token in that tab's session storage. This fallback exposes the token to that tab's JavaScript and requires login again after the tab session ends.
4. Keep service worker updates on the original frontend origin. The service worker caches public assets only. Use cache revalidation for `sw.js`.

### Security checklist

- [ ] Configure production secrets, MySQL TLS verification, a narrow network allowlist, and the frontend's exact browser origin.
- [ ] Use HTTPS and the same-site refresh cookie when available. Access tokens stay in memory and last 15 minutes. Random refresh verifiers are hashed at rest and rotate per device session. [OWASP Session Management](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- [ ] Apply an edge request limit if scaling beyond one API instance. The built-in rate limiter is per instance and the account lock is database-backed. Keep request-body logging disabled.
- [ ] Verify POST requests use the custom client header and the CORS allowlist. Bearer tokens authorize private resource endpoints. [OWASP CSRF Prevention](https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html#employing-custom-request-headers-for-ajaxapi)
- [ ] Exercise export, delete, and device revocation on a staging account. Set retention and deletion policies for provider backups and logs.

## Delivery status

- [x] Phase 1 contains account registration, login, refresh, device sessions, MySQL migrations, and local/offline synchronization.
- [x] Backend integration tests check ownership, token rotation, revocation, rate limits, idempotency, and deletion cascades.
- [x] The production PWA smoke test registers a user, saves a task offline, reloads offline, syncs the completed task and XP to a second browser, and deletes the account.
- [x] Local credentials and per-machine season settings are ignored by Git.
- [ ] Phase 2 adds custom campaigns, flexible sprints, and exact task-duration defaults.
- [ ] Phase 3 adds per-account generated seasons and the cinematic player.

The original UI and content configuration are under `frontend/src/ui/` and `frontend/src/content/`. Change `APP_NAME`, `frontend/index.html`, and the frontend manifest to rename the PWA. Airplane-mode progress, companion selection, study and reading trackers, rewards, and collection remain in the original screens.
