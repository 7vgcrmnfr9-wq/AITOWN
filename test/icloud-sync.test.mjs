import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

const directory=await mkdtemp(path.join(tmpdir(),'aitown-icloud-'));
process.env.ODY_DATA_DIR=directory;
process.env.ICLOUD_CALENDAR_URL='https://p191-caldav.icloud.com/123/calendars/test/';
process.env.ICLOUD_USERNAME='calendar@example.test';
process.env.ICLOUD_APP_PASSWORD='test-app-password';
const nativeFetch=globalThis.fetch;
const requests=[];
globalThis.fetch=async(input,options={})=>{
  const url=String(input);
  if(url.startsWith('https://p191-caldav.icloud.com/')){
    requests.push({url,options});
    return new Response(null,{status:201});
  }
  return nativeFetch(input,options);
};
const {server}=await import('../server.mjs');
let base;
try{
  await new Promise((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve)});
  base=`http://127.0.0.1:${server.address().port}`;
  const status=await nativeFetch(`${base}/api`).then(r=>r.json());
  assert.equal(status.integrations.icloud,true);
  const response=await nativeFetch(`${base}/api/classes`,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({title:'Maths class',date:'2026-12-01',startTime:'09:00',endTime:'10:00',notes:'Algebra'})});
  const created=await response.json();
  assert.equal(response.status,201);assert.equal(created.calendarSync.status,'synced');assert.equal(requests.length,1);
  assert.ok(requests[0].url.endsWith(encodeURIComponent(`${created.id}@aitown.local`)+'.ics'));
  assert.equal(requests[0].options.headers.authorization,`Basic ${Buffer.from('calendar@example.test:test-app-password').toString('base64')}`);
  assert.match(requests[0].options.body,/SUMMARY:Class: Maths class/);
  assert.match(requests[0].options.body,/DTSTART;TZID=Australia\/Brisbane:20261201T090000/);
  const updated=await nativeFetch(`${base}/api/classes/${created.id}`,{method:'PUT',headers:{'content-type':'application/json'},body:JSON.stringify({startTime:'10:00'})}).then(r=>r.json());
  assert.equal(updated.calendarSync.status,'synced');assert.equal(requests.length,2);assert.equal(requests[0].url,requests[1].url);
  console.log('Passed: iCloud CalDAV event create/update, stable UID, Brisbane time zone, and server-only credentials.');
}finally{
  globalThis.fetch=nativeFetch;
  if(server.listening)await new Promise(resolve=>server.close(resolve));
  await rm(directory,{recursive:true,force:true});
}
