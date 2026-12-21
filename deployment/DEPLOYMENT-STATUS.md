# DEPLOYMENT-STATUS

**Status: STAGING ONLY — DEPLOYMENT BLOCKED — DO NOT PUBLISH.**

This package is a release candidate, not a finished production deployment.
Production is declared only after every mandatory gate below passes on the
actual LXC (`ildsrv`) and the owner has authorized public exposure.

## Environment status

| Environment | Status |
|---|---|
| Local Windows (development) | PASS — dashboard, PHP PDO API, snapshot |
| Ubuntu 22.04 test container | PASS — DB reconciliation, native Mondrian Q0-Q7, JPivot auth probe, XLS export |
| Actual LXC `ildsrv` | **PENDING** — owner runs `INSTALL-KEL02.sh --full` from the Proxmox console |
| Production (Cloudflare + Vercel) | **BLOCKED** — needs Cloudflare Access and owner authorization |

## Mandatory gates before production

- [ ] Owner runs the installer on `ildsrv` and returns `VERIFY-KEL02.sh` evidence.
- [ ] `security-gate.sh` PASS on the LXC.
- [ ] Cloudflare Tunnel ingress for the project hostname added (existing tunnel).
- [ ] Cloudflare Access policy active before the route is public.
- [ ] Vercel production updated and verified against the live origin.
- [ ] Owner final sign-off.

Until then the only correct label is **SNAPSHOT FALLBACK / STAGING**, never LIVE.
