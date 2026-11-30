import { config } from '../../lib/olap-config.mjs';
export default async function handler(request){
  const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
  if(request.method!=='GET')return Response.json({error:'Gunakan GET'},{status:405,headers:{...headers,Allow:'GET'}});
  return Response.json({mode:'mondrian-xmla',configured:Boolean(config()),verified:false,notice:'Konfigurasi bukan bukti koneksi; jalankan query MDX untuk memverifikasi hasil live.'},{headers});
}
