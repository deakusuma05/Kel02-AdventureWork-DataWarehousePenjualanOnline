import { config } from '../../lib/olap-config.mjs';
const send=(res,code,obj)=>{res.statusCode=code;res.setHeader('Content-Type','application/json; charset=utf-8');res.setHeader('Cache-Control','no-store');res.setHeader('X-Content-Type-Options','nosniff');res.end(JSON.stringify(obj));};
export default function handler(req,res){
  if(req.method!=='GET') {res.setHeader('Allow','GET');return send(res,405,{error:'Gunakan GET'});}
  const active=Boolean(config());
  return send(res,200,{configured:active,verified:false,mode:active?'pending-live-check':'snapshot',source:active?'Mondrian XMLA hanya jika uji query sukses':'Snapshot anonim AdventureWorks',notice:active?'Dashboard akan menguji kueri MDX otomatis saat halaman OLAP dibuka.':'Eksplorasi snapshot berfungsi tanpa server Mondrian.'});
}
