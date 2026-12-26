# AGENTS.md

This file provides guidance to AI Agents when working with code in this repository.

## Project Overview

A full-stack .NET 10 + React 19 + [TanStack Start](https://tanstack.com/start) template combining ServiceStack backend with a statically exported (prerendered) TanStack Start frontend. Uses ASP.NET Core Identity for auth, OrmLite for application data, and Entity Framework Core for Identity data management.

## Skills

<!-- sync:skills -->
Read the skill for the task before starting it, even if your tools don't load skills automatically:

| Task | Skill |
|---|---|
| Add or change database tables, migrations, CRUD or query APIs | [autoquery](.claude/skills/autoquery/SKILL.md) |
| Create, protect, call or test any other API | [servicestack-api](.claude/skills/servicestack-api/SKILL.md) |
| Send emails, or run slow, retryable or scheduled work | [servicestack-jobs](.claude/skills/servicestack-jobs/SKILL.md) |
| Accept, store and serve uploaded files | [servicestack-uploads](.claude/skills/servicestack-uploads/SKILL.md) |
<!-- /sync:skills -->

For the UI:

- Load or save data, forms, grids and auth in React: [servicestack-react](.claude/skills/servicestack-react/SKILL.md)

## Rules

- Never edit `MyApp.Client/src/lib/dtos.ts` or `src/routeTree.gen.ts`. They're generated from the C# DTOs when the .NET App starts, and from the routes by Vite
- There's no Node.js server in production. Don't use server functions, server routes or middleware, call ServiceStack APIs instead
- Route `loader`s run at build time without a signed in user. Load user data in components
<!-- sync:rules -->
- APIs without an auth attribute, like `[ValidateHasRole]`, are public
- Use OrmLite for application data. Entity Framework is only for Identity tables
<!-- /sync:rules -->
<!-- sync:rules-autoquery -->
- Use AutoQuery for CRUD and queries. Only write a Service for what it can't do
- Never edit a migration that others may have run. Add a new one
<!-- /sync:rules-autoquery -->
<!-- sync:rules-client -->
- `client.api()` never throws. Check `api.succeeded` or `api.error` instead of using `try/catch`
<!-- /sync:rules-client -->

## Common Commands

Requires .NET 10 and Node 24.15 or later. Run each from the folder shown:

```bash
cd MyApp && dotnet watch               # Start .NET and TanStack Start at https://localhost:5001
cd MyApp && npm run migrate            # Run new migrations (OrmLite and EF Core)
cd MyApp && npm run rerun:last         # Revert and re-run the last migration, deleting its data
cd MyApp && npm run ui:build           # Build Tailwind CSS for Razor Pages

dotnet test MyApp.Tests                # Backend tests

cd MyApp.Client && npm install         # Install frontend dependencies
cd MyApp.Client && npm run check       # Format, lint and type check
cd MyApp.Client && npm run fmt         # Fix formatting
cd MyApp.Client && npm run test:run    # Frontend tests
cd MyApp.Client && npm run build       # Prerender all routes to dist/client
```

- If .NET can't configure HTTPS, run `dotnet dev-certs https`
- Vite+ (`vp`) runs the dev server, build, tests, linter and formatter, configured in [vite.config.ts](MyApp.Client/vite.config.ts). There is no ESLint, Prettier or `tsc`

<!-- sync:run-app -->
### Running the App

`dotnet watch` is for developers. AI Agents should run the App in the background from the `MyApp` folder with `dotnet run`, as stopping `dotnet watch` can leave the App running:

```bash
dotnet run > /tmp/myapp.log 2>&1 &
until curl -ksfo /dev/null https://localhost:5001/up || ! kill -0 $!; do sleep 1; done    # Wait until it's ready
```

- If it stops instead, check the log for errors
- Stop it and run it again after changing C# code. New APIs return a 404 until the App is restarted, even with hot reload
- If port 5001 is already in use, the user may be running the App. Ask before stopping it
- Stop the App when you're finished
<!-- /sync:run-app -->

## Development Workflow

<!-- sync:workflow -->
1. Start the App, see [Running the App](#running-the-app)
2. Change the C# DTOs, Services or migrations
3. Run any new migrations, then restart the App, which also updates generated DTOs
4. Change the UI
<!-- /sync:workflow -->
5. Before finishing, run `dotnet test MyApp.Tests`, `npm run check` and `npm run test:run`

<!-- sync:tests -->
Backend tests for real features should follow [BookingsTests.cs](MyApp.Tests/BookingsTests.cs), which runs the whole App in-memory with a new database. Test that users without access are refused.
<!-- /sync:tests -->

<!-- sync:users -->
### Development users

Created with an empty database, all with the password `p@55wOrd`:

| User | Roles |
|---|---|
| `admin@email.com` | Admin, Manager, Employee |
| `manager@email.com` | Manager, Employee |
| `employee@email.com` | Employee |
| `test@email.com` | None |

To call a protected API with `curl`, see Verify in the [servicestack-api](.claude/skills/servicestack-api/SKILL.md) skill.
<!-- /sync:users -->

## Architecture

### Hybrid Development/Production Model

**Development Mode:**
- `dotnet watch` from MyApp starts .NET (port 5001) and the TanStack Start Vite dev server (port 5173), accessible via `https://localhost:5001`
- ASP.NET Core proxies requests to the Vite dev server via `NodeProxy` (configured in [Program.cs](MyApp/Program.cs)), which server-renders each page on request
- Hot Module Replacement (HMR) enabled via WebSocket proxying using `MapNotFoundToNode`, `MapViteHmr`, `RunNodeProcess`, `MapFallbackToNode` in [Program.cs](MyApp/Program.cs)
- The Vite dev server uses `strictPort`, so it fails to start if port 5173 is taken instead of moving to a port .NET isn't proxying

**Production Mode (static export):**
- `npm run build` prerenders every route to HTML in `MyApp.Client/dist/client/` (e.g. `/profile` => `profile.html`), plus `_shell.html`. Publishing copies it to `MyApp/wwwroot/`
- ASP.NET Core serves the prerendered pages directly from `wwwroot` (`MapCleanUrls()` serves them without `.html`) - no Node.js required
- Any route that wasn't prerendered falls back to `_shell.html` (`MapFallbackToFile("_shell.html")`), which renders the page in the browser
- `app.UseRouting()` must stay after `UseDefaultFiles`/`UseStaticFiles`/`MapCleanUrls`, otherwise `/` matches the `_shell.html` fallback instead of serving `index.html`
- `MyApp.Client/dist/server/` is only used to prerender during the build, it is never deployed

### TanStack Start Static Export

Prerendering is configured by `tanstackStart({ prerender, spa })` in [vite.config.ts](MyApp.Client/vite.config.ts):
- `prerender.crawlLinks` prerenders every page linked from a prerendered page, starting from `/`. `prerender.filter` skips links to .NET pages (`/api`, `/ui`, `/admin-ui`, `/Identity`, etc.); add new .NET-served path prefixes to `serverPaths`
- Routes with path params (e.g. `/posts/$id`) are only prerendered for the values linked from other pages, every other value is rendered in the browser from `_shell.html`
- `spa.maskPath: '/spa-shell'` generates `_shell.html` from [routes/spa-shell.tsx](MyApp.Client/src/routes/spa-shell.tsx). Don't remove it: generating the shell from `/` replaces the prerendered `index.html`
- [routes/$.tsx](MyApp.Client/src/routes/$.tsx) catches unknown paths so the shell hydrates without errors before showing the 404 page

Because there's no Node.js server in production:
- **Don't use TanStack Start server functions (`createServerFn`), server routes or middleware** - call ServiceStack APIs with `client` from `@/lib/gateway` instead
- **Route `loader`s and `beforeLoad` run at build time** when prerendering (and on every request in dev), with no signed-in user or browser APIs. Fetch per-user or frequently changing data in components (e.g. `useEffect` / `useClient()`), as [HelloApi.tsx](MyApp.Client/src/components/HelloApi.tsx) does
- Pages are prerendered signed-out. `init()` in [lib/gateway.ts](MyApp.Client/src/lib/gateway.ts) loads the metadata and signed-in user after hydration (called from [routes/__root.tsx](MyApp.Client/src/routes/__root.tsx)). Protect pages with `ValidateAuth()` from [lib/auth.tsx](MyApp.Client/src/lib/auth.tsx), which waits for `useAppReady()` before redirecting. Never redirect signed-out users before `useAppReady()` is `true`
- Guard browser-only APIs (`window`, `localStorage`, `document`) in `useEffect` or with `typeof window !== 'undefined'`, since every component also renders in Node.js during prerendering

<!-- sync:startup -->
### Modular Startup Configuration

AppHost uses .NET's `IHostingStartup` pattern to split configuration across multiple files in `MyApp/`:
- [Configure.AppHost.cs](MyApp/Configure.AppHost.cs) - Main ServiceStack AppHost registration
- [Configure.Auth.cs](MyApp/Configure.Auth.cs) - ServiceStack AuthFeature with ASP.NET Core Identity integration
- [Configure.AutoQuery.cs](MyApp/Configure.AutoQuery.cs) - AutoQuery features and audit events
- [Configure.Db.cs](MyApp/Configure.Db.cs) - Database setup (OrmLite for app data, EF Core for Identity)
- [Configure.Db.Migrations.cs](MyApp/Configure.Db.Migrations.cs) - Runs OrmLite and EF DB Migrations and creates initial users
- [Configure.BackgroundJobs.cs](MyApp/Configure.BackgroundJobs.cs) - Background job processing
- [Configure.HealthChecks.cs](MyApp/Configure.HealthChecks.cs) - Health monitoring endpoint

This pattern keeps [Program.cs](MyApp/Program.cs) clean and separates concerns. Each `Configure.*.cs` file is auto-registered via `[assembly: HostingStartup]` attribute.
<!-- /sync:startup -->

### Project Structure

```
MyApp/                         # .NET Backend (hosts both .NET and TanStack Start)
├── Configure.*.cs             # Modular startup configuration
├── Migrations/                # EF Core Identity migrations + OrmLite app migrations
├── Pages/                     # Identity Auth Razor Pages
└── wwwroot/                   # Production static files (from MyApp.Client/dist/client)

MyApp.Client/                  # TanStack Start Frontend
├── src/
│   ├── routes/                # File-based routes (TanStack Router)
│   │   ├── __root.tsx         # Root layout: <html> document, head, providers, init()
│   │   ├── index.tsx          # Home page (/)
│   │   ├── profile.tsx        # Auth-protected page (/profile)
│   │   ├── forbidden.tsx      # 403 page (/forbidden)
│   │   ├── $.tsx              # Catch-all 404 page
│   │   └── spa-shell.tsx      # Only used to generate _shell.html
│   ├── routeTree.gen.ts       # Generated by TanStack Router on dev/build, never edit
│   ├── router.tsx             # Router instance (getRouter)
│   ├── lib/
│   │   ├── dtos.ts            # Auto-generated from C# on .NET App startup
│   │   ├── gateway.ts         # ServiceStack JsonServiceClient, init(), useAppReady()
│   │   ├── auth.tsx           # ValidateAuth() and appAuth()
│   │   └── utils.ts           # Utility functions
│   ├── components/            # React components
│   └── styles/                # Tailwind CSS
└── vite.config.ts             # Vite+ config: TanStack Start prerendering, dev/build, lint, fmt, test

MyApp.ServiceModel/            # DTOs & API contracts
└── *.cs                       # C# data models and Request/Response DTOs

MyApp.ServiceInterface/        # Service implementations
├── Data/                      # EF Core DbContext and Identity models
└── *Services.cs               # ServiceStack service implementations

MyApp.Tests/                   # .NET tests (NUnit)
├── TestApp.cs                 # Runs the real App in-memory for tests
├── BookingsTests.cs           # Example API integration tests
└── MigrationTasks.cs          # Migration task runner

config/
└── deploy.yml                 # Kamal deployment settings
.github/
└── workflows/
    ├── build.yml              # CI build and test
    ├── build-container.yml    # Container image build
    └── release.yml            # Production deployment with Kamal
```

### Database Architecture

<!-- sync:database -->
**Dual ORM Strategy:**
- **OrmLite**: All application data (faster, simpler, typed POCO ORM)
- **Entity Framework Core**: ASP.NET Core Identity tables only (Users, Roles, etc.)

Both use the same SQLite database by default (`App_Data/app.db`). Connection string in `appsettings.json`.
<!-- /sync:database -->

<!-- sync:migration-files -->
**Migration Files:**
- `MyApp/Migrations/20240301000000_CreateIdentitySchema.cs` - EF Core migration for Identity
- `MyApp/Migrations/Migration1000.cs` - OrmLite migration for app tables (e.g., Booking)

Run `npm run migrate` to execute both. The App only runs them by itself when the database is empty. For changes to Identity tables use `dotnet ef migrations add <Name>` in `MyApp`.
<!-- /sync:migration-files -->

### Authentication Flow

<!-- sync:auth-flow -->
1. ASP.NET Core Identity handles user registration/login via Razor Pages at `/Identity/*` routes
2. ServiceStack AuthFeature integrates with Identity via `IdentityAuth.For<ApplicationUser>()` in [Configure.Auth.cs](MyApp/Configure.Auth.cs)
3. Custom claims added via `AdditionalUserClaimsPrincipalFactory` and `CustomUserSession`
<!-- /sync:auth-flow -->
4. ServiceStack APIs use `[ValidateIsAuthenticated]` and `[ValidateHasRole]` attributes for authorization (see [Bookings.cs](MyApp.ServiceModel/Bookings.cs))

### Routing

<!-- sync:routing -->
- `/api/*` → ServiceStack APIs
- `/Identity/*` → ASP.NET Core Identity Razor Pages, styled with `MyApp/tailwind.input.css`
- `/ui/*` → API Explorer
- `/admin-ui/*` → Admin UI for users and database (requires Admin role)
- `/up` → Health check
<!-- /sync:routing -->
- All other routes → TanStack Start: proxied to the Vite dev server in dev, prerendered `*.html` pages or the `_shell.html` fallback in production

Add pages by creating files in `MyApp.Client/src/routes/` (e.g. `routes/about.tsx` => `/about`, `routes/posts.$id.tsx` => `/posts/$id`) with `createFileRoute()`. The route tree is regenerated by `vp dev` / `vp build`. Link to pages with `<Link to="/about">` from `@tanstack/react-router` so they are client-side navigations and get prerendered by `crawlLinks`. A page only linked from client-rendered content (e.g. after an API call) won't be discovered, add it to `pages` in `tanstackStart()` to prerender it.

<!-- sync:background-jobs -->
### Background Jobs

Configured in [Configure.BackgroundJobs.cs](MyApp/Configure.BackgroundJobs.cs). See the [servicestack-jobs](.claude/skills/servicestack-jobs/SKILL.md) skill.
<!-- /sync:background-jobs -->

<!-- sync:deployment -->
## Deployment

GitHub Actions workflows in `.github/workflows/` uses [Kamal for Deployments](https://react-templates.net/docs/deployments):
- `build.yml` - CI build and test
- `build-container.yml` - Docker image build
- `release.yml` - Kamal deployment to production

Configure `KAMAL_DEPLOY_HOST` in GitHub secrets for your hostname. Kamal config in `config/deploy.yml` derives service names from repository name.
<!-- /sync:deployment -->
