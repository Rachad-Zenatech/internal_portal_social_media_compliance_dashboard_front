import assert from "node:assert/strict";
import test from "node:test";
import { existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { build } from "vite";
import react from "@vitejs/plugin-react";
const root = fileURLToPath(new URL("../", import.meta.url));
const browser = ["C:/Program Files/Google/Chrome/Application/chrome.exe", "/usr/bin/chromium"].find(existsSync);

test("resolved and deleted comments move to Closed, persist on reload and keep correct actions", { skip: !browser, timeout: 60000 }, async () => {
  const fixture = mkdtempSync(join(root, "tests", ".closed-comments-ui-"));
  const output = mkdtempSync(join(tmpdir(), "closed-comments-ui-"));
  try {
    writeFileSync(join(fixture, "auth.ts"), "export const useAuth=()=>({user:{id:'reviewer'},hasPermission:()=>true});");
    writeFileSync(join(fixture, "main.tsx"), String.raw`
import React from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ReviewCommentsPanel from '../../src/components/submissions/ReviewCommentsPanel';
const client=new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});
const check=(ok,message)=>{if(!ok)throw Error(message)};
const until=async(fn)=>{for(let i=0;i<300;i++){if(fn())return;await new Promise(r=>setTimeout(r,20))}throw Error('Timed out: '+fn)};
const button=(label,within=document)=>[...within.querySelectorAll('button')].find(el=>el.textContent.trim()===label||el.getAttribute('aria-label')===label);
const base={submission_id:'post',version_number:1,category:'NOTE',from_reviewer:true,created_at:'2026-12-01T14:00:00Z',author_id:'reviewer',author_name:'Reviewer',can_delete:true};
let comments=[{...base,id:'a',body:'Resolve this feedback'},{...base,id:'b',body:'Delete this feedback'},{...base,id:'c',body:'Previously deleted',deleted_at:'2026-12-01T14:01:00Z',can_delete:false}];
let historyReads=0;
window.fetch=async(input,init={})=>{
 const url=String(input); let body;
 if(url.includes('/text-suggestions'))body={suggestions:[],pending_count:0,can_suggest:false,can_resolve:false,can_reply:false,editing:null};
 else if(url.includes('/comments')){
  const id=url.split('/comments/')[1]?.split('?')[0];
  if(init.method==='PATCH') {const changes=JSON.parse(init.body);comments=comments.map(c=>c.id===id?{...c,resolved_at:changes.resolved?'2026-12-01T14:02:00Z':null}:c);body=comments.find(c=>c.id===id);}
  else if(init.method==='DELETE'){comments=comments.map(c=>c.id===id?{...c,deleted_at:'2026-12-01T14:03:00Z',can_delete:false}:c);return new Response(null,{status:204});}
  else {check(url.includes('include_deleted=true'),'History was not requested');historyReads++;body=comments;}
 }else body={timezone:'America/Toronto'};
 return new Response(JSON.stringify(body),{status:200,headers:{'content-type':'application/json'}});
};
let mount=0;const reactRoot=createRoot(document.getElementById('root'));
const render=()=>reactRoot.render(<QueryClientProvider client={client}><ReviewCommentsPanel key={mount} submissionId="post" canComment={true} creator={false} showComposer={false}/></QueryClientProvider>);
render();
(async()=>{try{
 await until(()=>document.getElementById('comment-a'));
 check(button('Open suggestions (2)')&&button('Closed suggestions (1)'),'Initial counts incorrect');
 check(!document.getElementById('comment-c'),'Deleted comment appeared in Open');
 button('Mark resolved',document.getElementById('comment-a')).click();
 await until(()=>button('Closed suggestions (2)'));
 check(!document.getElementById('comment-a'),'Resolved comment stayed in Open');
 button('Closed suggestions (2)').dispatchEvent(new MouseEvent('mousedown',{bubbles:true,button:0}));
 await until(()=>document.getElementById('comment-c'));
 check(document.getElementById('comment-a').textContent.includes('Resolved'),'Missing resolved label');
 check(document.getElementById('comment-c').textContent.includes('Deleted'),'Missing deleted label');
 check(!button('Reply',document.getElementById('comment-c'))&&!button('Reopen',document.getElementById('comment-c')),'Deleted comment has write actions');
 button('Open suggestions (1)').dispatchEvent(new MouseEvent('mousedown',{bubbles:true,button:0}));
 await until(()=>document.getElementById('comment-b'));
 button('Delete comment',document.getElementById('comment-b')).click();
 await until(()=>button('Closed suggestions (3)'));
 check(!document.getElementById('comment-b'),'Deleted comment stayed in Open');
 const before=historyReads;client.clear();mount++;render();
 await until(()=>historyReads>before&&button('Closed suggestions (3)'));
 button('Closed suggestions (3)').dispatchEvent(new MouseEvent('mousedown',{bubbles:true,button:0}));
 await until(()=>document.getElementById('comment-b'));
 check(document.getElementById('comment-b').textContent.includes('Deleted'),'Deleted status did not persist');
 button('Reopen',document.getElementById('comment-a')).click();
 await until(()=>button('Open suggestions (1)'));
 document.body.innerHTML='<pre>CLOSED_COMMENTS_PASS</pre>';
}catch(error){document.body.innerHTML='';const pre=document.createElement('pre');pre.textContent='CLOSED_COMMENTS_FAIL:'+error.stack;document.body.append(pre)}})();
`);
    await build({ configFile: false, root, logLevel: "silent", plugins: [react()], define: { "process.env.NODE_ENV": JSON.stringify("production") },
      resolve: { alias: [{ find: "@/lib/AuthContext", replacement: join(fixture, "auth.ts") }, { find: "@", replacement: join(root, "src") }] },
      build: { outDir: join(output, "bundle"), emptyOutDir: true, minify: false, lib: { entry: join(fixture, "main.tsx"), name: "ClosedCommentsTest", formats: ["iife"], fileName: () => "fixture.js" } } });
    writeFileSync(join(output, "index.html"), '<!doctype html><meta charset="utf-8"><div id="root"></div><script src="bundle/fixture.js"></script>');
    mkdirSync(join(output, "profile"));
    const result=spawnSync(browser,["--headless=new","--disable-gpu","--no-first-run","--disable-extensions","--disable-background-networking","--virtual-time-budget=10000",`--user-data-dir=${join(output,"profile")}`,"--dump-dom",pathToFileURL(join(output,"index.html")).href],{encoding:"utf8",windowsHide:true,timeout:30000,maxBuffer:2_000_000});
    assert.equal(result.status,0,result.error?.message||result.stderr);
    assert.match(result.stdout,/CLOSED_COMMENTS_PASS/,result.stdout.match(/CLOSED_COMMENTS_FAIL:[\s\S]*?<\/pre>/)?.[0]||result.stdout.slice(-2500));
  } finally {
    assert.equal(resolve(dirname(fixture)),resolve(root,"tests"));assert.ok(basename(fixture).startsWith('.closed-comments-ui-'));
    assert.equal(resolve(dirname(output)),resolve(tmpdir()));assert.ok(basename(output).startsWith('closed-comments-ui-'));
    rmSync(fixture,{recursive:true,force:true});try{rmSync(output,{recursive:true,force:true,maxRetries:3});}catch{}
  }
});
