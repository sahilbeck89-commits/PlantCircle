# PlantCircle

**Shared plant care, one scan away.**

PlantCircle is a community-based plant-care platform designed for hostels, colleges, classrooms, offices, and shared living spaces. Every plant receives a unique QR code—anyone scanning that QR code can view its public care card and record watering without creating an account.

---

## Key Features

- **Public QR Plant Care Cards (`/p/[slug]`)**: Mobile-first care cards accessible without login, displaying watering/sunlight requirements, last-watered history, and a one-tap **"I watered it"** action.
- **Double-Watering Protection**: Surfaces recently-watered status (`"Already watered 2 hours ago. Skip today!"`) so community members avoid accidental overwatering.
- **Personalized Dashboard (`/dashboard`)**: Overview metrics, prioritized attention queue (overdue and due-today plants), illustrative weather advisory, and filterable plant collection.
- **Community Groups & Profiles (`/groups`, `/plants`, `/profile`)**: Shared spaces for coordinating care across roommates, labs, and teams.
- **Clean Data-Access Boundary**: All frontend data calls live in `apps/web/lib/data.ts`, ready to swap from mock data to FastAPI endpoints without modifying UI components.

---

## Technology Stack

| Layer | Technology |
| --- | --- |
| **Frontend** | Next.js (App Router), TypeScript, Tailwind CSS, Lucide Icons |
| **Backend (Planned)** | Python FastAPI |
| **Database (Planned)** | Supabase PostgreSQL |
| **Authentication (Planned)** | Supabase Auth |
| **Version Control** | Git & GitHub |

---

## Repository Structure

```text
PlantCircle/
│
├── apps/
│   ├── web/                 # Next.js frontend (Stage 1 complete)
│   └── api/                 # FastAPI backend (placeholder for next phase)
│
├── docs/
│   ├── architecture.md
│   ├── database-schema.md
│   └── api-documentation.md
│
├── .gitignore
├── .env.example
├── README.md
└── package.json
```

---

## Installation

### Prerequisites

- **Node.js** 20+ and **npm**
- **Python** 3.11+ (for future `apps/api` backend development)

### 1. Clone and configure environment

```bash
git clone <your-repo-url>
cd PlantCircle
cp .env.example apps/web/.env.local
```

### 2. Install frontend dependencies

```bash
npm --prefix apps/web install
```

---

## Development Commands

Run commands from the repository root:

```bash
# Start Next.js development server (http://localhost:3000)
npm run dev

# Run TypeScript typecheck
npm run typecheck

# Run ESLint
npm run lint

# Build production bundle
npm run build
```

---

## Roadmap

- **Stage 1 (Complete)**: Design system, landing page, auth UI, dashboard, and public QR care card (`/p/[slug]`) with mock data.
- **Stage 2**: Full My Plants listing, individual plant detail pages, care schedules, care history timeline, and printable QR tags.
- **Stage 3**: Groups management, group members, shared plants, and invite links.
- **Stage 4**: Printable A4 QR sheets, community help posts, photo uploads, and FastAPI + Supabase integration.
