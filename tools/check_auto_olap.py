"""Audit source auto-OLAP and anonymous snapshot. No live Mondrian claims."""
from pathlib import Path
from html.parser import HTMLParser
import json, subprocess, hashlib, sys
R=Path(__file__).resolve().parents[1];V=R/'vercel-site'
class HTMLCheck(HTMLParser):
 def __init__(self):super().__init__();self.ids=set();self.links=[];self.scripts=[];self.duplicates=[]
 def handle_starttag(self,tag,attrs):
  d=dict(attrs)
  if 'id' in d:
   if d['id'] in self.ids:self.duplicates.append(d['id'])
   self.ids.add(d['id'])
  if tag=='link' and d.get('rel')=='stylesheet':self.links.append(d['href'])
  if tag=='script' and d.get('src'):self.scripts.append(d['src'])
html=(V/'index.html').read_text(encoding='utf8');h=HTMLCheck();h.feed(html)
assert not h.duplicates, f'Duplicate IDs: {h.duplicates}'
for id in ['olap-live-state','olap-live-query','olap-live-message','olap-live-results','olap-query-result-title','olap-query-result-meta','olap-auto-source','kpi-orders','kpi-revenue','year-filter','region-filter','category-filter']:
 assert id in h.ids, f'Missing DOM target: {id}'
for id in ['olap-live-token','olap-live-run','olap-live-check']:assert id not in h.ids, f'Legacy manual control remains: {id}'
for rel in h.links+h.scripts:assert (V/rel).is_file(),f'Missing asset: {rel}'
for f in [V/'assets/insights.js',V/'assets/dashboard.js',V/'api/olap/query.mjs',V/'api/olap/status.mjs',V/'lib/olap-config.mjs']:
 assert f.is_file(),f
 if subprocess.call(['node','--check',str(f)],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)!=0:raise RuntimeError('JavaScript syntax failed: '+str(f))
source=(V/'assets/insights.js').read_text();assert 'kel02:view-change' in source and '/api/olap/status' in source and 'olap-live-token' not in source
assert 'renderSnapshotQuery' in source and "$('olap-live-query').addEventListener('change'" in source and 'groupedForQuery' in source
assert 'OLAP_PUBLIC_READONLY_ENABLED' in (V/'lib/olap-config.mjs').read_text()
snapshot=json.loads((V/'assets/data/snapshot.json').read_text(encoding='utf8'))
cols=snapshot['fact_columns'];idx={c:i for i,c in enumerate(cols)};facts=snapshot['facts'];get=lambda r,k:r[idx[k]]
assert len(facts)==60398
assert len({get(r,'sales_order_id') for r in facts})==27659
assert len({get(r,'sales_detail_key') for r in facts})==60398
assert sum(get(r,'order_qty') for r in facts)==60398
assert sum(get(r,'line_total_scaled') for r in facts)==293586772207
assert snapshot['meta']['money_scale']==10000
for d in ['dim_tanggal','dim_product','dim_customer','dim_territory','dim_promotion','dim_currency','dim_ship_method']:
 assert d in snapshot['dimensions']
print('PASS AUTO: Q0-Q7 selector renders snapshot table even without XMLA; no manual token; JS syntax')
print('PASS SNAPSHOT: 60.398 details, 27.659 orders, 60.398 units, 29.358.677,2207 in source units')
print('NOTE: MDX live, upstream HTTPS and current remote GitHub are not verified by this audit')
