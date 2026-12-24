import w from '../cloudflare/chat/worker.mjs'; import assert from 'assert';
const kv=new Map(), O='https://rajubepari56.github.io'; let ai='Raju sends a clear quote. See https://rajubepari56.github.io/raju1/services/google-ads/ and https://evil.com/x now. It costs $500. You will double your sales. It is difficult to guarantee leads.\n\n[[CONTACT]]', seenMsgs;
const env={ALLOWED_ORIGINS:O+',https://rajubepari.netlify.app',LIMITS:{get:async k=>kv.get(k)??null,put:async(k,v)=>kv.set(k,v)},TURNSTILE_SECRET:'x',SESSION_SECRET:'s'.repeat(40),AI:{run:async(m,p)=>{seenMsgs=p.messages;return{choices:[{message:{content:ai}}]}}},MESSAGES_PER_SESSION:'2'};
globalThis.fetch=async()=>new Response(JSON.stringify({success:true,hostname:'rajubepari56.github.io',action:'raju_chat'}));
const call=(p,b,o=O)=>w.fetch(new Request('https://w.dev'+p,{method:'POST',headers:{Origin:o,'CF-Connecting-IP':'1.1.1.1'},body:JSON.stringify(b)}),env);
assert.equal((await call('/session',{turnstile:'t'},'https://evil.com')).status,403);
const s=await (await call('/session',{turnstile:'t'})).json(); assert(s.session);
assert.equal((await call('/chat',{session:'bad',message:'hello'})).status,401);
const r=await (await call('/chat',{session:s.session,message:'price?',history:[{role:'bot',text:'Hi'},{role:'user',text:'hello'},{role:'bot',text:'Hey'}]})).json(); 
assert(!/evil|500|double/.test(r.reply)&&/difficult/.test(r.reply)&&r.actions[0]==='contact'); assert.deepEqual(seenMsgs.map(m=>m.role),['system','user','assistant','user']);
assert.equal((await call('/chat',{session:s.session,message:'4111 1111 1111 1111'})).status,400);
await call('/chat',{session:s.session,message:'again'}); const l=await call('/chat',{session:s.session,message:'third'}); assert.equal(l.status,429); // report by email
const pdf='JVBERi0'+'A'.repeat(400), good={email:'Client@Example.com',site:'mysite.com',summary:'Score: 45',pdf}; let sent=null;
const s2=await (await call('/session',{turnstile:'t'})).json(); assert.equal((await call('/report',{...good,session:s2.session})).status,503);
env.MAIL_URL='https://script.google.com/x'; env.MAIL_KEY='k'.repeat(40); const real=globalThis.fetch;
globalThis.fetch=async(u,o)=>String(u).includes('script.google')?(sent=JSON.parse(o.body),new Response('{"ok":true}')):real(u,o);
assert.equal((await call('/report',{...good,session:'x'})).status,401);
for(const bad of [{email:'a@b'},{email:'a@b.com,c@d.com'},{site:'<b>'},{pdf:'hello'}]) assert.equal((await call('/report',{...good,...bad,session:s2.session})).status,400);
assert.equal((await call('/report',{...good,session:s2.session},'https://evil.com')).status,403);
assert.deepEqual(await (await call('/report',{...good,session:s2.session})).json(),{sent:true}); assert.equal(sent.email,'client@example.com'); assert.equal(sent.key,env.MAIL_KEY);
await call('/report',{...good,session:s2.session}); await call('/report',{...good,session:s2.session}); assert.equal((await call('/report',{...good,session:s2.session})).status,429); assert(![...kv.keys()].some(k=>k.includes('example.com')));
// the Gmail script
import {readFileSync} from 'node:fs'; const mails=[]; let fail=false;
const gs=new Function('MailApp','Utilities','ContentService',readFileSync(new URL('../mail-script/report-mail.gs',import.meta.url),'utf8').replace('PUT-THE-KEY-HERE','k'.repeat(40))+';return {doPost,doGet}')({sendEmail:m=>{if(fail&&m.to!=='rajubepari56@gmail.com')throw new Error('quota');mails.push(m)}},{base64Decode:x=>x,newBlob:(a,b,c)=>c},{createTextOutput:t=>({setMimeType:()=>JSON.parse(t)}),MimeType:{}});
const g=b=>gs.doPost({postData:{contents:JSON.stringify(b)}}); assert.equal(g({...sent,key:'no'}).ok,false); assert.equal(mails.length,0);
assert.equal(g(sent).ok,true); assert.equal(mails.length,2); assert.equal(mails[0].to,'client@example.com'); assert.equal(mails[1].replyTo,'client@example.com'); assert(mails[0].htmlBody.includes('<a href="https://calendly')); fail=true; assert.equal(g(sent).ok,false); assert(/could NOT/.test(mails[2].body));
console.log('chat server and report email: all tests passed');
