# SECURITY - Kelompok 02 Linux deployment

## Boundaries

- Only loopback origins: 127.0.0.1:8081 (Caddy web/API), 127.0.0.1:8080
  (Tomcat/JPivot), 127.0.0.1:3306 (dedicated MySQL). Nothing is bound publicly.
- Apache2:80, PostgreSQL:5432, system PHP 8.4.24 and cloudflared are never
  modified. No Docker inside the LXC.
- Non-root service accounts: kel02-web, kel02-olap, kel02-db. No `chmod 777`.
- Secrets live only in `/opt/kel02-dwo/private` (root-owned, 600/640) and are
  never printed, committed or sent through the network.

## Database

- Read-only account `kel02_local_olap_ro` gets exactly 15 objects (7 analytical
  views + 8 base tables behind INVOKER views), USAGE only otherwise. No schema
  wildcard, no write, no GRANT OPTION.
- Views are SQL SECURITY INVOKER - no DEFINER account is stored.
- `dim_customer` is pseudonymised in SQL (customer_id 700001+, "Pelanggan
  NNNNN", no account_number); PII stays in the base table.
- Both PHP APIs reject any grant outside the allowlist via `SHOW GRANTS`.

## Web

- Tomcat: FORM auth, role kel02-olap, SHA-256 salted digests in tomcat-users.xml.
  /mdxquery, /xmla, manager, host-manager, examples, docs and WEB-INF are not
  reachable (404). PrintServlet/FOP 0.94 (CVE-2017-5661) removed; XLS export is
  the allowlisted export.jsp.
- Kind-of jars audited with OSV; vulnerable ones removed/upgraded.
- Caddy sets CSP, nosniff, frame-options, referrer-policy; Host allowlist.
- Cloudflare Access must protect the public hostname before publication.

## Reporting

Run `scripts/security-gate.sh`; it must PASS on the LXC before any public
exposure. Report issues to the Kelompok 02 owner.
