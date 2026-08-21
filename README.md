# E-Voting Client

Frontend application for the E-Voting system. This client provides interfaces for three main user roles: voters, election admins, and political parties.

## Architecture

The project is structured around distinct portals:
- **Voter Portal:** Registration, login, and voting interface.
- **Admin Portal:** Dashboard for managing elections and verifying entities.
- **Party Portal:** Registration and campaign management for political parties.

Authentication is JWT-based — tokens are issued by the backend, stored in `localStorage`, and decoded client-side. OTP verification is also backend-driven. Global state relies on React Context and React Query.

## Tech Stack

- React 18 + Vite
- TypeScript
- Tailwind CSS + shadcn/ui
- React Router DOM
- React Query & Context API
- React Hook Form + Zod
- Recharts (for dashboard analytics)

## Project Layout

```text
src/
├── api/          # Axios config and API clients
├── components/   # Shared UI components and shadcn components
├── contexts/     # Auth and Election contexts
├── data/         # Constants and static data
├── hooks/        # Custom React hooks
├── lib/          # Utilities
├── pages/        # Route components (Dashboards, Login, Voting, etc.)
├── App.tsx       # Routing setup
└── main.tsx      # Entry point
```

## Local Development

### Prerequisites

Node.js is required. The project uses `npm` by default, but `bun` is also supported.

### Setup

1. Install dependencies:
```bash
npm install
```

2. Environment variables:

   Copy the template below into a `.env` file at the project root and fill in the values.

   ```bash
   # Points to the running backend API. Change the port if your local backend runs elsewhere.
   VITE_API_BASE_URL=http://localhost:5000/api
   ```

3. Start the dev server:
```bash
npm run dev
```

### Build

To create a production build:
```bash
npm run build
```
