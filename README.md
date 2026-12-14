# water-issue-tracker
# Community Water & Infrastructure Issue Tracker

A full-stack community platform for reporting, tracking, and resolving
water and infrastructure problems.

## Sustainable Development Goals

- SDG 6: Clean Water and Sanitation
- SDG 11: Sustainable Cities and Communities

## Project Overview

Citizens can report infrastructure issues, upvote urgent reports,
and track repair progress. Administrators can prioritise issues and
assign technicians, while technicians update repair statuses and notes.

## Technology Stack

- Frontend: React
- Backend: NestJS
- Database: PostgreSQL
- ORM: Prisma
- Authentication: JWT and role-based access control

## Team
## Team Members
1, Abdiaziz Suleiman - Backend Lead |
2, Weyne Onzere - Frontend Lead|
3,Tshidi Malope - Team Lead, QA & Deployment 
## Features

- Citizen issue reporting
- Issue feed and upvoting
- Administrator triage and dispatch
- Technician workbench
- Repair progress tracking
- SLA escalation alerts

## Installation


### Prerequisites
- Node.js and npm
- PostgreSQL
### Run locally
1. Clone the repository and create a PostgreSQL database for local development.
2. Configure the API in `api/.env`:
   ```dotenv
   DATABASE_URL="postgresql://USER:PASSWORD@localhost:5432/water_issue_tracker?schema=public"
   JWT_SECRET="replace-with-a-long-random-local-secret"
   WEB_ORIGINS="http://localhost:5173"
   PORT=3000
   ```
   Replace `USER` and `PASSWORD` with your local PostgreSQL credentials. Keep `.env` files out of version control and use a different secret for every environment.
3. Install API dependencies, generate the Prisma client, and apply the database migrations:
   ```bash
   cd api
   npm ci
   npx prisma generate
   npx prisma migrate dev
   npm run start:dev
   ```
4. In a second terminal, configure and start the frontend:
   ```bash
   cd apps/web
   npm ci
   ```
   Create `apps/web/.env.local` with:
   ```dotenv
   VITE_API_URL="http://localhost:3000"
   VITE_USE_MOCKS="false"
   VITE_ENABLE_DEMO_LOGIN="false"
   ```
   Then run:
   ```bash
   npm run dev
   ```
   Open the local URL printed by Vite. You can optionally run `npx prisma db seed` from `api` to add demo users and issues; only use this on a local development database.


## Screenshots
# Homepage
![Homepage screenshort](apps/web/Assets/Homepage.png)
# Citizen page
![Citizenpage screenshort](apps/web/Assets/citizenpage.png)

# Citizen Issue Report Page
![Citizen issue report screenshort](apps/web/Assets/citizenReporting.png)

# Technician Page
![Technician page screenshort](apps/web/Assets/technicianpage.png)

# Admin Page
![Admin page screenshort](apps/web/Assets/Admindashboard.png)

# Admin work bench page
![Admin dashboard screenshort](apps/web/Assets/adminworkbench.png)

# Admin issue page
![Admin issue page](apps/web/Assets/Adminissuepage.png)

## Tests

The API uses Jest for unit tests and Jest/Supertest for HTTP end-to-end tests:

```bash
cd api
npm run test -- --runInBand
npm run test:e2e -- --runInBand
```

The unit tests cover authentication, role guards, issue filtering, upvotes, status changes, and dispatch assignment. The HTTP tests exercise registration, login, role-protected technician management, issue reporting, upvoting, status changes, dispatch, and rating. E2E tests replace Prisma with an in-memory test adapter; they do not write to the configured or production database. A separate PostgreSQL migration/integration test is not currently configured.

## Deployment

### Render

The root `render.yaml` defines a Render Blueprint for the API, frontend, and PostgreSQL database. In Render, create a Blueprint from this repository, review the services, and deploy. Render supplies the database connection and generates `JWT_SECRET`; the API applies Prisma migrations at startup.

#### Live application

- **Frontend:** [https://water-issue-tracker-web-vukf.onrender.com](https://water-issue-tracker-web-vukf.onrender.com)
- **Backend API:** [https://water-issue-tracker-api.onrender.com](https://water-issue-tracker-api.onrender.com)

Open the frontend URL to use the application. The API root returns `Hello World!`; protected endpoints require authentication. Public registration creates citizen accounts only. Administrators create technician accounts from the admin dashboard; an initial administrator account must be provisioned separately.
#### Demo/testing
The Blueprint uses free plans for demonstration and testing. Free API services can sleep when idle, and the free Render PostgreSQL database expires after 30 days. Treat this setup as temporary: do not rely on it for durable production data.

Do not select a staff role through public registration or use demo accounts on a production database. After an administrator creates a technician account, the technician can sign in through the same frontend login page.
#### Production
- Upgrade the API service and PostgreSQL database to paid plans before using the app for production. The frontend is a static site and can generally remain on the free plan.
- Configure and verify automated database backups using the options available for your database plan. Confirm the retention period, document how to restore a backup, and test the restore process periodically.
- Set production environment variables in the Render dashboard (or a protected environment group), never in committed files:
  - **API:** `DATABASE_URL` (the managed database connection string), `JWT_SECRET` (a unique, strong secret), and `WEB_ORIGINS` (the exact frontend origin or comma-separated origins allowed to call the API). Render provides `PORT`.
  - **Frontend:** `VITE_API_URL` (the API's public URL), `VITE_USE_MOCKS=false`, and `VITE_ENABLE_DEMO_LOGIN=false`. `VITE_API_URL` is included in the public frontend build; do not put secrets in `VITE_` variables.
- If using custom domains, update both `WEB_ORIGINS` and `VITE_API_URL` to match them.
- Do not enable demo logins or run the demo seed against a public or production database. The seed script refuses to run when `NODE_ENV=production`.
