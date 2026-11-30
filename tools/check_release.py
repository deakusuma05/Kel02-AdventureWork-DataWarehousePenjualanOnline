"""Kelompok 02. Release guard: source checks, no live database/network claim.
Run from root: python tools/check_release.py
"""
from pathlib import Path
import json,collections,sys,subprocess,re
from xml.etree import ElementTree as ET
ROOT=Path(__file__).resolve().parents[1]
site=ROOT/'vercel-site'
def need(ok,msg):
    if not ok:raise AssertionError(msg)
data=json.loads((site/'assets/data/snapshot.json').read_text(encoding='utf-8'))
cols={v:i for i,v in enumerate(data['fact_columns'])}
need(len(cols)==len(data['fact_columns']),'Duplicate fact columns')
facts=data['facts'];dims=data['dimensions']
need(len(facts)==60398,'Detail count baseline')
need(data['meta']['money_scale']==10000,'Money scale')
get=lambda r,k:r[cols[k]]
orders={get(r,'sales_order_id') for r in facts}
need(len(orders)==27659,'Order count baseline')
need(len({get(r,'sales_detail_key') for r in facts})==60398,'Duplicate detail keys')
need(sum(get(r,'order_qty') for r in facts)==60398,'Quantity baseline')
need(sum(get(r,'line_total_scaled') for r in facts)==293586772207,'Revenue baseline')
customer=set();nocr=set();yescr=set();ships=collections.defaultdict(set);byyear=set();byregion=collections.Counter();bycat=collections.Counter();months=set()
for r in facts:
    order=get(r,'sales_order_id');v=get(r,'line_total_scaled')
    for dim,key in [('dim_tanggal','tanggal_key'),('dim_product','product_key'),('dim_customer','customer_key'),('dim_territory','territory_key'),('dim_promotion','promotion_key'),('dim_currency','currency_key'),('dim_ship_method','ship_method_key')]:
        need(str(get(r,key)) in dims[dim],'Unknown dimension ref: '+dim)
    time=dims['dim_tanggal'][str(get(r,'tanggal_key'))]; byyear.add(time['tahun']);months.add(str(time['tanggal'])[:7])
    prod=dims['dim_product'][str(get(r,'product_key'))];bycat[prod['category_name']]+=v
    region=dims['dim_territory'][str(get(r,'territory_key'))];byregion[region['territory_name']]+=v
    c=dims['dim_customer'][str(get(r,'customer_key'))].get('customer_id')
    if isinstance(c,int) and c>0:customer.add(c)
    curr=dims['dim_currency'][str(get(r,'currency_key'))]
    if int(curr['currency_rate_id'])>0: yescr.add(order)
    else:nocr.add(order)
    ship=dims['dim_ship_method'][str(get(r,'ship_method_key'))]['ship_method_name']
    ships[ship].add(order)
need(len(customer)==18484,'Active customers')
need(len(nocr)==14860 and len(yescr)==12799,'Currency-rate classification')
need(len(months)==38 and len(byyear)==4,'Time periods')
need(bycat.most_common(1)[0][0]=='Bikes','Top category')
need(byregion.most_common(1)[0][0]=='Australia','Top territory')
need(len(ships)==1 and len(next(iter(ships.values())))==27659,'Shipping baseline')
xml=ET.parse(ROOT/'olap/schema.xml').getroot()
cube=xml.find('./Cube')
need(cube is not None and cube.get('name')=='OnlineSalesCube','Cube')
need(cube.find('./Table').get('name')=='olap_fact_online_sales_p13','OLAP table')
need(xml.find("./Dimension[@name='Tanggal']").get('type')=='TimeDimension','Shared time')
need(cube.find("./DimensionUsage[@name='Tanggal']") is not None,'Date DimensionUsage')
need(xml.find(".//Level[@name='Bulan']").get('ordinalColumn')=='bulan','Month order')
need(len(cube.findall('./Measure'))==7 and len(cube.findall('./CalculatedMember'))==4,'Measure count')
for q in ['Q0','Q1','Q2','Q3','Q4','Q5','Q6','Q7','Q7b']:
    mdx=(ROOT/f'olap/mdx/{q}.mdx');sql=(ROOT/f'olap/sql/pembanding/{q}.sql')
    need(mdx.exists() and sql.exists(),'Missing paired query '+q)
    need('FROM [OnlineSalesCube]' in mdx.read_text(encoding='utf-8'),'Wrong cube '+q)
html=(site/'index.html').read_text(encoding='utf-8')
need('Kelompok 02' in html and not re.search(r'\bATLAS\b',html,re.I),'Old branding on live dashboard')
for v in ['overview','product','market','operations','olap','audit']:
    need(f'id="view-{v}"' in html,'View '+v)
for m in re.findall(r'(?:src|href)="(assets/[^"?]+)',html):
    need((site/m).exists(),'Missing frontend asset '+m)
need('assets/data/snapshot.json' in (site/'assets/dashboard.js').read_text(encoding='utf-8'),'Data reference')
for p in [site/'assets/dashboard.js',site/'assets/insights.js',site/'assets/jawaban-bisnis.js',site/'assets/visual-details.js',site/'assets/kelompok02-ui.js',site/'assets/kelompok02-year-chips.js',site/'api/olap/query.mjs',site/'api/olap/status.mjs',site/'lib/olap-config.mjs']:
    need(p.exists(),'JS file missing '+str(p))
    import shutil
    if shutil.which('node'):
        ret=subprocess.run(['node','--check',str(p)],capture_output=True,text=True)
        need(ret.returncode==0, 'Invalid JS '+str(p)+': '+ret.stderr[:500])
print('PASS SNAPSHOT: 60.398 detail, 27.659 order, 18.484 customers, 60.398 unit, 29.358.677,2207 value')
print('PASS DIMENSIONS: 7 dimension relationships; 14.860 orders without CurrencyRateID')
print('PASS STATIC OLAP: shared date, OnlineSalesCube, Q0-Q7b paired MDX/SQL (not runtime execution)')
print('PASS SITE: Kelompok 02, six views, all referenced files present, JS syntax if node available')
print('NOT VERIFIED: remote main state, MDX Q1-Q7 vs SQL runtime, Mondrian XMLA and GitHub push')
