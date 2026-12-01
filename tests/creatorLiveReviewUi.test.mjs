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

test("creator edits and decides live suggestions while media and later steps stay locked", { skip: !browser, timeout: 60000 }, async () => {
  const fixture = mkdtempSync(join(root, "tests", ".caption-ui-"));
  const output = mkdtempSync(join(tmpdir(), "caption-ui-test-"));
  try {
    writeFileSync(join(fixture, "main.tsx"), String.raw`
import React from 'react';
import { createRoot } from 'react-dom/client';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import InReviewCreatorWorkspace from '../../src/components/submissions/InReviewCreatorWorkspace';
import TextSuggestions from '../../src/components/submissions/TextSuggestions';
import { useLiveCreatorTextSnapshot } from '../../src/hooks/useLiveCreatorTextSnapshot';
const client=new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});
const original='<p>Original <strong><a href="https://example.com">link</a></strong>.</p><p>Second paragraph.</p>';
const first={id:'first',start:3,end:11,before_html:'Original',after_html:'Improved',before_text:'Original',after_text:'Improved',formatting:false,applicable:true,revision:'base',author_id:'reviewer',author_name:'Reviewer',created_at:'2026-11-30T16:00:00Z',status:'PENDING',version:1,platform:null,replies:[]};
const second={...first,id:'second',start:original.indexOf('Second'),end:original.indexOf('Second')+6,before_html:'Second',after_html:'Next',before_text:'Second',after_text:'Next'};
let data={text:'Original link.\n\nSecond paragraph.',html:original,revision:'base',platform:null,platforms:['FACEBOOK'],can_edit_text:true,can_suggest:false,can_resolve:true,can_reply:true,editing:null,pending_count:2,suggestions:[first,second]};
let saves=0,decisions=0;
const check=(ok,message)=>{if(!ok)throw Error(message)};
const until=async(predicate)=>{for(let i=0;i<300;i++){if(predicate())return;await new Promise(r=>setTimeout(r,20))}throw Error('Timed out: '+predicate)};
const button=(root,label)=>[...root.querySelectorAll('button')].find(b=>b.textContent.trim()===label);
const reply=()=>new Response(JSON.stringify(data),{status:200,headers:{'content-type':'application/json'}});
window.fetch=async(input,init={})=>{
 const url=String(input),body=init.body?JSON.parse(init.body):null;
 if(url.includes('/comments'))return new Response('[]',{status:200,headers:{'content-type':'application/json'}});
 if(url.endsWith('/text-edit-session')) data={...data,editing:body.action==='release'?null:{owner_id:'owner',owner_name:'Creator',expires_at:'2099-01-01T00:00:00Z'}};
 else if(url.endsWith('/review-text')){
   check(init.method==='PUT'&&body.revision===data.revision&&body.edit_session,'Missing safe save revision/session');
   check(!('files' in body)&&!('status' in body)&&!('title' in body),'Creator text save included locked fields');
   data={...data,text:body.text,html:body.html,revision:'saved-'+(++saves),editing:null};
   data.suggestions=data.suggestions.map(item=>({...item,revision:data.revision}));
 }else if(init.method==='PATCH'){
   const id=url.split('/').pop(),item=data.suggestions.find(s=>s.id===id);
   check(body.revision===data.revision,'Decision used stale text');
   if(body.decision==='ACCEPTED'){data.html=data.html.replace(item.before_html,item.after_html);data.text=data.text.replace(item.before_text,item.after_text)}
   item.status=body.decision;data={...data,pending_count:data.pending_count-1,revision:'decision-'+(++decisions)};
   data.suggestions=data.suggestions.map(item=>({...item,revision:data.revision}));
 }else check(url.endsWith('/text-suggestions'),'Unexpected API: '+url);
 return reply();
};
const post={id:'post',reference_code:'SUB-1',title:'Review post',status:'IN_REVIEW',content_type:'TEXT_POST',caption_text:data.text,caption_html:original,files:[],current_version:1,platforms:['FACEBOOK'],brand_codes:['ZENA'],audiences:['GENERAL'],region:'Global',rule_sets:['Public Company Disclosure'],source_links:['https://example.com/source'],approval_needed_by:'2099-01-01T22:00:00Z'};
let released=0;
function SnapshotProbe(){const [snapshot,setSnapshot]=React.useState({...post,caption_text:'Live text'});const [text,setText]=React.useState('');const [,setPlatforms]=React.useState({});const html=React.useRef(null);const onReleased=React.useCallback(()=>{released++},[]);
 useLiveCreatorTextSnapshot(snapshot,html,setText,setPlatforms,onReleased);
 return <div id="snapshot"><span>{text}</span><button onClick={()=>setSnapshot({...snapshot,status:'CHANGES_REQUESTED',caption_text:'Final reviewed text',caption_html:'<p>Final reviewed text</p>'})}>Release review</button><button onClick={()=>setText('Own new draft')}>Type new draft</button><button onClick={()=>setSnapshot({...snapshot,updated_at:'later'})}>Refresh returned post</button></div>}
function App(){const [image,setImage]=React.useState(false);return <MemoryRouter><QueryClientProvider client={client}>
<SnapshotProbe/><button onClick={()=>setImage(true)}>Show image post</button><div id="creator"><InReviewCreatorWorkspace post={{...post,content_type:image?'IMAGE':'TEXT_POST',files:image?[{id:'photo',kind:'MAIN',mime_type:'image/png',url:'data:image/png;base64,',original_name:'photo.png'},{id:'photo2',kind:'MAIN',mime_type:'image/png',url:'data:image/png;base64,',original_name:'photo2.png'},{id:'video',kind:'MAIN',mime_type:'video/mp4',url:'data:video/mp4;base64,',original_name:'video.mp4'}]:[]}}/></div>
<div id="reviewer"><TextSuggestions submissionId="post" allowEdit={false} creator={false} commentsPlacement="panel"/></div>
</QueryClientProvider></MemoryRouter>}
createRoot(document.getElementById('root')).render(<App/>);
(async()=>{try{
 await until(()=>document.getElementById('creator'));
 const creator=document.getElementById('creator'),reviewer=document.getElementById('reviewer');
 await until(()=>button(creator,'Edit text')&&creator.querySelectorAll('[data-suggestion-card]').length===2);
 check(![...reviewer.querySelectorAll('button')].some(b=>['Accept','Reject','Edit text'].includes(b.textContent.trim())),'Reviewer gained creator controls');
 const nav=()=>[...creator.querySelectorAll('nav[aria-label="Steps"] button')];
 const detailsButton=()=>nav().find(b=>b.textContent.includes('Make the changes'));
 detailsButton().click();await until(()=>creator.querySelector('[aria-label="Post details (read only)"]'));
 const details=creator.querySelector('[aria-label="Post details (read only)"]');
 check(details.textContent.includes('Review post')&&details.textContent.includes('Public Company Disclosure')&&details.textContent.includes('Global'),'Saved details missing');
 check(details.querySelector('a[href="https://example.com/source"]'),'Supporting source missing');
 check(!details.querySelector('input,textarea,select,[contenteditable="true"]'),'Read-only details expose editing controls');
 check(!details.querySelector('button'),'Read-only text details expose mutation actions');
 nav().filter(b=>b.getAttribute('aria-disabled')==='true').forEach(b=>b.click());
 check(detailsButton().getAttribute('aria-current')==='step','Locked analysis/publish navigated away from details');
 nav().find(b=>b.textContent.includes('Check the suggestions')).click();await until(()=>!creator.querySelector('[aria-label="Post details (read only)"]'));
 check(saves===0&&decisions===0,'Viewing details changed the post');
 const locked=[...creator.querySelectorAll('nav[aria-label="Steps"] button')].filter(b=>b.getAttribute('aria-disabled')==='true');
 check(locked.length===2,'Text post later steps were not locked');
 locked.forEach(b=>b.click());check(button(creator,'Edit text'),'Locked step navigated away from suggestions');
 button(creator,'Edit text').click();await until(()=>creator.querySelector('[contenteditable="true"]'));
 let editor=creator.querySelector('[contenteditable="true"]');
 check(editor.querySelector('strong a'),'Creator editor lost bold/link formatting');
 check(button(creator,'Accept').disabled,'Accept allowed during active editing lease');
 const range=document.createRange();range.selectNodeContents(editor.querySelectorAll('p')[1]);
 window.getSelection().removeAllRanges();window.getSelection().addRange(range);editor.focus();document.execCommand('insertText',false,'Updated paragraph.');
 await until(()=>!button(creator,'Save text').disabled);
 button(creator,'Save text').click();await until(()=>saves===1&&!creator.querySelector('[contenteditable="true"]'));
 check(reviewer.textContent.includes('Updated paragraph.'),'Reviewer did not receive saved creator text');
 check(new DOMParser().parseFromString(data.html,'text/html').querySelector('strong a')?.textContent==='link','Save lost rich formatting');
 button(creator,'Accept').click();await until(()=>decisions===1);
 button(creator,'Reject').click();await until(()=>decisions===2&&data.pending_count===0);
 check(data.text.includes('Improved')&&data.text.includes('Updated paragraph.'),'Accept/reject overwrote independent creator edits');
 button(creator,'Edit text').click();await until(()=>creator.querySelector('[contenteditable="true"]'));
 editor=creator.querySelector('[contenteditable="true"]');editor.focus();document.execCommand('insertText',false,'unsaved');
 const draft=editor.textContent;
 data={...data,revision:'external',html:data.html.replace('Improved','Latest'),text:data.text.replace('Improved','Latest')};
 await client.invalidateQueries({queryKey:['text-suggestions','post']});
 await until(()=>creator.textContent.includes('The text changed while you were editing.'));
 check(button(creator,'Save text').disabled&&editor.textContent===draft,'Stale refresh overwrote or allowed saving a draft');
 button(creator,'Cancel').click();await until(()=>!creator.querySelector('[contenteditable="true"]'));
 check(saves===1,'Cancel saved stale text');
 const probe=document.getElementById('snapshot');button(probe,'Release review').click();await until(()=>released===1&&probe.textContent.includes('Final reviewed text'));
 button(probe,'Type new draft').click();await until(()=>probe.textContent.includes('Own new draft'));
 button(probe,'Refresh returned post').click();await new Promise(r=>setTimeout(r,50));
 check(released===1&&probe.textContent.includes('Own new draft'),'Review handoff refreshed repeatedly or overwrote a new creator draft');
 button(document,'Show image post').click();await until(()=>creator.querySelector('img'));
 check(!creator.querySelector('input[type="file"]')&&!creator.textContent.includes('Replace image'),'Media replacement exposed during review');
 check([...creator.querySelectorAll('nav[aria-label="Steps"] button')].filter(b=>b.getAttribute('aria-disabled')==='true').length===3,'Image post sentiment/publish steps were not locked');
 detailsButton().click();await until(()=>creator.querySelector('[aria-label="Post details (read only)"] video'));
 const mediaDetails=creator.querySelector('[aria-label="Post details (read only)"]');
 check(mediaDetails.querySelectorAll('img').length===2&&mediaDetails.querySelector('video[controls]'),'Read-only media previews missing');
 check(!mediaDetails.querySelector('input,textarea,select,[contenteditable="true"],button'),'Media details expose editing/removal controls');
 check(nav().filter(b=>b.getAttribute('aria-disabled')==='true').length===3,'Media details unlocked later steps');
 document.body.innerHTML='<pre>CAPTION_UI_PASS</pre>';
}catch(error){document.body.innerHTML='';const pre=document.createElement('pre');pre.textContent='CAPTION_UI_FAIL:'+error.stack;document.body.append(pre)}})();
`);
    writeFileSync(join(fixture, "auth.ts"), 'export const useAuth=()=>({user:{id:"owner",full_name:"Creator"},creatorView:true,hasPermission:()=>false});');
    await build({ configFile: false, root, logLevel: "silent", plugins: [react()], define: { "process.env.NODE_ENV": JSON.stringify("production") }, resolve: { alias: { "@/lib/AuthContext": join(fixture, "auth.ts"), "@": join(root, "src") } },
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
