# Deployment Guide

## 1. Project Overview

The Community Water & Infrastructure Issue Tracker is a full-stack application aligned with UN Sustainable Development Goals 6 (Clean Water and Sanitation) and 11 (Sustainable Cities and Communities).

The application consists of:

- **Frontend:** React
- **Backend:** NestJS
- **Database:** PostgreSQL
- **ORM:** Prisma
- **Authentication:** JWT and role-based access control

## 2. Deployment Architecture

The application will be deployed as two services:

- **API:** NestJS backend
- **Client:** React frontend

The backend will connect to a production PostgreSQL database.

## 3. Backend Deployment

**Hosting provider:** To be confirmed

Deployment steps:
1. Configure the production database.
2. Set the required environment variables.
3. Install backend dependencies.
4. Generate the Prisma Client.
5. Apply database migrations.
6. Build the NestJS application.
7. Start the production server.
8. Verify the API endpoints.

Required environment variables will be documented in `api/.env.example`.

## 4. Frontend Deployment

**Hosting provider:** To be confirmed

Deployment steps:
1. Install frontend dependencies.
2. Configure the production API URL.
3. Build the React application.
4. Deploy the generated production files.
5. Verify frontend-to-backend communication.

## 5. Production URLs

- **Frontend:** Pending deployment
- **Backend API:** Pending deployment

## 6. Deployment Issues and Resolutions

Deployment issues and their resolutions will be documented here as they arise.

## 7. Final Verification

The team will verify:
- User registration and login.
- Role-based access.
- Citizen issue reporting.
- Administrator triage and dispatch.
- Technician status updates.
- Issue resolution and citizen tracking.
- Production database connectivity.
