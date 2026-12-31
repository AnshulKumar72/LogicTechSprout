# TechSprout

TechSprout is a full-stack EdTech platform built phase by phase from the supplied specification.

## Requirements

- Node.js 20.19+ (Node.js 22+ recommended)
- npm 10+

## Install and run

```powershell
npm install
npm run seed
npm run dev
```

MongoDB must be running locally at `mongodb://127.0.0.1:27017/techsprout` or configured in `server/.env`. The client runs at the Vite URL shown in the terminal (default <http://localhost:5173>) and the API at <http://localhost:4000>.

The seed command is for development only and refuses to run when `NODE_ENV=production`. It is idempotent and creates demo accounts, permissions, listings, courses, events, assessments, certificates, and 50 learner accounts. Never run it against production data.

## Configuration

Copy `server/.env.example` to `server/.env` to configure the API. Copy `client/.env.example` to `client/.env` to configure the API and Google sign-in. Replace the example JWT secrets and configure SMTP before deploying.

```powershell
Copy-Item server/.env.example server/.env
Copy-Item client/.env.example client/.env
```

### Google sign-in and deployment

1. In Google Cloud Console, create or select a project, configure and publish the OAuth consent screen (or add test users while testing), and create an OAuth 2.0 **Web application** client.
2. Add each frontend origin (for local development, `http://localhost:5173`; add your production frontend origin as well) under **Authorized JavaScript origins**. Origins must not include a path.
3. Set the same client ID in `client/.env` as `VITE_GOOGLE_CLIENT_ID` and in the backend environment as `GOOGLE_CLIENT_ID`. Never put a client secret in the frontend.
4. On Render, set `NODE_ENV=production`, `MONGODB_URI` to the MongoDB Atlas connection string, and allow the Render service IPs in the Atlas network access rules. Configure `CLIENT_ORIGIN` with the exact frontend origin(s), `FRONTEND_URL` with the primary frontend URL, strong unique `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET` values, and `GOOGLE_CLIENT_ID`. For email on Render Free, use Resend: verify `techsprout.in` (or another sending domain), set `RESEND_API_KEY`, and set `MAIL_FROM` to an address on that verified domain. Keep the API key only in Render's server environment, never in the client. SMTP remains supported for environments that allow outbound SMTP.
5. For Cloudflare Pages, deploy the repository-root `functions/api/[[path]].js` Pages Function; the production client uses the same-origin `/api/v1` proxy so browser session cookies stay on the Pages site. Production cookies are Secure and HTTP-only. For a same-site local setup, use `COOKIE_SAME_SITE=lax`. Ensure the frontend uses HTTPS in production.

The production API server can also host the built frontend from `client/dist`. Run `npm run build` before `npm start`; the server serves that build for frontend routes (including React deep links) while keeping API routes and uploads on their existing handlers. The production client uses the same-origin `/api/v1` API path.

Sign-up offers Student, Educator, and Recruiter account types; Admin and Super Admin are not public sign-up options. Super Admins can independently enable or disable each public portal in Platform Settings. Disabled roles are hidden from sign-up and login and are rejected by the authentication API; this does not terminate sessions that were already active. Student accounts can be created with email/password or Google. Educator and Recruiter applications are reviewed before access is enabled. Google sign-in does not create missing accounts: users must choose Google sign-up first. On login, selecting a portal checks it against the account's assigned role; leave portal detection automatic to sign in as Admin or Super Admin with existing credentials. Selecting a portal never grants a role. A profile is required only when applying for an internship, not to browse or use the dashboard.

## Demo logins

| Role        | Email                    | Password       |
| ----------- | ------------------------ | -------------- |
| Super Admin | `admin@techsprout.in`    | `Admin@123`    |
| Admin       | `manager@techsprout.in`  | `Admin@123`    |
| Educator    | `educator@techsprout.in` | `Educator@123` |
| Student     | `student@techsprout.in`  | `Student@123`  |

Seeded learner accounts use `learner01@techsprout.in` through `learner50@techsprout.in`, all with password `DemoUser@123`.

## API

- OpenAPI documentation: <http://localhost:4000/api/docs>
- Health check: <http://localhost:4000/api/health>
- Authentication endpoints: `/api/v1/auth/register`, `/login`, `/google`, `/refresh`, `/logout`, `/me`, `/verify-email`, `/forgot-password`, and `/reset-password`
- Public listings: `/api/v1/internships`, `/jobs`, `/courses`, and `/events` (search, filters, sorting, and pagination)
- Public submissions: `/api/v1/contact`, `/inquiries`, and `/educator-requests`
- Student actions: `/api/v1/applications`, `/enrollments`, and `/events/:id/register` (authenticated)
- Student workspace: `/api/v1/student/dashboard`, `/applications`, `/events`, `/certificates`, `/offer-letters`, `/internship-tasks`, and `/profile` (Student role required). Students can submit one project per assigned task through `/api/v1/student/internship-tasks/:id/submission`; the server enforces task status and deadlines and permits resubmission only after a change request. Offer PDFs, task attachments, and submission files are stored outside public uploads and require an authenticated owner or administrator to download.
- Internship administration: `/api/v1/admin/internship-tasks` publishes tasks for selected students; `/api/v1/admin/internship-submissions` supports paginated review and feedback. Administrators can issue/retry offers and review submissions from the dashboard.
- Internship evaluations: administrators score work quality, timeliness, communication, and initiative; cohort ranks (1–3) are manually assigned and unique per internship. Students can review their own scores and feedback in the dashboard.
- Internship certificates can be requested only for selected interns with a manually assigned top-three rank. They remain unavailable to students and public verification until a Super Admin approves them; revocation removes the generated PDF.
- Notification emails tied to in-app updates record delivery attempts without storing email bodies. Administrators can retry failures from Email Delivery; retries are capped at five attempts per notification.
- Profile API alias: `GET` and `PUT /api/v1/profile`; profile completion is calculated by the server and internship applications require verified email, a complete profile, and no existing application.
- Assessments: `/api/v1/tests`, `/quizzes`, and `/attempts` support scheduled tests, published quizzes, resumable timed attempts, answer autosave, server-side scoring, and per-question result review (Student role required)

In development, when no email provider is configured, password-reset links are printed to the server terminal; contact, quote, educator, and event submissions explicitly report that their email notification was not sent. Production requires either `RESEND_API_KEY` or the complete `SMTP_HOST`, `SMTP_USER`, and `SMTP_PASSWORD` configuration. Render Free web services block outbound SMTP on ports 25, 465, and 587, so use the Resend HTTPS API there.

## Build progress

Phase 0 established the monorepo, responsive layouts, purple design system, and all page routes. Phase 1 adds MongoDB models, authentication APIs, database-backed role permissions, demo seeding, and API documentation. Phase 2 implements the public home, about, internship, job, course, event, educator, services, contact, and 404 pages with live listing APIs and form submissions. Phase 3 adds login, registration, password recovery, automatic refresh, protected role-based dashboards, and the student dashboard, applications, event participation, certificates list, and profile workflows. Phase 4 adds student test and quiz catalogs, sanitized assessment questions, resumable timed attempts, autosave, server-side scoring, detailed results, retake limits, and quiz certificate records. Phase 5 adds administrator dashboards, database-backed CRUD and user/RBAC management, applicants and event attendance, reporting/export, SMTP diagnostics, and settings that control jobs, events, notifications, registration, and maintenance mode. Educator management, certificate PDFs/public verification, uploads, and final polish remain for later phases.

Assessment tests open at their configured `scheduledAt` time, while published quizzes are immediately available. Quiz attempts use a 60% pass threshold because the quiz model does not define a separate passing-score field. Test scores use the test's configured passing score. Test answers received after the server-side deadline are ignored; the final score uses the last answer set saved before expiry.

PDF resumes and profile images are uploaded through the authenticated `/api/v1/uploads` endpoint. Uploaded files are validated for PDF/image type and size limits. Resume PDFs are served through an authenticated download route: owners can access their own resume, admins can review application resumes, and recruiters can access resumes only for listings they created. Profile images remain public; certificate PDFs are generated by the server and are available through public verification and download routes.

The client uses responsive WebP logo assets and lazy-loads analytics charts only on admin dashboard and reports pages. `client/public/robots.txt` allows public-page crawling and disallows account and dashboard routes.
