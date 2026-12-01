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

test("reviewers suggest inline; creators accept/reject independent changes without losing formatting", { skip: !browser, timeout: 60000 }, async () => {
  const fixture = mkdtempSync(join(root, "tests", ".suggestions-ui-"));
  const output = mkdtempSync(join(tmpdir(), "suggestions-ui-test-"));
  try {
    writeFileSync(join(fixture, "main.tsx"), String.raw`
import React from 'react';
import { createRoot } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import TextSuggestions from '../../src/components/submissions/TextSuggestions';
const client=new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});
const original='<p>Old <strong><a href="https://example.com/report">report</a></strong> is ready.</p><p>Next paragraph.</p>';
let data={text:'Old report is ready.\n\nNext paragraph.',html:original,revision:'initial',platform:null,platforms:['FACEBOOK'],can_suggest:true,can_resolve:false,pending_count:0,suggestions:[]};
let saves=0,decisions=0; let undo=[],redo=[];
const remember=()=>structuredClone(data);
const historyFlags=()=>{data={...data,can_undo:undo.length>0,can_redo:redo.length>0,history_revision:"history-"+decisions+"-"+undo.length+"-"+redo.length}};
const check=(condition,message)=>{if(!condition)throw Error(message)};
const until=async(predicate)=>{for(let i=0;i<250;i++){if(predicate())return;await new Promise(r=>setTimeout(r,20))}throw Error('Timed out: '+predicate)};
const buttons=(label)=>[...document.querySelectorAll('button')].filter(b=>b.textContent.trim()===label);
window.fetch=async(input,init={})=>{
  if(String(input).includes('/text-edit-session')) {
    const request=JSON.parse(init.body);
    data={...data,can_reply:true,editing:request.action==='release'?null:{owner_id:'reviewer',owner_name:'Test Reviewer',expires_at:'2099-01-01T00:00:00Z'}};
    return new Response(JSON.stringify(data),{status:200,headers:{'content-type':'application/json'}});
  }

  if(String(input).includes('/text-suggestion-history')) {
    const body=JSON.parse(init.body);check(body.revision===data.history_revision,'History revision missing');
    const from=body.action==='UNDO'?undo:redo,to=body.action==='UNDO'?redo:undo;
    to.push(remember());data=from.pop();historyFlags();
    return new Response(JSON.stringify(data),{status:200,headers:{'content-type':'application/json'}});
  }
  check(String(input).includes('/text-suggestions'),'Unexpected request');
  if(init.method==='POST') {
    const body=JSON.parse(init.body);
    check(body.revision===data.revision,'Missing concurrency revision');
    check(body.text.includes('New')&&body.text.includes('Final'),'Save lost one of the independent suggestions');
    const rich=new DOMParser().parseFromString(body.html,'text/html');
    check(rich.querySelector('strong a')?.getAttribute('href')==='https://example.com/report','Suggestion lost the bold link');
    const stamp={author_id:'reviewer',author_name:'Test Reviewer',created_at:'2026-11-30T16:00:00Z',version:1,platform:null,status:'PENDING',formatting:false,applicable:true};
    data={...data,revision:'saved',pending_count:2,suggestions:[
      {...stamp,id:'first',start:3,end:6,before_html:'Old',after_html:'New',before_text:'Old',after_text:'New'},
      {...stamp,id:'second',start:original.indexOf('Next'),end:original.indexOf('Next')+4,before_html:'Next',after_html:'Final',before_text:'Next',after_text:'Final'}
    ]};
    data={...data,editing:null};saves++;
    check(data.html===original,'Reviewer save overwrote original');
  }
  if(init.method==='PATCH') {
    const body=JSON.parse(init.body);
    check(body.revision===data.revision,'Decision lost concurrency revision');
    const id=String(input).split('/').pop();
    const item=data.suggestions.find(item=>item.id===id);
    check(item.status==='PENDING','Already decided suggestion');
    undo.push(remember());redo=[];
    item.status=body.decision;
    if(body.decision==='ACCEPTED') data={...data,html:data.html.replace(item.before_html,item.after_html),text:data.text.replace(item.before_text,item.after_text)};
    data={...data,pending_count:data.pending_count-1,revision:'decision-'+(++decisions)};historyFlags();
  }
  return new Response(JSON.stringify(data),{status:200,headers:{'content-type':'application/json'}});
};
function App(){
 const [creator,setCreator]=React.useState(false);
 return <QueryClientProvider client={client}><button onClick={()=>{data={...data,can_suggest:false,can_resolve:true};setCreator(true);void client.invalidateQueries({queryKey:['text-suggestions']})}}>Return to creator</button>
 <TextSuggestions submissionId="post" allowEdit={!creator} creator={creator}/><section aria-label="Comments"><textarea aria-label="Leave a comment"/></section>
 </QueryClientProvider>;
}
createRoot(document.getElementById('root')).render(<App/>);
(async()=>{try{
 await until(()=>buttons('Edit text').length);
 check(!document.querySelector('[contenteditable=true]'),'Editor opened without Edit text');
 check(!buttons('Undo').length&&!buttons('Redo').length,'Reviewer saw creator history controls');
 buttons('Edit text')[0].click();await until(()=>document.querySelector('.tiptap'));
 const editor=document.querySelector('.tiptap');
 check(editor.querySelector('strong a'),'Opening Edit text lost the bold link');
 check(buttons('Save suggestion').length===1&&buttons('Save suggestion')[0].disabled,'Toolbar Save must wait for an edit');
 const replace=(find,value)=>{
   const walker=document.createTreeWalker(editor,NodeFilter.SHOW_TEXT);
   let node;while(node=walker.nextNode()){
     if(node.parentElement.closest('del'))continue;
     const offset=node.textContent.indexOf(find);if(offset<0)continue;
     const range=document.createRange();range.setStart(node,offset);range.setEnd(node,offset+find.length);
     const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
     editor.focus();document.execCommand('insertText',false,value);return;
   }throw Error('Text not found in editor: '+find);
 };
 replace('Old','New');await until(()=>document.querySelector('[aria-label="Suggested deletion"]'));
 replace('Next','Final');await until(()=>editor.querySelectorAll('[aria-label="Suggested deletion"]').length===2);
 check(editor.querySelectorAll('[aria-label="Suggested insertion"]').length>=2,'Missing live green insertions');
 check(buttons('Save suggestions').length===1,'Missing save-suggestions action');
 check(saves===0,'Changes were automatically saved without confirmation');
 check(!buttons('Save suggestion')[0].disabled,'Toolbar Save did not enable after typing');
 buttons('Save suggestion')[0].click();await until(()=>saves===1&&!document.querySelector('.tiptap'));
 check(document.querySelectorAll('[data-suggestion-card]').length===2,'Expected two saved suggestion cards');
 check(document.querySelector('strong a'),'Saved suggestion preview lost link formatting');
 check(document.querySelector('[aria-label="Leave a comment"]'),'Comments disappeared');
 document.querySelector('[data-suggestion-id="second"]').click();
 await until(()=>document.querySelector('[data-suggestion-card="second"]').className.includes('ring-2'));
 buttons('Return to creator')[0].click();await until(()=>buttons('Accept').length===2);
 await until(()=>buttons('Undo').length===1);check(buttons('Undo')[0].disabled,'Undo enabled before a decision');
 buttons('Accept')[0].click();await until(()=>decisions===1&&buttons('Reject').length===1);
 await until(()=>!buttons('Undo')[0].disabled);buttons('Undo')[0].click();
 await until(()=>buttons('Accept').length===2&&!buttons('Redo')[0].disabled);
 check(data.html===original,'Undo did not restore original rich text');
 buttons('Redo')[0].click();await until(()=>buttons('Accept').length===1&&!buttons('Undo')[0].disabled);
 check(buttons('Redo')[0].disabled,'Redo remained enabled after replay');
 check(data.html.includes('New')&&data.html.includes('Next'),'Accepting one change also accepted another');
 check(data.html.includes('<strong><a href="https://example.com/report">report</a></strong>'),'Acceptance lost original formatting');
 buttons('Reject')[0].click();await until(()=>decisions===2&&data.pending_count===0);
 check(data.html.includes('Next')&&!data.html.includes('Final'),'Rejecting did not keep the original passage');
 check(document.body.textContent.includes('Closed suggestions (2)'),'Resolved decisions are not visible');
 check(!document.querySelector('[data-suggestion-card]'),'Closed decisions remained in the open tab');
 buttons('Closed suggestions (2)')[0].dispatchEvent(new MouseEvent('mousedown',{bubbles:true,button:0}));
 await until(()=>document.querySelectorAll('[data-suggestion-card]').length===2);
 check(document.querySelector('[role="tab"][data-state="active"]').textContent==='Closed suggestions (2)','Closed tab did not activate');
 check(document.querySelector('[aria-label="Leave a comment"]'),'Accept/reject removed comments');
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
    assert.match(result.stdout, /SUGGESTIONS_UI_PASS/, result.stdout);
  } finally {
    assert.equal(resolve(dirname(fixture)), resolve(root, "tests"));
    assert.equal(resolve(dirname(output)), resolve(tmpdir()));
    assert.ok(basename(fixture).startsWith(".suggestions-ui-") && basename(output).startsWith("suggestions-ui-test-"));
    rmSync(fixture, { recursive: true, force: true });
    try { rmSync(output, { recursive: true, force: true, maxRetries: 3 }); } catch { /* Browser profile may briefly be locked. */ }
  }
});
