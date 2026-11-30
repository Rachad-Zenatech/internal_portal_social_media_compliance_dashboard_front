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

test("captions and text posts show one text editor without version history", { skip: !browser, timeout: 60000 }, async () => {
  const fixture = mkdtempSync(join(root, "tests", ".post-text-ui-"));
  const output = mkdtempSync(join(tmpdir(), "post-text-ui-test-"));
  try {
    writeFileSync(join(fixture, "main.tsx"), String.raw`
import React from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import PostTextReview from '../../src/components/submissions/PostTextReview';
import ReviewerCaption from '../../src/components/compliance/screener/ReviewerCaption';
const client=new QueryClient({defaultOptions:{queries:{retry:false}}});
const current='The current post text.';
const check=(ok,message)=>{if(!ok)throw Error(message)};
const until=async(fn)=>{for(let n=0;n<200;n++){if(fn())return;await new Promise(r=>setTimeout(r,20))}throw Error('UI did not reach expected state')};
window.fetch=async(input,init={})=>{
 check(!String(input).includes('/text-review')&&!String(input).includes('/caption-review'),'Obsolete revision history endpoint was requested');
 return new Response(JSON.stringify({text:current,html:'<p>'+current+'</p>',revision:'base',can_suggest:true,can_resolve:false,can_reply:true,editing:null,platform:null,platforms:['FACEBOOK'],suggestions:[],pending_count:0}),{status:200,headers:{'content-type':'application/json'}});
};
createRoot(document.getElementById('root')).render(<QueryClientProvider client={client}>
 <section id="post"><PostTextReview submissionId="text" reviewerView allowEdit /></section>
 <section id="caption"><ReviewerCaption submissionId="caption" canComment captionText={current}>{text=><p>{text}</p>}</ReviewerCaption></section>
 </QueryClientProvider>);
(async()=>{try{
 await until(()=>document.querySelectorAll('[aria-label="Saved post text"]').length===2);
 for(const id of ['post','caption']){
  const area=document.getElementById(id);
  check(area.textContent.split(current).length===2,'Text displayed more than once');
  check(!area.textContent.includes('Reviewer revision')&&!area.textContent.includes('version history')&&!area.textContent.includes('Compare'),'Old history UI remains');
  check([...area.querySelectorAll('button')].some(button=>button.textContent==='Edit text'),'Edit text missing');
 }
 document.body.innerHTML='<pre>POST_TEXT_UI_PASS</pre>';
}catch(error){const snapshot=document.body.textContent.slice(-1500);document.body.innerHTML='';const pre=document.createElement('pre');pre.textContent='POST_TEXT_UI_FAIL:'+error.stack+' SNAPSHOT:'+snapshot;document.body.append(pre)}})();
`);
    await build({ configFile: false, root, logLevel: "silent", plugins: [react()], define: { "process.env.NODE_ENV": JSON.stringify("production") }, resolve: { alias: { "@": join(root, "src") } },
      build: { outDir: join(output, "bundle"), emptyOutDir: true, minify: false,
        lib: { entry: join(fixture, "main.tsx"), name: "PostTextUiTest", formats: ["iife"], fileName: () => "fixture.js" } } });
    writeFileSync(join(output, "index.html"), '<!doctype html><meta charset="utf-8"><div id="root"></div><script>window.onerror=(message)=>{document.body.textContent="CAPTION_SCRIPT_FAIL:"+message};</script><script src="bundle/fixture.js"></script>');
    mkdirSync(join(output, "profile"));
    const result = spawnSync(browser, ["--headless=new", "--disable-gpu", "--no-first-run", "--disable-extensions", "--disable-background-networking",
      "--virtual-time-budget=10000", `--user-data-dir=${join(output, "profile")}`, "--dump-dom", pathToFileURL(join(output, "index.html")).href],
      { encoding: "utf8", windowsHide: true, timeout: 30000, maxBuffer: 2_000_000 });
    assert.equal(result.status, 0, result.error?.message || result.stderr);
    const failure = result.stdout.match(/POST_TEXT_UI_FAIL:[\s\S]*?<\/pre>/)?.[0];
    assert.ok(result.stdout.includes("POST_TEXT_UI_PASS"), result.stdout.match(/POST_TEXT_UI_FAIL:[\s\S]*?<\/pre>/)?.[0] || result.stdout.slice(-2000));
  } finally {
    assert.equal(resolve(dirname(fixture)), resolve(root, "tests"));
    assert.equal(resolve(dirname(output)), resolve(tmpdir()));
    assert.ok(basename(fixture).startsWith(".post-text-ui-") && basename(output).startsWith("post-text-ui-test-"));
    rmSync(fixture, { recursive: true, force: true });
    try { rmSync(output, { recursive: true, force: true, maxRetries: 3 }); } catch { /* Chrome can briefly retain a profile lock. */ }
  }
});
