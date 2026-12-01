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

test("Comments select alternatives and retain redlines while editing", { skip: !browser, timeout: 60000 }, async () => {
  const fixture = mkdtempSync(join(root, "tests", ".suggestions-ui-"));
  const output = mkdtempSync(join(tmpdir(), "suggestions-ui-test-"));
  try {
    writeFileSync(join(fixture, "main.tsx"), String.raw`
import React from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import TextSuggestions from '../../src/components/submissions/TextSuggestions';
import SuggestionComments from '../../src/components/submissions/SuggestionComments';
import { useOpenSuggestionComments } from '../../src/hooks/useSuggestionNavigation';
import { suggestionMarkup } from '../../src/lib/textSuggestionMarkup';
const client=new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});
const original='<p>Keep <a href="https://example.com">this link</a>. Original passage remains here.</p>';
const start=Array.from(original.slice(0,original.indexOf('Original passage'))).length;
const first={id:'own',start,end:start+16,before_html:'Original passage',after_html:'First alternative',before_text:'Original passage',after_text:'First alternative',formatting:false,applicable:true,can_withdraw:true,revision:'original',author_id:'alice',author_name:'Alice Reviewer',created_at:'2026-11-30T16:00:00Z',status:'PENDING',version:1,platform:null,replies:[]};
const second={...first,id:'other',author_id:'bob',author_name:'Bob Reviewer',after_html:'Second alternative',after_text:'Second alternative',can_withdraw:false,replies:[{id:'reply',author_id:'alice',author_name:'Alice Reviewer',created_at:'2026-11-30T16:01:00Z',text:'Please check the wording.'}]};
let data={text:'Keep this link. Original passage remains here.',html:original,revision:'original',platform:null,platforms:['FACEBOOK'],can_suggest:true,can_resolve:true,can_reply:true,editing:null,pending_count:2,suggestions:[first,second]};
let withdrawals=0,opened=0;
const check=(condition,message)=>{if(!condition)throw Error(message)};
const until=async(fn)=>{for(let i=0;i<300;i++){if(fn())return;await new Promise(r=>setTimeout(r,20))}throw Error('Timed out: '+fn)};
const button=(node,label)=>[...node.querySelectorAll('button')].find(el=>el.textContent.trim()===label||el.getAttribute('aria-label')===label);
window.fetch=async(input,init={})=>{
 const url=String(input);
 if(url.includes('/text-edit-session')) {
  const body=JSON.parse(init.body); data={...data,editing:body.action==='release'?null:{owner_id:'alice',owner_name:'Alice Reviewer',expires_at:'2099-01-01T00:00:00Z'}};
 } else if(init.method==='PATCH') {
  const body=JSON.parse(init.body);check(url.endsWith('/own')&&body.decision==='WITHDRAWN','Unexpected withdrawal');
  data={...data,pending_count:1,suggestions:[{...first,status:'WITHDRAWN',can_withdraw:false},second]};withdrawals++;
 }
 return new Response(JSON.stringify(data),{status:200,headers:{'content-type':'application/json'}});
};
function App(){const [post,setPost]=React.useState('post');useOpenSuggestionComments(post,()=>{opened++});return <QueryClientProvider client={client}>
 <button id="next-post" onClick={()=>setPost("next")}>Next post</button><main id="document"><TextSuggestions submissionId={post} commentsPlacement="panel" allowEdit/></main>
 <aside id="comments"><h2>Comments</h2><SuggestionComments submissionId={post} creator={false}/></aside>
 </QueryClientProvider>}
createRoot(document.getElementById('root')).render(<App/>);
(async()=>{try{
 await until(()=>document.querySelectorAll('[data-suggestion-card]').length===2);
 const doc=document.getElementById('document'),comments=document.getElementById('comments');
 check(!doc.querySelector('[data-suggestion-card]'),'Suggestion cards still sit beside/inside the text');
 check(!document.querySelector('select'),'Default text platform selector remains');
 check(comments.querySelectorAll('[data-suggestion-card]').length===2,'Suggestions missing from Comments');
 check(doc.querySelector('[aria-label="Text with suggestions"]').textContent.includes('First alternative'),'First alternative missing');
 check(doc.querySelector('[aria-label="Text with suggestions"]').textContent.includes('Second alternative'),'An overlapping alternative was hidden');
 comments.querySelector('[data-suggestion-card="other"] button[aria-label^="Show"]').click();
 await until(()=>doc.querySelector('[data-suggestion-id="other"].outline'));
 check(opened>0,'Selecting a suggestion did not open Comments');
 const selectedCard=comments.querySelector('[data-suggestion-card="other"]');
 selectedCard.dispatchEvent(new MouseEvent('dblclick',{bubbles:true}));
 await until(()=>!doc.querySelector('[data-suggestion-id].outline'));
 selectedCard.querySelector('button[aria-label^="Show"]').click();
 await until(()=>doc.querySelector('[data-suggestion-id="other"].outline'));
 document.body.dispatchEvent(new MouseEvent('click',{bubbles:true}));
 await until(()=>!doc.querySelector('[data-suggestion-id].outline'));
 selectedCard.querySelector('button[aria-label^="Show"]').click();
 await until(()=>doc.querySelector('[data-suggestion-id="other"].outline'));
 button(selectedCard,'Reply').click();
 check(!!doc.querySelector('[data-suggestion-id="other"].outline'),'Replying cleared the active suggestion');
 await until(()=>button(selectedCard,'Cancel'));
 button(selectedCard,'Cancel').click();

 check(doc.querySelector('[aria-label="Text with suggestions"]').textContent.includes('Second alternative'),'Comment did not select its alternative');
 check(doc.querySelector('a').textContent==='this link','Link sanitization shifted source offsets');
 check(!button(comments.querySelector('[data-suggestion-card="other"]'),'Remove suggestion'),'Another reviewer can remove my suggestion');
 check(comments.textContent.includes('Please check the wording.'),'Existing replies disappeared');
 button(doc,'Edit text').click();await until(()=>doc.querySelector('.tiptap'));
 await until(()=>doc.querySelector('.tiptap [aria-label="Saved suggested insertion"]'));
 check(doc.querySelector('.tiptap [aria-label="Saved suggested deletion"]').textContent==='Original passage','Saved redline lost grouped original phrase on Edit');
 check(doc.querySelector('.tiptap [aria-label="Saved suggested insertion"][data-suggestion-id="other"]').textContent==='Second alternative','Saved green alternative disappeared on Edit');
 const editor=doc.querySelector('.tiptap');
 const walker=document.createTreeWalker(editor,NodeFilter.SHOW_TEXT);let node;
 while(node=walker.nextNode()){if(node.parentElement.closest('[contenteditable="false"]'))continue;if(node.textContent.includes('Original passage'))break;}
 check(node,'Original text not editable beneath its saved suggestion');
 const index=node.textContent.indexOf('Original passage'),range=document.createRange();range.setStart(node,index);range.setEnd(node,index+16);
 const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);editor.focus();document.execCommand('insertText',false,'Another proposal');
 await until(()=>editor.querySelector('[aria-label="Suggested insertion"]'));
 check(editor.querySelector('[aria-label="Suggested deletion"]').textContent==='Original passage','New overlapping edit lost original selection');
 check(editor.querySelector('[aria-label="Suggested insertion"]').textContent==='Another proposal','New overlapping proposal is not visible live');
 check(editor.querySelector('[aria-label="Saved suggested insertion"][data-suggestion-id="other"]')?.textContent==='Second alternative','Editing hid an existing overlapping alternative');
 button(doc,'Cancel').click();await until(()=>!doc.querySelector('.tiptap'));
 check(!button(comments,'Accept')&&!button(comments,'Reject'),'Reviewer can resolve suggestions despite creator-only controls');
 button(comments.querySelector('[data-suggestion-card="own"]'),'Remove suggestion').click();
 await until(()=>document.querySelector('[role="alertdialog"]'));
 check(withdrawals===0,'Suggestion removed before confirmation');
 button(document.querySelector('[role="alertdialog"]'),'Cancel').click();
 await until(()=>!document.querySelector('[role="alertdialog"]'));
 check(withdrawals===0,'Cancel still removed the suggestion');
 button(comments.querySelector('[data-suggestion-card="own"]'),'Remove suggestion').click();
 await until(()=>document.querySelector('[role="alertdialog"]'));
 button(document.querySelector('[role="alertdialog"]'),'Remove suggestion').click();

 await until(()=>withdrawals===1&&comments.textContent.includes('Closed suggestions (1)'));
 check(!comments.querySelector('[data-suggestion-card="own"]'),'Closed suggestion remained in Open');
 button(comments,'Closed suggestions (1)').dispatchEvent(new MouseEvent('mousedown',{bubbles:true,button:0}));
 await until(()=>comments.textContent.includes('Removed by author'));
 check(!comments.querySelector('[data-suggestion-card="other"]'),'Open proposal appeared in Closed');
 button(comments,'Open suggestions (1)').dispatchEvent(new MouseEvent('mousedown',{bubbles:true,button:0}));
 await until(()=>comments.querySelector('[data-suggestion-card="other"]'));
 check(data.html===original&&data.text.includes('Original passage'),'Withdrawal changed the post');
 check(comments.textContent.includes('Bob Reviewer'),'Withdrawal removed another reviewer proposal');
 const malicious={...first,after_html:'<img src=x onerror="window.unsafe=true"><script>window.unsafe=true</script><a href="javascript:alert(1)">unsafe</a>'};
 const container=document.createElement('div');container.innerHTML=suggestionMarkup(original,[malicious],null);
 check(!container.querySelector('script,img,[onerror],a[href^="javascript:"]'),'Suggestion markup lost sanitization');
 button(doc,'Edit text').click();await until(()=>doc.querySelector('.tiptap'));
 document.getElementById('next-post').click();await until(()=>doc.querySelector('[data-suggestion-post="next"]'));
 check(!doc.querySelector('.tiptap'),'An unsaved editor leaked into another post');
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
