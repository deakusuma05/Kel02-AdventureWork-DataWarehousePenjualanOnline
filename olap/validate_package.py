from pathlib import Path
import xml.etree.ElementTree as ET
import re, sqlite3, math

p = Path(__file__).resolve().parent
cube = ET.parse(p / 'adventureworks_online_sales.xml').getroot().find('Cube')
assert cube.get('name') == 'OnlineSalesCube'
assert len(cube.findall('Dimension')) == 7
measures = {e.get('name') for tag in ['Measure', 'CalculatedMember'] for e in cube.findall(tag)}
assert len(measures) == 11

for f in (p / 'mdx').rglob('*.mdx'):
    text = '\n'.join(l for l in f.read_text(encoding='utf-8').splitlines() if not l.strip().startswith('--'))
    assert set(re.findall(r'\[Measures\]\.\[([^]]+)\]', text)) <= measures, f
    assert '[OnlineSalesCube]' in text
    for d in cube.findall('Dimension'):
        h = d.find('Hierarchy')
        prefix = f"[{d.get('name')}].[{h.get('name')}]" if f.parent.name == 'ssas' else f"[{d.get('name')}.{h.get('name')}]"
        for level in re.findall(re.escape(prefix) + r'\.\[([^]]+)\]\.Members', text):
            assert level in {l.get('name') for l in h.findall('Level')}, (f, level)

# Also verify local XAMPP olap/schema.xml is well-formed XML with DimensionUsage & ordinalColumn
local_root = ET.parse(p / 'schema.xml').getroot()
local_cube = local_root.find('Cube')
assert local_cube is not None and local_cube.get('name') == 'OnlineSalesCube'
assert local_cube.find('DimensionUsage') is not None
assert any(lvl.get('ordinalColumn') == 'bulan' for lvl in local_root.iter('Level'))

# Exercise the delivered projection SELECT logic with a small synthetic SQLite fixture.
db = sqlite3.connect(':memory:')
db.execute("ATTACH DATABASE ':memory:' AS adventureworks_dw")
db.executescript('''
CREATE TABLE adventureworks_dw.fact_online_sales(sales_detail_key INTEGER,sales_order_id INTEGER,tanggal_key INTEGER,product_key INTEGER,customer_key INTEGER,territory_key INTEGER,promotion_key INTEGER,currency_key INTEGER,ship_method_key INTEGER,order_qty INTEGER,unit_price NUMERIC,unit_price_discount NUMERIC,line_total NUMERIC);
CREATE TABLE adventureworks_dw.dim_customer(customer_key INTEGER PRIMARY KEY,customer_id INTEGER);
CREATE TABLE adventureworks_dw.dim_promotion(promotion_key INTEGER PRIMARY KEY,discount_pct NUMERIC);
CREATE TABLE adventureworks_dw.dim_currency(currency_key INTEGER PRIMARY KEY,currency_rate_id INTEGER,from_currency_code TEXT,to_currency_code TEXT,average_rate NUMERIC,end_of_day_rate NUMERIC);
INSERT INTO adventureworks_dw.dim_customer VALUES(1,42),(2,42),(3,-1);
INSERT INTO adventureworks_dw.dim_promotion VALUES(1,0),(2,0.1);
INSERT INTO adventureworks_dw.dim_currency VALUES(1,-1,'USD','USD',1,1),(2,10,'USD','EUR',0.9,0.9);
INSERT INTO adventureworks_dw.fact_online_sales VALUES(1,100,1,1,1,1,2,1,1,1,100,0,100),(2,100,1,1,2,1,1,1,1,1,50,0,50),(3,101,1,1,2,1,2,2,1,1,80,0,80),(4,102,1,1,3,1,1,2,1,1,20,0,20);
''')

sql_file = p / 'sql/01_create_projection.sql'
raw_sql = '\n'.join(
    ln for ln in sql_file.read_text(encoding='utf-8').splitlines() if not ln.strip().startswith('--')
)
sql = raw_sql.replace('kel02_dw_uji_20261124.', 'adventureworks_dw.')
sql = re.sub(r'CAST\((.+?)\s+AS\s+DECIMAL\(\d+,\d+\)\)', r'(\1)', sql)
for stmt in sql.split(';'):
    body = stmt.strip()
    if body.upper().startswith('CREATE TABLE'):
        db.execute(body)

row = db.execute(
    'SELECT COUNT(*),COUNT(DISTINCT sales_order_id),COUNT(DISTINCT customer_business_id),'
    'SUM(line_total),SUM(estimated_promo_discount_value),COUNT(DISTINCT orders_without_currencyrate_key) '
    'FROM adventureworks_dw.olap_fact_online_sales_p13'
).fetchone()
assert row[:3] == (4, 3, 1), row
assert math.isclose(row[3], 250) and math.isclose(row[4], 18) and row[5] == 1, row
assert db.execute("SELECT rate_status FROM adventureworks_dw.olap_dim_currency_p13 WHERE currency_key=1").fetchone()[0] == 'Tanpa referensi kurs'

print('PASS: XML well-formed; 7 dimensions, DimensionUsage, ordinalColumn="bulan", base & calculated measures verified.')
print('PASS: referenced MDX measures/levels checked against XML.')
print('PASS: synthetic projection fixture preserves 4 details, deduplicates customer versions, excludes unknown customer, computes discount and distinct unknown orders.')
