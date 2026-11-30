import { QUERIES, config, soap } from '../../lib/olap-config.mjs';
const send=(res,code,obj)=>{res.statusCode=code;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.end(JSON.stringify(obj));};
let summaryCache=null;
async function getBody(req){
  const size=Number(req.headers['content-length']||0);
  if(size>2048) throw Object.assign(new Error('Permintaan terlalu besar'),{code:413});
  if(req.body!==undefined){
    const body=(typeof req.body==='string')?req.body:JSON.stringify(req.body);
    if(Buffer.byteLength(body,'utf8')>2048)throw Object.assign(new Error('Permintaan terlalu besar'),{code:413});
    return JSON.parse(body);
  }
  let data='';for await(const part of req){data+=part.toString('utf8');if(Buffer.byteLength(data,'utf8')>2048)throw Object.assign(new Error('Permintaan terlalu besar'),{code:413});}
  return JSON.parse(data);
}
export default async function handler(req,res){
  if(req.method!=='POST'){res.setHeader('Allow','POST');return send(res,405,{error:'Gunakan POST'});}
  const cfg=config();
  if(!cfg)return send(res,503,{error:'Mode otomatis snapshot: koneksi Mondrian HTTPS belum diaktifkan pada server.'});
  // Cross-site browser submission blocked; never enable Access-Control-Allow-Origin here.
  const origin=req.headers.origin;
  if(origin){
    try {const host=new URL(origin).host.toLowerCase();if(host!==(req.headers.host||'').toLowerCase())return send(res,403,{error:'Asal permintaan tidak diizinkan'});}
    catch{return send(res,403,{error:'Asal permintaan tidak valid'});}
  }
  let body;
  try{body=await getBody(req);}catch(e){return send(res,e.code||400,{error:e.code?'Permintaan terlalu besar':'JSON permintaan tidak valid'});}
  if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).length!==1||
     typeof body.queryId!=='string'||!Object.hasOwn(QUERIES,body.queryId))return send(res,400,{error:'Hanya ID query MDX agregat yang telah diizinkan'});
  const queryId=body.queryId;
  if(queryId==='summary' && summaryCache && Date.now()-summaryCache.time<45000)return send(res,200,summaryCache.value);
  const controller=new AbortController();const timeout=setTimeout(()=>controller.abort(),12000);
  try{
    const headers={'Content-Type':'text/xml; charset=utf-8','SOAPAction':'"urn:schemas-microsoft-com:xml-analysis:Execute"','Accept':'text/xml'};
    if(cfg.user)headers.Authorization='Basic '+Buffer.from(`${cfg.user}:${cfg.password}`,'utf8').toString('base64');
    const response=await fetch(cfg.url,{method:'POST',headers,body:soap(QUERIES[queryId],cfg.catalog),redirect:'error',signal:controller.signal});
    if(!response.ok)return send(res,502,{error:`Server Mondrian belum berhasil (HTTP ${response.status})`});
    if(!/xml/i.test(response.headers.get('content-type')||''))return send(res,502,{error:'Respons server bukan XMLA'});
    const xml=await response.text();
    if(xml.length>450000||!/<(?:[A-Za-z0-9_-]+:)?Envelope[ >]/i.test(xml)||/<(?:[A-Za-z0-9_-]+:)?Fault(?:\s|>)/i.test(xml)|| !/CellData/i.test(xml))return send(res,502,{error:'Respons XMLA tidak sah, memiliki SOAP fault, atau terlalu besar'});
    const result={mode:'mondrian-xmla',queryId,xml,verified:true,scope:'cube-global-unfiltered'};
    if(queryId==='summary')summaryCache={time:Date.now(),value:result};
    return send(res,200,result);
  }catch(e){return send(res,502,{error:e?.name==='AbortError'?'Server Mondrian tidak merespons':'Koneksi Mondrian HTTPS tidak dapat dijangkau'});}
  finally{clearTimeout(timeout);}
}
