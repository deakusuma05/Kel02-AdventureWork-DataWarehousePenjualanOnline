import assert from 'node:assert/strict';
import status from '../vercel-site/api/olap/status.mjs';
import query from '../vercel-site/api/olap/query.mjs';
function call(fn,{method='GET',headers={},body=undefined}={}){const res={statusCode:200,headers:{},setHeader(k,v){this.headers[k]=v},end(s){this.data=JSON.parse(s)}};return Promise.resolve(fn({method,headers,body},res)).then(()=>res);}
delete process.env.OLAP_PUBLIC_READONLY_ENABLED;
let res=await call(status);assert.equal(res.statusCode,200);assert.equal(res.data.configured,false);
res=await call(query,{method:'POST',headers:{host:'example.com'},body:{queryId:'summary'}});assert.equal(res.statusCode,503);
process.env.OLAP_PUBLIC_READONLY_ENABLED='true';process.env.OLAP_XMLA_URL='https://example.com/mondrian/xmla';process.env.OLAP_XMLA_ALLOWED_HOST='example.com';process.env.OLAP_XMLA_CATALOG='AdventureWorksOnlineSales';
res=await call(status);assert.equal(res.data.configured,true);assert.equal(res.data.verified,false);
res=await call(query,{method:'POST',headers:{host:'example.com',origin:'https://attacker.com'},body:{queryId:'summary'}});assert.equal(res.statusCode,403);
res=await call(query,{method:'POST',headers:{host:'example.com'},body:{queryId:'DELETE FROM DATABASE'}});assert.equal(res.statusCode,400);
const oldFetch=globalThis.fetch;
globalThis.fetch=async(url,params)=>{assert.equal(url,'https://example.com/mondrian/xmla');assert.equal(params.method,'POST');assert.ok(params.body.includes('Detail Count'));return new Response('<soap:Envelope><soap:Body><ExecuteResponse><root><CellData><Cell CellOrdinal="0"><Value>60398</Value></Cell></CellData></root></ExecuteResponse></soap:Body></soap:Envelope>',{status:200,headers:{'Content-Type':'text/xml'}})};
res=await call(query,{method:'POST',headers:{host:'example.com',origin:'https://example.com'},body:{queryId:'summary'}});assert.equal(res.statusCode,200);assert.equal(res.data.verified,true);assert.equal(res.data.mode,'mondrian-xmla');
console.log('PASS API: public mode off by default, configured detection, origin protection, strict MDX allowlist, mock XMLA success');
globalThis.fetch=oldFetch;
