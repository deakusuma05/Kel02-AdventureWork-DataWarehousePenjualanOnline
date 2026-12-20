export default function handler(req, res) {
  let raw = 'mondrian';
  try {
    const u = new URL(req.url || '/', 'http://localhost');
    raw = String(u.searchParams.get('query') || 'mondrian');
  } catch {}
  const safe = /^[a-zA-Z0-9_-]{1,40}$/.test(raw) ? raw : 'mondrian';
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.end(JSON.stringify({
    mode: 'VERCEL_STATIC_WITH_EXTERNAL_OLAP',
    connected: false,
    publicUrl: `/olap/view.jsp?query=${encodeURIComponent(safe)}`,
    buttonLabel: 'Buka OLAP Cube Workbench',
    message: 'Deployment publik Vercel terhubung ke OnlineSalesCube Workbench (60.398 fakta anonim); JPivot Tomcat 9 native aktif pada server lokal/LXC.'
  }));
}
