import { URL } from 'node:url';
export const QUERIES = Object.freeze({
  summary: `SELECT {[Measures].[Detail Count], [Measures].[Distinct Orders], [Measures].[Order Quantity], [Measures].[Sales Amount]} ON COLUMNS FROM [OnlineSalesCube]`,
  year: `SELECT {[Measures].[Sales Amount], [Measures].[Distinct Orders]} ON COLUMNS, NON EMPTY [Tanggal.Kalender].[Tahun].Members ON ROWS FROM [OnlineSalesCube]`,
  category: `SELECT {[Measures].[Sales Amount], [Measures].[Order Quantity]} ON COLUMNS, NON EMPTY [Produk.Katalog].[Kategori].Members ON ROWS FROM [OnlineSalesCube]`,
  top_products: `SELECT {[Measures].[Sales Amount], [Measures].[Order Quantity]} ON COLUMNS, NON EMPTY TopCount([Produk.Katalog].[Produk].Members, 10, [Measures].[Sales Amount]) ON ROWS FROM [OnlineSalesCube]`,
  customer_type: `SELECT {[Measures].[Sales Amount], [Measures].[Active Customers]} ON COLUMNS, NON EMPTY [Pelanggan.Profil].[Tipe Pelanggan].Members ON ROWS FROM [OnlineSalesCube]`,
  region: `SELECT {[Measures].[Sales Amount], [Measures].[Distinct Orders]} ON COLUMNS, NON EMPTY [Wilayah.Geografi].[Grup].Members ON ROWS FROM [OnlineSalesCube]`,
  promo: `SELECT {[Measures].[Sales Amount], [Measures].[Promo Discount Estimate Raw]} ON COLUMNS, NON EMPTY [Promosi.Penawaran].[Kategori Promosi].Members ON ROWS FROM [OnlineSalesCube]`,
  currency: `SELECT {[Measures].[Distinct Orders], [Measures].[Orders Without CurrencyRate]} ON COLUMNS, NON EMPTY [Kurs.Referensi].[Status Kurs].Members ON ROWS FROM [OnlineSalesCube]`,
  ship: `SELECT {[Measures].[Sales Amount], [Measures].[Distinct Orders]} ON COLUMNS, NON EMPTY [Pengiriman.Layanan].[Metode].Members ON ROWS FROM [OnlineSalesCube]`
});
export function config(){
  // Public MDX is disabled by default; enabling this is an explicit infrastructure-owner choice.
  if(process.env.OLAP_PUBLIC_READONLY_ENABLED!=='true') return null;
  const value=process.env.OLAP_XMLA_URL || '';
  const catalog=process.env.OLAP_XMLA_CATALOG || '';
  if(!value || !/^[A-Za-z0-9_.-]{1,100}$/.test(catalog)) return null;
  try {
    const url=new URL(value);
    const h=url.hostname.toLowerCase();
    if(url.protocol!=='https:' || !h || url.username || url.password || url.search || url.hash ||
      h==='localhost' || h.endsWith('.localhost') || h.endsWith('.local') || h.endsWith('.internal') ||
      h==='0.0.0.0' || h==='[::1]' || /^\d+\.\d+\.\d+\.\d+$/.test(h) || !h.includes('.'))return null;
    const allowed=(process.env.OLAP_XMLA_ALLOWED_HOST || '').trim().toLowerCase();
    if(!allowed || h!==allowed) return null; // explicit pin: no arbitrary externally selected hosts
    return {url:url.toString(),catalog,user:process.env.OLAP_XMLA_USER||'',password:process.env.OLAP_XMLA_PASSWORD||''};
  } catch {return null;}
}
const escapeXml=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
export function soap(query,catalog){return `<?xml version="1.0" encoding="UTF-8"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/" xmlns:xmla="urn:schemas-microsoft-com:xml-analysis"><soap:Body><xmla:Execute><xmla:Command><xmla:Statement>${escapeXml(query)}</xmla:Statement></xmla:Command><xmla:Properties><xmla:PropertyList><xmla:Catalog>${escapeXml(catalog)}</xmla:Catalog><xmla:Format>Multidimensional</xmla:Format><xmla:AxisFormat>TupleFormat</xmla:AxisFormat></xmla:PropertyList></xmla:Properties></xmla:Execute></soap:Body></soap:Envelope>`;}
