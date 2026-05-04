# Time-Off Microservice

A robust NestJS and React-based microservice for managing employee time-off requests with real-time and batch synchronization with external HCM systems.

## Features

- **Just-in-Time (JIT) Sync**: Automatically checks the HCM for balance replenishments if a local request would otherwise be rejected.
- **Real-time Synchronization**: Immediate HCM sync and balance deduction upon manager approval.
- **Batch Reconciliation**: On-demand reconciliation to ensure local balances match the HCM "Source of Truth".
- **Automatic Day Calculation**: Frontend automatically calculates request duration based on start and end dates.
- **Defensive Validation**: Local balance checks prevent invalid requests before they reach the HCM.
- **Robust Error Handling**: Clear feedback for synchronization failures or insufficient balances.

## Tech Stack

- **Backend**: NestJS, TypeORM, SQLite
- **Frontend**: React, Tailwind CSS, Lucide Icons, Motion
- **Runtime**: Node.js, tsx (TypeScript Execution)
- **Build Tool**: Vite

## Prerequisites

- Node.js (v18 or higher)
- npm

## Getting Started

### 1. Extract the ZIP file
Extract the contents of the provided ZIP file to a folder on your local machine.

### 2. Install dependencies
Open a terminal in the project folder and run:
```bash
npm install
```

### 3. Run the application
Start the development server (runs both NestJS backend and Vite frontend):
```bash
npm run dev
```
The application will be available at `http://localhost:3000`.

### 4. Run Tests
To execute the E2E and unit tests:
```bash
npm test
```

## Project Structure

- `src/server/`: NestJS backend source code.
  - `time-off/`: Core business logic, entities, and controllers.
  - `hcm-mock/`: Mock HCM system for local development and testing.
- `src/App.tsx`: Main React frontend application.
- `data/`: Directory containing the local SQLite database (`database.sqlite`).

## API Endpoints

- `GET /api/time-off/balance`: Fetch current balance for an employee.
- `POST /api/time-off/request`: Submit a new time-off request.
- `POST /api/time-off/sync`: Trigger a batch reconciliation with the HCM.

## License

Private / Proprietary
