import assert from "node:assert/strict";
import test from "node:test";
import { readdirSync, existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawnSync } from "node:child_process";
import { build } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const root = fileURLToPath(new URL("../", import.meta.url));
const browser = [process.env.CAPTION_TEST_BROWSER, "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/usr/bin/chromium"].find(path => path && existsSync(path));

test("whole-post redlines preserve layout and every overlapping proposal in creator and reviewer views", { skip: !browser, timeout: 60000 }, async () => {
  const fixture = mkdtempSync(join(root, "tests", ".suggestions-ui-"));
  const output = mkdtempSync(join(tmpdir(), "suggestions-ui-test-"));
  try {
    writeFileSync(join(fixture, "main.tsx"), String.raw`
import React from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import TextSuggestions from '../../src/components/submissions/TextSuggestions';
import CreatorReviewText from '../../src/components/submissions/CreatorReviewText';
import SuggestionComments from '../../src/components/submissions/SuggestionComments';
import '../../src/index.css';
const client=new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});
const original='<p>Intro <strong>bold</strong> <a href="https://example.com">link</a>.</p><p><br></p><p>Middle paragraph with a repeated phrase.</p><ul><li><p>First bullet</p></li><li><p>Second bullet</p></li></ul><p>Final paragraph.</p>';
let data={text:'Intro bold link.\n\n\n\nMiddle paragraph with a repeated phrase.\n\nFirst bullet\nSecond bullet\n\nFinal paragraph.',html:original,revision:'base',platform:null,platforms:['FACEBOOK'],can_suggest:true,can_resolve:false,can_edit_text:true,can_reply:true,editing:null,pending_count:0,suggestions:[]};
const check=(ok,message)=>{if(!ok)throw Error(message)};
const until=async(fn)=>{for(let i=0;i<300;i++){if(fn())return;await new Promise(r=>setTimeout(r,20))}throw Error('Timed out: '+fn)};
const button=label=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===label);
window.fetch=async(input,init={})=>{if(String(input).includes('text-edit-session')){const body=JSON.parse(init.body);data={...data,editing:body.action==='release'?null:{owner_id:'reviewer',owner_name:'Reviewer',expires_at:'2099-01-01T00:00:00Z'}}}return new Response(JSON.stringify(data),{status:200,headers:{'content-type':'application/json'}})};
function App(){const [creator,setCreator]=React.useState(false);return <QueryClientProvider client={client}><button onClick={()=>setCreator(true)}>Creator view</button><main id="text">{creator?<CreatorReviewText submissionId="post"/>:<TextSuggestions submissionId="post" allowEdit commentsPlacement="panel"/>}</main><aside id="comments"><SuggestionComments submissionId="post" creator={creator}/></aside></QueryClientProvider>}
createRoot(document.getElementById('root')).render(<App/>);
const snapshot=root=>[...root.querySelectorAll('p')].map(p=>{const rect=p.getBoundingClientRect(),style=getComputedStyle(p);return {text:p.textContent,height:rect.height,margin:style.marginBottom,font:style.fontSize}});
(async()=>{try{
 await until(()=>button('Edit text'));
 button('Edit text').click();await until(()=>document.querySelector('.tiptap'));
 const editor=document.querySelector('.tiptap');
 const before=snapshot(editor);
 const range=document.createRange();range.selectNodeContents(editor);window.getSelection().removeAllRanges();window.getSelection().addRange(range);editor.focus();document.execCommand('insertText',false,'Entire replacement post!');
 await until(()=>editor.querySelector('[aria-label="Suggested deletion"]'));
 const removed=editor.querySelector('[aria-label="Suggested deletion"]');
 check(removed.querySelector('strong')&&removed.querySelector('a')&&removed.querySelectorAll('li').length===2,'Whole-post deletion flattened rich formatting');
 const after=snapshot(removed);
 check(JSON.stringify(before.map(p=>p.text))===JSON.stringify(after.map(p=>p.text)),'Crossed-out original lost paragraphs or blank lines: '+JSON.stringify({before,after,html:removed.outerHTML}));
 for(let i=0;i<before.length;i++)check(before[i].margin===after[i].margin&&before[i].font===after[i].font&&Math.abs(before[i].height-after[i].height)<1,'Crossed-out paragraph spacing/wrapping changed: '+i);
 button('Cancel').click();await until(()=>!document.querySelector('.tiptap'));
 const whole={id:'whole',start:0,end:Array.from(original).length,before_html:original,after_html:'<p>Rewritten final post.</p>',before_text:data.text,after_text:'Rewritten final post.',formatting:true,applicable:true,revision:'base',author_id:'alice',author_name:'Alice Reviewer',created_at:'2026-12-01T16:00:00Z',status:'PENDING',version:1,platform:null,replies:[]};
 data={...data,editing:null,pending_count:1,suggestions:[whole]};await client.invalidateQueries({queryKey:['text-suggestions','post']});
 await until(()=>document.querySelector('[aria-label="Text with suggestions"]'));
 let preview=document.querySelector('[aria-label="Text with suggestions"]');
 check(preview.querySelectorAll(':scope > p').length===4&&preview.querySelectorAll(':scope > ul li').length===2,'Saved whole-post redline lost original blocks');
 check(preview.querySelector('p strong')&&preview.querySelector('p a'),'Saved deletion lost bold/link formatting');
 const small={...whole,id:'small',start:original.indexOf('Middle'),end:original.indexOf('Middle')+6,before_html:'Middle',after_html:'Nested proposal',before_text:'Middle',after_text:'Nested proposal',formatting:false,author_id:'bob',author_name:'Bob Reviewer'};
 data={...data,pending_count:2,suggestions:[whole,small]};await client.invalidateQueries({queryKey:['text-suggestions','post']});
 await until(()=>document.querySelector('[data-suggestion-card="small"]'));
 document.querySelector('[data-suggestion-card="small"] button').click();
 await until(()=>document.querySelector('[data-suggestion-id="small"].outline'));
 preview=document.querySelector('[aria-label="Text with suggestions"]');
 check(preview.textContent.includes('Nested proposal')&&preview.textContent.includes('Rewritten final post.'),'Selecting a comment hid its overlapping whole-post proposal');
 check(document.querySelector('[data-suggestion-card="small"]').textContent.includes('1 other suggestion affects'),'Selected comment does not explain the overlap');
 check(preview.querySelectorAll('p').length>=4&&preview.querySelectorAll('li').length===2,'Overlapping replacement duplicated or flattened original blocks');
 button('Edit text').click();await until(()=>document.querySelector('.tiptap [data-suggestion-id="whole"][aria-label="Saved suggested insertion"]'));
 check(document.querySelector('.tiptap [data-suggestion-id="small"][aria-label="Saved suggested insertion"]')?.textContent==='Nested proposal','Editor hid nested proposal under a whole-post replacement');
 button('Cancel').click();await until(()=>!document.querySelector('.tiptap'));
 button('Creator view').click();await until(()=>document.querySelector('[aria-label="Your post text"]'));
 document.querySelector('[data-suggestion-card="whole"] button').click();
 await until(()=>document.querySelector('[aria-label="Your post text"] [data-suggestion-id="whole"].outline'));
 const creator=document.querySelector('[aria-label="Your post text"]');
 check(creator.textContent.includes('Nested proposal')&&creator.textContent.includes('Rewritten final post.'),'Creator view hid overlapping edits');
 check(creator.querySelectorAll('li').length===2&&creator.querySelector('p strong')&&creator.querySelector('p a'),'Creator view lost original layout');
 check(data.html===original,'Suggestion display modified the saved post');
 document.body.innerHTML='<pre>SUGGESTIONS_UI_PASS</pre>';
}catch(error){document.body.innerHTML='';const pre=document.createElement('pre');pre.textContent='SUGGESTIONS_UI_FAIL:'+error.stack;document.body.append(pre)}})();
`);
    await build({ configFile: false, root, logLevel: "silent", plugins: [react(), tailwindcss()], define: { "process.env.NODE_ENV": JSON.stringify("production") },
      resolve: { alias: { "@": join(root, "src") } }, build: { outDir: join(output, "bundle"), emptyOutDir: true, minify: false,
        lib: { entry: join(fixture, "main.tsx"), name: "SuggestionsUiTest", formats: ["iife"], fileName: () => "fixture.js" } } });
    writeFileSync(join(output, "index.html"), '<!doctype html><meta charset="utf-8">' + readdirSync(join(output, "bundle")).filter(name=>name.endsWith(".css")).map(name=>'<link rel="stylesheet" href="bundle/'+name+'">').join("") + '<div id="root"></div><script>window.onerror=(message)=>{document.body.textContent="SUGGESTIONS_SCRIPT_FAIL:"+message};</script><script src="bundle/fixture.js"></script>');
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
