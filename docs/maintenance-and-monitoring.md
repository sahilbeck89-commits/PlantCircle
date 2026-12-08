# PlantCircle Monitoring, Backups & Maintenance

## 1. Monitoring & Observability
- **Backend Health:** Poll `GET /health` (configured as Render's `healthCheckPath`).
- **Request Tracing:** Every API response includes `X-Request-ID` and logs `req_id`, `method`, `path`, `status`, and `duration_ms` without logging tokens, passwords, or secrets.
- **Rate Limiting:** In-memory sliding-window rate limiting protects `/api/v1/qr/{token}/scan`, `/api/v1/qr/{token}/water`, and `/api/v1/storage/{bucket}/upload` (`429 Too Many Requests`).
- **Error Tracking (Recommended):** Connect Sentry SDK to FastAPI and Next.js in production if deeper stack-trace aggregation is needed.

## 2. Backups & Recovery
> **Note:** Automated database backups are not verified until enabled in your Supabase Dashboard plan.

- **Database Migrations:** Keep all schema changes in `supabase/migrations/` (`001`–`012`+). Never edit previously applied migrations; create a new numbered migration for fixes or rollbacks.
- **Supabase Backups:** Verify daily backups / Point-in-Time Recovery (PITR) under **Supabase Dashboard → Database → Backups**.
- **Storage Recovery:** Supabase Storage object deletions are permanent unless versioned/backed up externally.
- **Deployment Rollback:** Roll back frontend deployments via Vercel Deployment History and backend deployments via Render Rollbacks.

## 3. Routine Maintenance
- **Weekly:** Review Render HTTP 4xx/5xx logs and Supabase Auth logs for unusual spikes.
- **Monthly:** Run `npm outdated` (`apps/web`) and review `apps/api/requirements.txt` for security patches; run `pytest` and `npm run build` after updates.

