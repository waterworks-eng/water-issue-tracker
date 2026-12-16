# Deployment Guide

## Live URLs

- **Frontend:** [https://water-issue-tracker-web-vukf.onrender.com](https://water-issue-tracker-web-vukf.onrender.com)
- **Backend API:** [https://water-issue-tracker-api.onrender.com](https://water-issue-tracker-api.onrender.com)

Open the frontend URL to use the application. The API root returns `Hello World!`; protected endpoints require authentication.

## Render Blueprint

The root `render.yaml` configures the API, frontend static site, and PostgreSQL database.

1. In Render, create or open the Blueprint connected to `waterworks-eng/water-issue-tracker` and the deployment branch.
2. Confirm all three resources are present: `water-issue-tracker-api`, `water-issue-tracker-web`, and `water-issue-tracker-db`.
3. Ensure the API's `DATABASE_URL` references the managed database, `JWT_SECRET` is set, and `WEB_ORIGINS` exactly matches the deployed frontend origin.
4. Ensure the frontend has `VITE_API_URL` set to the API's public URL and `VITE_USE_MOCKS=false`.
5. Apply/sync the Blueprint and wait for the API and frontend to report **Live**.
6. Open the frontend, register a citizen, and verify issue creation. An administrator can create technician accounts and assign dispatch slots from the admin dashboard.

The API start command applies Prisma migrations before starting NestJS. It does not execute `seed.ts`; demo seed data is for local development only.

## Environment Variables

### API service

- `DATABASE_URL`: Render-managed PostgreSQL connection string.
- `JWT_SECRET`: unique secret; do not commit or share its value.
- `WEB_ORIGINS`: exact frontend origin, without a trailing slash.
- `NODE_ENV=production`.

### Frontend static site

- `VITE_API_URL`: public API base URL.
- `VITE_USE_MOCKS=false`.
- `VITE_ENABLE_DEMO_LOGIN=false`.

Frontend `VITE_` variables are embedded into the public build. Never place secrets in them.

## Deployment and Testing Notes

- After changing the Blueprint or service environment variables, redeploy the relevant service. Frontend variables require a new static-site build.
- The API may sleep on a free plan, and free Render PostgreSQL databases have limited retention. Confirm current plan limits in Render before relying on the service for persistent data.
- Do not seed demo accounts into a public or production database.
- Use a separate test database for automated integration tests; never point tests at the production `DATABASE_URL`.
- Verify that both service URLs above still match the Render dashboard if the services are renamed or recreated.
