'use strict';
import crypto from 'node:crypto';
const QUERIES = Object.freeze({
  summary: `SELECT {[Measures].[Detail Count], [Measures].[Distinct Orders], [Measures].[Order Quantity], [Measures].[Sales Amount], [Measures].[Average Order Value], [Measures].[Unknown Currency Order %]} ON COLUMNS FROM [OnlineSalesCube]`,
  year: `SELECT {[Measures].[Sales Amount], [Measures].[Distinct Orders]} ON COLUMNS, NON EMPTY [Tanggal.Kalender].[Tahun].Members ON ROWS FROM [OnlineSalesCube]`,
  category: `SELECT {[Measures].[Sales Amount], [Measures].[Order Quantity]} ON COLUMNS, NON EMPTY [Produk.Katalog].[Kategori].Members ON ROWS FROM [OnlineSalesCube]`,
  top_products: `SELECT {[Measures].[Sales Amount], [Measures].[Order Quantity]} ON COLUMNS, NON EMPTY TopCount([Produk.Katalog].[Produk].Members, 10, [Measures].[Sales Amount]) ON ROWS FROM [OnlineSalesCube]`,
  customer_type: `SELECT {[Measures].[Sales Amount], [Measures].[Active Customers]} ON COLUMNS, NON EMPTY [Pelanggan.Profil].[Tipe Pelanggan].Members ON ROWS FROM [OnlineSalesCube]`,
  region: `SELECT {[Measures].[Sales Amount], [Measures].[Distinct Orders]} ON COLUMNS, NON EMPTY [Wilayah.Geografi].[Grup].Members ON ROWS FROM [OnlineSalesCube]`,
  promo: `SELECT {[Measures].[Sales Amount], [Measures].[Promo Discount Estimate Raw]} ON COLUMNS, NON EMPTY [Promosi.Penawaran].[Kategori Promosi].Members ON ROWS FROM [OnlineSalesCube]`,
  currency: `SELECT {[Measures].[Distinct Orders], [Measures].[Orders Without CurrencyRate]} ON COLUMNS, NON EMPTY [Kurs.Referensi].[Status Kurs].Members ON ROWS FROM [OnlineSalesCube]`,
  ship: `SELECT {[Measures].[Sales Amount], [Measures].[Distinct Orders]} ON COLUMNS, NON EMPTY [Pengiriman.Layanan].[Metode].Members ON ROWS FROM [OnlineSalesCube]`
});
function config() {
  const url = process.env.OLAP_XMLA_URL || '';
  const catalog = process.env.OLAP_XMLA_CATALOG || '';
  const viewer = process.env.OLAP_VIEWER_TOKEN || '';
  if(!url || !catalog || !viewer || viewer.length < 16) return null;
  try {
    const parsed = new URL(url);
    const host=parsed.hostname.toLowerCase();
    if(parsed.protocol!=='https:' || parsed.username || parsed.password || parsed.search || parsed.hash || !host ||
       host==='localhost' || host.endsWith('.local') || host.endsWith('.internal') ||
       /^127\./.test(host) || /^10\./.test(host) || /^192\.168\./.test(host) ||
       /^172\.(1[6-9]|2[0-9]|3[01])\./.test(host) || host==='0.0.0.0' || host==='[::1]' ||
       /^(169\.254|100\.64)\./.test(host) || /^\d+\.\d+\.\d+\.\d+$/.test(host))return null;
    if(!/^[a-zA-Z0-9_.-]{1,100}$/.test(catalog))return null;
    return {url:parsed.toString(),catalog,viewer,user:process.env.OLAP_XMLA_USER || '',password:process.env.OLAP_XMLA_PASSWORD || ''};
  } catch {return null;}
}
function equalToken(input,expected) {
  if(typeof input!=='string'||input.length>256)return false;
  const left=crypto.createHash('sha256').update(input).digest();
  const right=crypto.createHash('sha256').update(expected).digest();
  return crypto.timingSafeEqual(left,right);
}
const escapeXml = value => String(value).replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[char]));
function soap(query,catalog) {return `<?xml version="1.0" encoding="UTF-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:xmla="urn:schemas-microsoft-com:xml-analysis"><soap:Body><xmla:Execute><xmla:Command><xmla:Statement>${escapeXml(query)}</xmla:Statement></xmla:Command><xmla:Properties><xmla:PropertyList><xmla:Catalog>${escapeXml(catalog)}</xmla:Catalog><xmla:Format>Multidimensional</xmla:Format><xmla:AxisFormat>TupleFormat</xmla:AxisFormat></xmla:PropertyList></xmla:Properties></xmla:Execute></soap:Body></soap:Envelope>`;}
export {QUERIES,config,equalToken,soap};
