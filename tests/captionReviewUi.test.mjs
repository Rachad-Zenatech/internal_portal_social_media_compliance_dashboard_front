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
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/usr/bin/chromium", "/usr/bin/google-chrome"].find(path => path && existsSync(path));

test("caption suggesting preserves formatting, flag selection, cancellation and stale drafts", { skip: !browser, timeout: 60000 }, async () => {
  const fixture = mkdtempSync(join(root, "tests", ".caption-ui-"));
  const output = mkdtempSync(join(tmpdir(), "caption-ui-test-"));
  try {
    writeFileSync(join(fixture, "main.tsx"), String.raw`
import React from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ReviewerCaption from '../../src/components/compliance/screener/ReviewerCaption';
import MarkedReviewerCaption from '../../src/components/compliance/screener/MarkedReviewerCaption';
const client=new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});
let data={text:'Old caption.',html:'<p>Old <strong><a href="https://example.com/report">caption</a></strong>.</p><p><br></p>',revision:'base',platform:null,platforms:['FACEBOOK'],can_suggest:true,can_resolve:false,pending_count:0,suggestions:[]};
let saves=0;
const check=(condition,message)=>{if(!condition)throw Error(message)};
const until=async(predicate)=>{for(let i=0;i<250;i++){if(predicate())return;await new Promise(r=>setTimeout(r,20))}throw Error('Timed out: '+predicate)};
const button=label=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===label);
window.fetch=async(input,init={})=>{
  if(String(input).includes('/text-edit-session')) {
    const request=JSON.parse(init.body);
    data={...data,can_reply:true,editing:request.action==='release'?null:{owner_id:'reviewer',owner_name:'Test Reviewer',expires_at:'2099-01-01T00:00:00Z'}};
    return new Response(JSON.stringify(data),{status:200,headers:{'content-type':'application/json'}});
  }

 if(String(input).includes('/caption-review'))return new Response(JSON.stringify({caption_text:data.text,caption_html:data.html,platforms:data.platforms,platform_captions:{},can_edit:true,revisions:[]}),{status:200,headers:{'content-type':'application/json'}});
 check(String(input).includes('/text-suggestions'),'Unexpected request');
 if(init.method==='POST'){
   const body=JSON.parse(init.body);check(body.revision===data.revision,'Stale save was allowed');
   const rich=new DOMParser().parseFromString(body.html,'text/html');
   check(rich.querySelector('strong a'),'Saving lost a bold link');
   check(rich.querySelector('p br'),'Saving lost a blank paragraph');
   check(rich.querySelector('em,i'),'Formatting suggestion was not saved');
   data={...data,editing:null};saves++;
 }
 return new Response(JSON.stringify(data),{status:200,headers:{'content-type':'application/json'}});
};
function App(){
 const [picked,setPicked]=React.useState(null);
 return <QueryClientProvider client={client}><button onClick={()=>setPicked('rule-18')}>Select flag</button><button onClick={()=>setPicked(null)}>Clear flag</button>
 <ReviewerCaption submissionId="post" canComment captionText={data.text}>{(text,html,showFlags)=><MarkedReviewerCaption text={text} html={html} terms={showFlags?[{term:'caption',ruleId:'rule-18',dismissed:false}]:[]} picked={picked} onFlag={()=>{}} onComment={()=>{}}/>}</ReviewerCaption></QueryClientProvider>;
}
createRoot(document.getElementById('root')).render(<App/>);
(async()=>{try{
 await until(()=>button('Edit text'));
 check(!document.querySelector('mark'),'Reviewer text was highlighted without clicking a flag');
 button('Select flag').click();await until(()=>document.querySelector('strong mark'));
 button('Clear flag').click();await until(()=>!document.querySelector('mark'));
 button('Edit text').click();await until(()=>document.querySelector('.tiptap'));
 let editor=document.querySelector('.tiptap');
 check(editor.querySelector('strong a')&&editor.querySelector('p br'),'Opening the suggesting editor lost formatting');
 const range=document.createRange();range.setStart(editor.querySelector('p').firstChild,0);range.setEnd(editor.querySelector('p').firstChild,3);
 const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);editor.focus();document.execCommand('insertText',false,'New');
 await until(()=>!button('Save suggestions').disabled);
 data={...data,revision:'external',text:'Other caption.',html:'<p>Other <strong><a href="https://example.com/report">caption</a></strong>.</p><p><br></p>'};
 await client.invalidateQueries({queryKey:['text-suggestions','post','']});
 await until(()=>document.body.textContent.includes('The post text changed.'));
 check(editor.textContent.includes('New'),'Background refresh overwrote unsaved work');
 check(button('Save suggestions').disabled,'Stale draft can still be saved');
 button('Cancel').click();await until(()=>!document.querySelector('.tiptap'));
 check(saves===0,'Cancel saved a draft');
 button('Edit text').click();await until(()=>document.querySelector('.tiptap'));
 editor=document.querySelector('.tiptap');check(editor.textContent.includes('Other'),'Reopening did not load the latest original');
 const formatting=document.createRange();formatting.selectNodeContents(editor.querySelector('strong a'));
 selection.removeAllRanges();selection.addRange(formatting);editor.focus();document.dispatchEvent(new Event('selectionchange'));await new Promise(resolve=>setTimeout(resolve,50));
 button('I').click();await until(()=>!button('Save suggestions').disabled);
 button('Save suggestions').click();await until(()=>saves===1&&!document.querySelector('.tiptap'));
 check(data.text==='Other caption.','Saving a suggestion replaced the original');
 document.body.innerHTML='<pre>CAPTION_UI_PASS</pre>';
}catch(error){document.body.innerHTML='';const pre=document.createElement('pre');pre.textContent='CAPTION_UI_FAIL:'+error.stack;document.body.append(pre)}})();
`);
    await build({ configFile: false, root, logLevel: "silent", plugins: [react()], define: { "process.env.NODE_ENV": JSON.stringify("production") }, resolve: { alias: { "@": join(root, "src") } },
      build: { outDir: join(output, "bundle"), emptyOutDir: true, minify: false,
        lib: { entry: join(fixture, "main.tsx"), name: "CaptionUiTest", formats: ["iife"], fileName: () => "fixture.js" } } });
    writeFileSync(join(output, "index.html"), '<!doctype html><meta charset="utf-8"><div id="root"></div><script>window.onerror=(message)=>{document.body.textContent="CAPTION_SCRIPT_FAIL:"+message};</script><script src="bundle/fixture.js"></script>');
    mkdirSync(join(output, "profile"));
    const result = spawnSync(browser, ["--headless=new", "--disable-gpu", "--no-first-run", "--disable-extensions", "--disable-background-networking",
      "--virtual-time-budget=10000", `--user-data-dir=${join(output, "profile")}`, "--dump-dom", pathToFileURL(join(output, "index.html")).href],
      { encoding: "utf8", windowsHide: true, timeout: 30000, maxBuffer: 2_000_000 });
    assert.equal(result.status, 0, result.error?.message || result.stderr);
    assert.match(result.stdout, /CAPTION_UI_PASS/, result.stdout.match(/CAPTION_UI_FAIL:[\s\S]*?<\/pre>/)?.[0] || result.stdout.slice(-2500));
  } finally {
    assert.equal(resolve(dirname(fixture)), resolve(root, "tests"));
    assert.equal(resolve(dirname(output)), resolve(tmpdir()));
    assert.ok(basename(fixture).startsWith(".caption-ui-") && basename(output).startsWith("caption-ui-test-"));
    rmSync(fixture, { recursive: true, force: true });
    try { rmSync(output, { recursive: true, force: true, maxRetries: 3 }); } catch { /* Chrome can briefly retain a profile lock. */ }
  }
});
