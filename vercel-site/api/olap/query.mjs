import { QUERIES,config,equalToken,soap } from '../../lib/olap-config.mjs';
const HEADERS={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const json=(body,status=200)=>Response.json(body,{status,headers:HEADERS});
export default async function handler(request){
  if(request.method!=='POST')return Response.json({error:'Gunakan POST'},{status:405,headers:{...HEADERS,Allow:'POST'}});
  const cfg=config();
  if(!cfg)return json({error:'Konektor Mondrian XMLA belum dikonfigurasi pada server Vercel'},503);
  const token=request.headers.get('x-olap-viewer-token');
  if(!equalToken(token,cfg.viewer))return json({error:'Kunci akses OLAP tidak sesuai'},401);
  if(Number(request.headers.get('content-length')||0)>2048)return json({error:'Permintaan terlalu besar'},413);
  let body;
  try{body=await request.json();}catch{return json({error:'JSON permintaan tidak valid'},400);}
  if(!body || typeof body!=='object' || Array.isArray(body) || Object.keys(body).length!==1 ||
     typeof body.queryId!=='string' || !Object.hasOwn(QUERIES,body.queryId))
    return json({error:'Hanya ID query yang telah diaudit yang diizinkan'},400);
  const controller=new AbortController();
  const timeout=setTimeout(()=>controller.abort(),14000);
  try{
    const headers={'Content-Type':'text/xml; charset=utf-8','SOAPAction':'"urn:schemas-microsoft-com:xml-analysis:Execute"','Accept':'text/xml'};
    if(cfg.user)headers.Authorization='Basic '+Buffer.from(`${cfg.user}:${cfg.password}`,'utf8').toString('base64');
    const response=await fetch(cfg.url,{method:'POST',headers,body:soap(QUERIES[body.queryId],cfg.catalog),redirect:'error',signal:controller.signal});
    if(!response.ok)return json({error:`Server XMLA tidak berhasil memproses permintaan (HTTP ${response.status})`},502);
    if(!/xml/i.test(response.headers.get('content-type')||''))return json({error:'Server XMLA tidak mengembalikan XML'},502);
    const xml=await response.text();
    if(xml.length>900000)return json({error:'Hasil MDX terlalu besar untuk tampilan dashboard'},502);
    if(!xml.includes('<')||!/Envelope|root|ExecuteResponse/i.test(xml))return json({error:'Hasil server XMLA tidak valid'},502);
    return json({mode:'mondrian-xmla',queryId:body.queryId,xml});
  }catch(error){
    return json({error:error?.name==='AbortError'?'Server Mondrian tidak merespons sebelum batas waktu':'Gateway tidak dapat menghubungi endpoint XMLA yang dikonfigurasi'},502);
  }finally{clearTimeout(timeout);}
}
