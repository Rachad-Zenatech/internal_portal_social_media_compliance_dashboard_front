import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync, readdirSync, existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { spawn } from "node:child_process";
import { build } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const root = fileURLToPath(new URL("../", import.meta.url));
const browser = [process.env.CAPTION_TEST_BROWSER, "C:/Program Files/Google/Chrome/Application/chrome.exe",
  "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe", "/usr/bin/chromium"].find(path => path && existsSync(path));

test("Backspace keeps deletion overlays separate from editable text", { skip: !browser, timeout: 60000 }, async () => {
  const fixture = mkdtempSync(join(root, "tests", ".suggestions-ui-"));
  const output = mkdtempSync(join(tmpdir(), "suggestions-ui-test-"));
  try {
    writeFileSync(join(fixture, "main.tsx"), String.raw`
import React from 'react';
import { createRoot } from 'react-dom/client';
import SuggestingTextEditor from '../../src/components/compliance/screener/SuggestingTextEditor';
import { editorSuggestionGroups } from '../../src/lib/suggestionOperations';
const html='<p>First paragraph with a lot of text.</p><p>Second paragraph with more text.</p><p>Third paragraph.</p>';
const saved=[],onSelect=()=>undefined;
function App(){const [value,setValue]=React.useState({text:'',html});const [version,setVersion]=React.useState(0);window.reset=()=>{setValue({text:'',html});setVersion(v=>v+1)};window.latestValue=value;return <SuggestingTextEditor key={version} value={value} onChange={setValue} disabled={false} saved={saved} onSelect={onSelect}/>}
createRoot(document.getElementById('root')).render(<App/>);
window.snapshot=()=>{const dom=document.querySelector('.tiptap'),view=dom.editor.view;return {text:view.state.doc.textContent,groups:editorSuggestionGroups(view.state),deletions:[...dom.querySelectorAll('[aria-label="Suggested deletion"]')].map(e=>e.textContent),html:dom.innerHTML}};
window.selectAll=()=>{const dom=document.querySelector('.tiptap');dom.focus();const range=document.createRange();range.selectNodeContents(dom);window.getSelection().removeAllRanges();window.getSelection().addRange(range)};

`);
    await build({ configFile: false, root, logLevel: "silent", plugins: [react(), tailwindcss()], define: { "process.env.NODE_ENV": JSON.stringify("production") },
      resolve: { alias: { "@": join(root, "src") } }, build: { outDir: join(output, "bundle"), emptyOutDir: true, minify: false,
        lib: { entry: join(fixture, "main.tsx"), name: "SuggestionsUiTest", formats: ["iife"], fileName: () => "fixture.js" } } });
    writeFileSync(join(output, "index.html"), '<!doctype html><meta charset="utf-8">' + readdirSync(join(output, "bundle")).filter(name=>name.endsWith(".css")).map(name=>'<link rel="stylesheet" href="bundle/'+name+'">').join("") + '<div id="root"></div><script>window.onerror=(message)=>{document.body.textContent="SUGGESTIONS_SCRIPT_FAIL:"+message};</script><script src="bundle/fixture.js"></script>');
    mkdirSync(join(output, "profile"));
    const chrome = spawn(browser, ['--headless=new','--disable-gpu','--no-first-run','--disable-extensions','--disable-background-networking',
      '--remote-debugging-port=0','--user-data-dir='+join(output,'profile'),'about:blank'], {windowsHide:true,stdio:'ignore'});
    let socket;
    try {
      const wait=ms=>new Promise(r=>setTimeout(r,ms));
      const portFile=join(output,'profile','DevToolsActivePort');
      let port;
      for(let i=0;i<200&&!port;i++){
        try { if(existsSync(portFile))port=readFileSync(portFile,'utf8').split('\n')[0].trim(); }
        catch(error){ if(error.code!=='EBUSY'&&error.code!=='ENOENT')throw error; }
        if(!port)await wait(25);
      }
      assert.ok(port,'Chrome did not expose its debugging port');
      const targets=await (await fetch('http://127.0.0.1:'+port+'/json')).json();
      socket=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
      await new Promise(r=>socket.addEventListener('open',r,{once:true}));
      let next=0;const pending=new Map();
      socket.addEventListener('message',event=>{const data=JSON.parse(event.data);if(data.id){const item=pending.get(data.id);pending.delete(data.id);data.error?item.reject(Error(JSON.stringify(data.error))):item.resolve(data.result)}});
      const call=(method,params={})=>new Promise((resolve,reject)=>{const id=++next;pending.set(id,{resolve,reject});socket.send(JSON.stringify({id,method,params}))});
      const evaluate=async expression=>{const result=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(result.exceptionDetails)throw Error(JSON.stringify(result.exceptionDetails));return result.result.value};
      const key=async(key,code,windowsVirtualKeyCode)=>{await call('Input.dispatchKeyEvent',{type:'keyDown',key,code,windowsVirtualKeyCode});await call('Input.dispatchKeyEvent',{type:'keyUp',key,code,windowsVirtualKeyCode});await wait(50)};
      await call('Page.navigate',{url:pathToFileURL(join(output,'index.html')).href});
      for(let i=0;i<200;i++){if(await evaluate('!!document.querySelector(".tiptap")'))break;await wait(25)}
      assert.equal(await evaluate('!!document.querySelector(".tiptap")'),true,await evaluate('document.body.innerHTML'));
      await evaluate('window.selectAll()');
      await call('Input.insertText',{text:'ab'});await wait(50);
      for(let i=0;i<5;i++){
        await key('Backspace','Backspace',8);
        let current=await evaluate('window.snapshot()');
        assert.equal(current.text,'a',JSON.stringify(current));
        assert.equal(current.groups.length,1,JSON.stringify(current));
        assert.equal(current.deletions.length,1,JSON.stringify(current));
        await call('Input.insertText',{text:'b'});await wait(50);
      }
      await key('Backspace','Backspace',8);await key('Backspace','Backspace',8);
      await key('Backspace','Backspace',8);
      const empty=await evaluate('window.snapshot()');
      assert.equal(empty.text,'',JSON.stringify(empty));
      assert.equal(empty.deletions.length,1,JSON.stringify(empty));
      await call('Input.insertText',{text:' '});await wait(50);
      const space=await evaluate('window.snapshot()');
      assert.equal(space.text,' ',JSON.stringify(space));
      assert.equal(space.deletions.length,1,JSON.stringify(space));
      for(const [content,target] of [['<p>abc</p><p>def</p>','def'],['<ul><li><p>abc</p></li><li><p>def</p></li></ul>','def'],['<ul><li><p>abc</p></li><li><p>def</p></li></ul>','abc']]){
        await evaluate('document.querySelector(".tiptap").editor.commands.setContent('+JSON.stringify(content)+',true)');
        await evaluate('(()=>{const editor=document.querySelector(".tiptap").editor;let position;editor.state.doc.descendants((node,pos)=>{if(node.isTextblock&&node.textContent===' + JSON.stringify(target) + ')position=pos+1});editor.commands.setTextSelection(position);editor.commands.focus()})()');
        await key('Backspace','Backspace',8);
        const joined=await evaluate('window.snapshot()');
        assert.equal(joined.groups.length,1,JSON.stringify(joined));
        assert.equal(joined.deletions.length,1,JSON.stringify(joined));
        assert.equal((await evaluate('window.latestValue.groups')).length,1,'Save payload duplicated the deletion');
        await key(' ','Space',32);
        assert.equal((await evaluate('window.snapshot()')).deletions.length,1,'Space changed the number of redlines');
        await evaluate('document.querySelector(".tiptap").editor.commands.undo()');
        await evaluate('document.querySelector(".tiptap").editor.commands.redo()');
        assert.equal((await evaluate('window.snapshot()')).deletions.length,1,'Undo/redo duplicated redlines');
      }

      await evaluate('window.reset()');await wait(100);
      await evaluate('(()=>{const editor=document.querySelector(".tiptap").editor;editor.commands.focus();editor.commands.setTextSelection(6)})()');
      await key('Backspace','Backspace',8);
      await evaluate('(()=>{const editor=document.querySelector(".tiptap").editor;editor.commands.setTextSelection(editor.state.doc.content.size-2)})()');
      await key('Backspace','Backspace',8);
      const separate=await evaluate('window.snapshot()');
      assert.equal(separate.groups.length,2,'Separate edits were merged: '+JSON.stringify(separate));
      assert.equal(separate.deletions.length,2,JSON.stringify(separate));
      assert.equal(separate.groups.every(g=>g.before_text.length===1),true,JSON.stringify(separate));

    } finally {socket?.close();chrome.kill();}

  } finally {
    assert.equal(resolve(dirname(fixture)), resolve(root, "tests"));
    assert.equal(resolve(dirname(output)), resolve(tmpdir()));
    assert.ok(basename(fixture).startsWith(".suggestions-ui-") && basename(output).startsWith("suggestions-ui-test-"));
    rmSync(fixture, { recursive: true, force: true });
    try { rmSync(output, { recursive: true, force: true, maxRetries: 3 }); } catch { /* Browser profile may briefly be locked. */ }
  }
});
