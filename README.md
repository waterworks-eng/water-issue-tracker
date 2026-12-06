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

Setup instructions will be added as the application is developed.

## Screenshots

Screenshots will be added after the UI is implemented.

## Deployment

### Render (free demo/testing)

The root `render.yaml` defines a Render Blueprint for the API, frontend, and PostgreSQL database.

1. Push this repository to GitHub.
2. In Render, create a new Blueprint and select this repository. Review the services and deploy them.
3. Render generates `JWT_SECRET` and connects the API to the managed database. The API applies Prisma migrations when it starts.
4. Open the frontend URL once both services are live. Register a citizen account to test the app.

The Blueprint uses free plans for testing. Free API services can sleep when idle, and free Render Postgres databases expire after 30 days. Upgrade the API and database for a persistent production deployment. Render only supports pre-deploy migration commands on paid web services; the free Blueprint therefore runs the idempotent migration command during API startup.

The Blueprint hides one-click demo logins and the seed script refuses to create demo accounts in production. Do not enable demo logins or run the demo seed against a public database. Set `WEB_ORIGINS` and `VITE_API_URL` to match any custom frontend or API domains.
