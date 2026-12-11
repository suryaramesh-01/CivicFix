# CivicFix – Smart Public Issue Management System (MERN + MongoDB)

CivicFix is a full-stack, role-based municipal civic issue management system built with **React, TypeScript, Tailwind CSS, Recharts, OpenStreetMap/Leaflet, Node.js, Express, and MongoDB (Mongoose)**.

---

## Key Capabilities

- **Three Role-Isolated Portals**:
  - **Citizen (`/citizen/*`)**: Register and log in, report issues with GPS/Leaflet map pin, JPG/PNG/MP4/WEBM uploads, English/Tamil Voice Input & Voice Reader, AI triage & duplicate check, real-time SSE notifications, status timeline, satisfaction feedback, and complaint reopening.
  - **Field Staff (`/staff/*`)**: Dedicated `/staff/login`, view only assigned complaints, interactive map, accept assignments, upload before/progress/after photos & videos, submit resolution proof (enforced on backend). Cannot delete or independently close complaints.
  - **Administrator (`/admin/*`)**: Dedicated `/admin/login`, command dashboard with 8 live KPI cards and 7 Recharts analytics charts (daily, weekly, monthly, category, status, department performance, resolution rate) with date filtering, full complaint/user/staff/department/feedback management, overdue SLA alerts, and CSV + PDF exports.
- **Public Portal**: Live community impact stats, anonymized public complaint tracking (`CF-YYYY-00001`), About, How It Works, FAQ, Help, Contact, Privacy, and Terms pages.

---

## Quick Start (One Command)

```bash
cd civicfix
npm install
cd server && npm install && cd ..
npm run dev
```

This starts:
- **Express + MongoDB API** on `http://localhost:5000`
- **Vite React Frontend** on `http://localhost:5173` (with `/api` proxied to `:5000`)

### MongoDB Configuration (`server/.env`)
- By default, `server/.env` connects to `MONGO_URI=mongodb://127.0.0.1:27017/civicfix` (or your MongoDB Atlas URI).
- If no local `mongod` service is running on port `27017` and `USE_MEMORY_MONGO_FALLBACK=true` is enabled, the backend automatically boots an embedded local `mongod` engine (`mongodb-memory-server`) storing data in `server/.mongo-data` so the full application works immediately.

---

## Default Demo Accounts (Auto-Seeded in MongoDB)

| Role | Login URL | Email | Password |
| :--- | :--- | :--- | :--- |
| **Administrator** | `/admin/login` | `admin@civicfix.gov` | `Admin@12345` |
| **Field Staff** | `/staff/login` | `staff@civicfix.gov` | `Staff@12345` |
| **Citizen** | `/login` | `citizen@civicfix.gov` | `Citizen@12345` |

Public registration (`/register`) **always** creates a `citizen` account. Admins can create additional Field Staff or Admin accounts from **Field Staff** or **User Management**.

---

## Optional Integrations (`server/.env`)

- **Email Notifications (Resend)**: Set `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, and `CLIENT_URL` in `server/.env`.
- **AI Triage & English ↔ Tamil Translation**: Set `GEMINI_API_KEY` or `GOOGLE_TRANSLATE_API_KEY` (or `TRANSLATION_API_URL`) in `server/.env`.

---

## Testing & Production Build

```bash
npm test
npm run build
```
