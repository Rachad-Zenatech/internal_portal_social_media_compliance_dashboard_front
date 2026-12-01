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

test("Edit mode preserves paragraph boundaries, bold, links, blank lines and preview text width", { skip: !browser, timeout: 60000 }, async () => {
  const fixture = mkdtempSync(join(root, "tests", ".suggestions-ui-"));
  const output = mkdtempSync(join(tmpdir(), "suggestions-ui-test-"));
  try {
    writeFileSync(join(fixture, "main.tsx"), String.raw`
import React from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import TextSuggestions from '../../src/components/submissions/TextSuggestions';
import '../../src/index.css';
const nbsp=String.fromCharCode(160);
const original='<p>First <strong>bold</strong> <a href="https://example.com">link</a>.</p><p>'+nbsp+'</p><p>Second paragraph with enough words to compare wrapping across the available text width.</p><p><br></p><p>'+nbsp+'</p><p>Third paragraph stays separate.</p>';
const at=Array.from(original.slice(0,original.indexOf('<p>Second'))).length;
const item={id:'block',start:at,end:at,before_html:'',after_html:'<p><strong>hello</strong> <a href="https://example.com/more">read more</a></p>',before_text:'',after_text:'hello read more',formatting:true,applicable:true,can_withdraw:true,revision:'original',author_id:'alice',author_name:'Alice Reviewer',created_at:'2026-11-30T16:00:00Z',status:'PENDING',version:1,platform:null,replies:[]};
const blankOne=original.indexOf(nbsp)+1,blankTwo=original.lastIndexOf(nbsp)+1;
const additions=[
 {...item,id:'blank-one',start:blankOne,end:blankOne,after_html:'hello',after_text:'hello',formatting:false},
 {...item,id:'blank-two',start:blankTwo,end:blankTwo,after_html:'test',after_text:'test',formatting:false},
 {...item,id:'last-replacement',start:original.indexOf('Third paragraph'),end:original.indexOf('Third paragraph')+'Third paragraph stays separate.'.length,before_html:'Third paragraph stays separate.',before_text:'Third paragraph stays separate.',after_html:'t',after_text:'t',formatting:false},
];
let data={text:'First bold link.\n\nSecond paragraph with enough words to compare wrapping across the available text width.\n\n\n\nThird paragraph stays separate.',html:original,revision:'original',platform:null,platforms:['FACEBOOK'],can_suggest:true,can_resolve:false,can_reply:true,editing:null,pending_count:4,suggestions:[item,...additions]};
const client=new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});
const check=(condition,message)=>{if(!condition)throw Error(message)};
const until=async(fn)=>{for(let i=0;i<300;i++){if(fn())return;await new Promise(r=>setTimeout(r,20))}throw Error('Timed out: '+fn)};
const button=label=>[...document.querySelectorAll('button')].find(el=>el.textContent.trim()===label);
window.fetch=async(input,init={})=>{
 if(String(input).includes('/text-edit-session')){
  const body=JSON.parse(init.body);data={...data,editing:body.action==='release'?null:{owner_id:'alice',owner_name:'Alice Reviewer',expires_at:'2099-01-01T00:00:00Z'}};
 }
 return new Response(JSON.stringify(data),{status:200,headers:{'content-type':'application/json'}});
};
document.getElementById('root').style.cssText='width:780px;margin:20px auto';
createRoot(document.getElementById('root')).render(<QueryClientProvider client={client}><TextSuggestions submissionId="format" commentsPlacement="panel" allowEdit/></QueryClientProvider>);
(async()=>{try{
 await until(()=>document.querySelector('[aria-label="Text with suggestions"]'));
 const preview=document.querySelector('[aria-label="Text with suggestions"]');
 const snapshot=node=>[...node.querySelectorAll('p')].map(p=>({text:p.textContent,x:p.getBoundingClientRect().x,width:p.getBoundingClientRect().width,height:p.getBoundingClientRect().height,margin:getComputedStyle(p).marginBottom,font:getComputedStyle(p).fontSize}));
 const before=snapshot(preview);
 check(before.some(p=>p.text==='hello read more'),'Preview block missing');
 button('Edit text').click();await until(()=>document.querySelector('.tiptap [aria-label="Saved suggested insertion"]'));
 const editor=document.querySelector('.tiptap'),widget=editor.querySelector('[data-suggestion-id="block"]');
 check(widget.tagName==='DIV'&&widget.parentElement===editor,'Paragraph suggestion was flattened into the following paragraph');
 check(editor.querySelector('[data-suggestion-id="blank-one"]').closest('p').textContent===nbsp+'hello','Insertion at the end of a blank paragraph jumped into the next paragraph');
 check(editor.querySelector('[data-suggestion-id="blank-two"]').closest('p').textContent===nbsp+'test','Second blank-paragraph insertion moved into the following replacement');
 check(editor.querySelector('[data-suggestion-id="last-replacement"][aria-label="Saved suggested insertion"]').closest('p').textContent.endsWith('separate.t'),'Replacement moved to the wrong paragraph');

 check(widget.querySelector('strong').textContent==='hello','Suggested bold formatting lost');
 check(widget.querySelector('a').getAttribute('href')==='https://example.com/more','Suggested link lost');
 check(!editor.querySelector('p').textContent.includes('hello'),'Suggestion joined the preceding paragraph');
 const after=snapshot(editor);
 check(JSON.stringify(before.map(p=>p.text))===JSON.stringify(after.map(p=>p.text)),'Paragraph order/blank lines changed on Edit');
 for(let i=0;i<before.length;i++){
  check(Math.abs(before[i].x-after[i].x)<1,'Text shifted horizontally on Edit');
  check(Math.abs(before[i].width-after[i].width)<1,'Available text width changed on Edit');
  check(Math.abs(before[i].height-after[i].height)<1,'Paragraph wrapping/line height changed on Edit: '+i+' '+JSON.stringify({before:before[i],after:after[i],html:editor.querySelectorAll("p")[i].outerHTML}));
  check(before[i].font===after[i].font&&before[i].margin===after[i].margin,'Paragraph typography changed on Edit');
 }
 check(button('Save suggestions').disabled,'Opening Edit created a false change');
 button('Cancel').click();await until(()=>!document.querySelector('.tiptap'));
 check(data.html===original,'Opening/cancelling Edit altered the saved text');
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
