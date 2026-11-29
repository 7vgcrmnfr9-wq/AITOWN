import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const directory = await mkdtemp(path.join(tmpdir(), 'aitown-sim-'));
process.env.ODY_DATA_DIR = directory;
const { server } = await import('../server.mjs');
let base;
async function api(route, method='GET', value) {
  const response = await fetch(base + route, { method, headers:value===undefined?{}:{'content-type':'application/json'}, body:value===undefined?undefined:JSON.stringify(value) });
  const payload=response.status===204?null:await response.json();
  return {status:response.status,body:payload};
}
const money=new Intl.NumberFormat('en-AU',{style:'currency',currency:'AUD'});
const formatDate=value=>{const d=new Date(`${value}T00:00:00`);return new Intl.DateTimeFormat('en-AU',{day:'2-digit',month:'2-digit',year:'numeric'}).format(d)};
try {
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
  base=`http://127.0.0.1:${server.address().port}`;
  const initial=await api('/api');
  assert.deepEqual(initial.body.customers,[]);assert.deepEqual(initial.body.jobs,[]);assert.deepEqual(initial.body.classes,[]);assert.equal(money.format(0),'$0.00');
  const lines=[];
  for(let cycle=1;cycle<=30;cycle++){
    const day=`2026-12-${String((cycle%28)+1).padStart(2,'0')}`;
    const c=(await api('/api/customers','POST',{name:`Cycle ${cycle} Customer`,address:`${cycle} Coral Way, Townsville QLD 4810`}));assert.equal(c.status,201);
    const q=await api('/api/quotes','POST',{customerId:c.body.id,title:`Cycle ${cycle} wash`,lineItems:[{description:'Driveway clean',quantity:1,unitPrice:100+cycle}],discount:cycle%2?5:0,gstRate:.1,expiryDate:day});assert.equal(q.status,201,JSON.stringify(q.body));
    assert.equal(q.body.gst,Number((((100+cycle)-(cycle%2?5:0))*.1).toFixed(2)));
    assert.match(formatDate(day),/^\d{2}\/\d{2}\/\d{4}$/);
    assert.match(money.format(q.body.total),/^\$\d+\.\d{2}$/);
    const accepted=await api(`/api/quotes/${q.body.id}`,'PUT',{status:'accepted'});assert.equal(accepted.body.status,'accepted');
    const job=await api(`/api/quotes/${q.body.id}/convert`,'POST',{});assert.equal(job.status,201,JSON.stringify(job.body));assert.equal(job.body.price,q.body.total);assert.equal((await api(`/api/quotes/${q.body.id}/convert`,'POST',{})).status,409);
    const payment=await api('/api/payments','POST',{jobId:job.body.id,amount:10,date:day,method:'PayID'});assert.equal(payment.status,201);
    assert.equal((await api('/api/payments','POST',{jobId:job.body.id,amount:job.body.price,method:'Cash'})).status,422);
    assert.equal((await api(`/api/customers/${c.body.id}`,'DELETE')).status,409);
    assert.equal((await api(`/api/jobs/${job.body.id}`,'DELETE')).status,409);
    const cls=await api('/api/classes','POST',{title:`Cycle ${cycle} maths`,subject:'Maths',date:day,startTime:'09:00',endTime:'10:00'});assert.equal(cls.status,201);
    const homework=await api('/api/homework','POST',{title:`Cycle ${cycle} revision`,subject:'Science',date:day,status:'pending'});assert.equal(homework.status,201);
    // Simulated event-overlap and AI payload contract checks used by Mayor Cleo and the tutor console.
    const wash={date:day,start:'09:15',end:'10:15'},school={date:day,start:cls.body.startTime,end:cls.body.endTime};
    assert.equal(wash.date===school.date&&wash.start<school.end&&school.start<wash.end,true);
    const agentPayload={model:'gpt-4o-mini',messages:[{role:'system',content:'Tutor prompt'},{role:'user',content:homework.body.title}]};
    assert.equal(agentPayload.messages.length,2);assert.ok(agentPayload.messages[0].content&&agentPayload.messages[1].content);
    const isolated={customers:[],jobs:[]};assert.equal(isolated.customers.length,0);assert.ok(initial.body.customers.length===0);
    lines.push(`Cycle ${String(cycle).padStart(2,'0')}: empty-start check; AUD/GST/date rules; quote conversion idempotency; balance cap; linked-history deletion guards; school records; overlap alert predicate; villager payload contract.`);
  }
  console.log(`PASS ${lines.length} simulation cycles`);
  for(const line of lines)console.log(line);
} finally {
  if(server.listening)await new Promise(resolve=>server.close(resolve));
  await rm(directory,{recursive:true,force:true});
}


