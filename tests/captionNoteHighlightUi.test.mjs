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

test("selected text comment keeps its exact highlight through redraw and dialog focus", { skip: !browser, timeout: 60000 }, async () => {
  const fixture = mkdtempSync(join(root, "tests", ".caption-ui-"));
  const output = mkdtempSync(join(tmpdir(), "caption-ui-test-"));
  try {
    writeFileSync(join(fixture, "main.tsx"), String.raw`
import React from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import ReviewerTextNotes from '../../src/components/compliance/screener/ReviewerTextNotes';
const client=new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});
const check=(ok,message)=>{if(!ok)throw Error(message)};
const until=async(predicate)=>{for(let i=0;i<250;i++){if(predicate())return;await new Promise(r=>setTimeout(r,20))}throw Error('Timed out: '+predicate)};
const button=label=>[...document.querySelectorAll('button')].find(b=>b.textContent.trim()===label);
window.fetch=async()=>new Response(JSON.stringify([]),{status:200,headers:{'content-type':'application/json'}});
function App(){const [tick,setTick]=React.useState(0);return <QueryClientProvider client={client}>
<button onClick={()=>setTick(tick+1)}>Redraw</button>
<ReviewerTextNotes submissionId="post" canComment textOnly onSaved={()=>{}}>
<div key={tick} id="passages"><p>Repeated wording</p><p><del>Old text</del><ins>Repeated wording</ins></p></div>
</ReviewerTextNotes></QueryClientProvider>}
createRoot(document.getElementById('root')).render(<App/>);
(async()=>{try{
 await until(()=>button('Comment on selected text'));
 const text=document.querySelector('ins').firstChild,range=document.createRange();range.selectNodeContents(text);
 window.getSelection().removeAllRanges();window.getSelection().addRange(range);
 document.querySelector('ins').dispatchEvent(new MouseEvent('mouseup',{bubbles:true}));
 await until(()=>!button('Comment on selected text').disabled);
 const held=()=>CSS.highlights.get('draft-caption-comment');
 check(held(),'Highlight was not held after selecting text');
 check([...held()][0].startContainer.parentElement.closest('ins'),'Wrong occurrence was highlighted');
 button('Redraw').click();await until(()=>held()&&[...held()][0].startContainer===document.querySelector('ins').firstChild&&document.querySelector('ins').firstChild!==text);
 check([...held()][0].startContainer.parentElement.closest('ins'),'Redraw lost the selected occurrence');
 button('Comment on selected text').click();await until(()=>document.querySelector('#caption-review-note'));
 document.querySelector('#caption-review-note').focus();window.getSelection().removeAllRanges();
 check(held()&&[...held()][0].toString()==='Repeated wording','Highlight disappeared when the comment field took focus');
 check(document.querySelector('blockquote').textContent==='Repeated wording','Comment quote did not match highlight');
 button('Cancel').click();await until(()=>!document.querySelector('[role="dialog"]'));
 check(!held(),'Cancelled comment left a stale highlight');
 check(document.querySelectorAll('#passages p').length===2&&document.querySelector('del'),'Highlight altered post formatting');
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
