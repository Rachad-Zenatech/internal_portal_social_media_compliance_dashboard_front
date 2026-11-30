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
const browser = [process.env.CAPTION_TEST_BROWSER, "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/usr/bin/chromium"].find(path => path && existsSync(path));

test("selected replacements stay together; reviewers see named locks and can reply concurrently", { skip: !browser, timeout: 60000 }, async () => {
  const fixture = mkdtempSync(join(root, "tests", ".suggestions-ui-"));
  const output = mkdtempSync(join(tmpdir(), "suggestions-ui-test-"));
  try {
    writeFileSync(join(fixture, "main.tsx"), String.raw`
import React from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import TextSuggestions from '../../src/components/submissions/TextSuggestions';
const a=new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});
const b=new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});
const original='<p>First paragraph.</p><p>Canada launched the program in July 2026 for new projects.</p>';
const first={id:'first',start:3,end:8,before_html:'First',after_html:'Initial',before_text:'First',after_text:'Initial',formatting:false,applicable:true,author_id:'alice',author_name:'Alice Reviewer',created_at:'2026-11-30T16:00:00Z',status:'PENDING',version:1,platform:null,replies:[]};
let data={text:'First paragraph.\n\nCanada launched the program in July 2026 for new projects.',html:original,revision:'original',platform:null,platforms:['FACEBOOK'],can_suggest:true,can_resolve:false,can_reply:true,editing:null,pending_count:1,suggestions:[first]};
let token=null,saves=0,replies=0,lastPayload=null;
const check=(condition,message)=>{if(!condition)throw Error(message)};
const until=async(fn)=>{for(let i=0;i<300;i++){if(fn())return;await new Promise(r=>setTimeout(r,20))}throw Error('Timed out: '+fn)};
const buttons=(panel,label)=>[...panel.querySelectorAll('button')].filter(el=>el.textContent.trim()===label);
const response=()=>new Response(JSON.stringify(data),{status:200,headers:{'content-type':'application/json'}});
window.fetch=async(input,init={})=>{
 const url=String(input);
 if(url.includes('/text-edit-session')){
  const body=JSON.parse(init.body);
  if(body.action==='release'){if(token===body.session_id){token=null;data={...data,editing:null}}}
  else if(token&&token!==body.session_id)return new Response(JSON.stringify({detail:'Alice Reviewer is editing this text. You can read and reply while you wait.'}),{status:423,headers:{'content-type':'application/json'}});
  else{token=body.session_id;data={...data,editing:{owner_id:'alice',owner_name:'Alice Reviewer',expires_at:'2099-01-01T00:00:00Z'}}}
  return response();
 }
 check(url.includes('/text-suggestions'),'Unexpected endpoint');
 if(url.endsWith('/replies')&&init.method==='POST'){
  const body=JSON.parse(init.body);
  check(body.text==='The press release confirms this.','Reply text lost');
  data.suggestions[0].replies.push({id:body.client_id,author_id:'bob',author_name:'Bob Reviewer',text:body.text,created_at:'2026-11-30T16:10:00Z'});
  replies++;return response();
 }
 if(init.method==='POST'){
  const body=JSON.parse(init.body);lastPayload=body;
  check(body.edit_session===token,'Save did not carry the active lease');
  check(body.groups.length===1,'One selected replacement became multiple operations');
  const group=body.groups[0];
  check(group.before_text==='in July 2026','Original selection was fragmented');
  check(group.after_text==='test how are you','Replacement typing was fragmented');
  const start=original.indexOf('in July 2026');
  data={...data,revision:'saved',editing:null,pending_count:2,suggestions:[...data.suggestions,{...first,id:'date',start,end:start+12,before_html:'in July 2026',after_html:'test how are you',before_text:'in July 2026',after_text:'test how are you',replies:[]}]};
  token=null;saves++;
 }
 return response();
};
function App(){return <>
 <button id="refresh" onClick={()=>{void a.invalidateQueries({queryKey:['text-suggestions']});void b.invalidateQueries({queryKey:['text-suggestions']})}}>Refresh both</button>
 <section id="alice"><QueryClientProvider client={a}><TextSuggestions submissionId="post" allowEdit/></QueryClientProvider></section>
 <section id="bob"><QueryClientProvider client={b}><TextSuggestions submissionId="post" allowEdit/></QueryClientProvider></section>
 </>;}
createRoot(document.getElementById('root')).render(<App/>);
(async()=>{try{
 await until(()=>document.getElementById('alice')&&document.getElementById('bob'));
 const alice=document.getElementById('alice'),bob=document.getElementById('bob');
 await until(()=>buttons(alice,'Edit text').length&&buttons(bob,'Edit text').length);
 buttons(alice,'Edit text')[0].click();await until(()=>alice.querySelector('.tiptap'));
 document.getElementById('refresh').click();
 await until(()=>bob.textContent.includes('Alice Reviewer')&&buttons(bob,'Edit text')[0].disabled);
 check(bob.textContent.includes('is editing this text'),'Second reviewer does not see named lock');
 check(buttons(bob,'Reply').length,'Editing lock incorrectly blocks replies');buttons(bob,'Reply')[0].click();await until(()=>bob.querySelector('[aria-label="Reply to suggestion"]'));
 const textarea=bob.querySelector('[aria-label="Reply to suggestion"]');
 Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype,'value').set.call(textarea,'The press release confirms this.');
 textarea.dispatchEvent(new Event('input',{bubbles:true}));
 await until(()=>!buttons(bob,'Post reply')[0].disabled);buttons(bob,'Post reply')[0].click();
 await until(()=>replies===1&&bob.textContent.includes('The press release confirms this.'));
 document.getElementById('refresh').click();
 await until(()=>alice.textContent.includes('The press release confirms this.'));
 check(!alice.textContent.includes('The text or suggestions changed.'),'A reply incorrectly invalidated the open draft');
 const editor=alice.querySelector('.tiptap');
 const walker=document.createTreeWalker(editor,NodeFilter.SHOW_TEXT);let node;
 while(node=walker.nextNode()){if(node.textContent.includes('in July 2026'))break;}
 check(node,'Original phrase missing');
 const start=node.textContent.indexOf('in July 2026');const range=document.createRange();range.setStart(node,start);range.setEnd(node,start+12);
 const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);editor.focus();document.execCommand('insertText',false,'test');
 await until(()=>editor.querySelector('[aria-label="Suggested insertion"]'));
 document.execCommand('insertText',false,' how are you');
 await until(()=>editor.textContent.includes('test how are you'));
 const removed=editor.querySelectorAll('[aria-label="Suggested deletion"]');
 check(removed.length===1&&removed[0].textContent==='in July 2026','Deletion is not one complete selected phrase');
 check(editor.querySelectorAll('[aria-label="Suggested insertion"]').length===1,'Replacement is fragmented into multiple green spans');
 check(editor.querySelector('[aria-label="Suggested insertion"]').textContent==='test how are you','Green replacement is not one full phrase');
 buttons(alice,'Save suggestions')[0].click();
 await until(()=>saves===1&&!alice.querySelector('.tiptap'));
 check(lastPayload&&data.html===original,'Suggesting overwrote the original');
 const date=alice.querySelector('[data-suggestion-card="date"]');
 check(date&&date.textContent.includes('Replace:')&&date.textContent.includes('in July 2026')&&date.textContent.includes('test how are you'),'Replacement card is unclear');
 check(alice.querySelectorAll('[data-suggestion-card="date"]').length===1,'Replacement generated multiple cards');
 check(first.replies.length===1,'Saving lost a simultaneous reply');
 document.getElementById('refresh').click();await until(()=>!buttons(bob,'Edit text')[0].disabled);
 buttons(bob,'Edit text')[0].click();await until(()=>bob.querySelector('.tiptap'));
 buttons(bob,'Cancel')[0].click();await until(()=>!bob.querySelector('.tiptap'));
 check(!document.body.textContent.includes('Reviewer revision')&&!document.body.textContent.includes('version history'),'Version history remains');
 document.body.innerHTML='<pre>SUGGESTIONS_UI_PASS</pre>';
}catch(error){document.body.innerHTML='';const pre=document.createElement('pre');pre.textContent='SUGGESTIONS_UI_FAIL:'+error.stack;document.body.append(pre)}})();
`);
    await build({ configFile: false, root, logLevel: "silent", plugins: [react()], define: { "process.env.NODE_ENV": JSON.stringify("production") },
      resolve: { alias: { "@": join(root, "src") } }, build: { outDir: join(output, "bundle"), emptyOutDir: true, minify: false,
        lib: { entry: join(fixture, "main.tsx"), name: "SuggestionsUiTest", formats: ["iife"], fileName: () => "fixture.js" } } });
    writeFileSync(join(output, "index.html"), '<!doctype html><meta charset="utf-8"><div id="root"></div><script>window.onerror=(message)=>{document.body.textContent="SUGGESTIONS_SCRIPT_FAIL:"+message};</script><script src="bundle/fixture.js"></script>');
    mkdirSync(join(output, "profile"));
    const result = spawnSync(browser, ["--headless=new", "--disable-gpu", "--no-first-run", "--disable-extensions", "--disable-background-networking",
      "--virtual-time-budget=15000", "--user-data-dir=" + join(output, "profile"), "--dump-dom", pathToFileURL(join(output, "index.html")).href],
      { encoding: "utf8", windowsHide: true, timeout: 30000, maxBuffer: 2_000_000 });
    assert.equal(result.status, 0, result.error?.message || result.stderr);
    assert.ok(result.stdout.includes("SUGGESTIONS_UI_PASS"), result.stdout.match(/SUGGESTIONS_UI_FAIL:[\s\S]*?<\/pre>/)?.[0] || result.stdout.slice(-2000));
  } finally {
    assert.equal(resolve(dirname(fixture)), resolve(root, "tests"));
    assert.equal(resolve(dirname(output)), resolve(tmpdir()));
    assert.ok(basename(fixture).startsWith(".suggestions-ui-") && basename(output).startsWith("suggestions-ui-test-"));
    rmSync(fixture, { recursive: true, force: true });
    try { rmSync(output, { recursive: true, force: true, maxRetries: 3 }); } catch { /* Browser profile may briefly be locked. */ }
  }
});
