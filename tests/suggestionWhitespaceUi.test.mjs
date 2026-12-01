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

test("Replacement additions stay green and deleted blank lines do not become dashes", { skip: !browser, timeout: 60000 }, async () => {
  const fixture = mkdtempSync(join(root, "tests", ".suggestions-ui-"));
  const output = mkdtempSync(join(tmpdir(), "suggestions-ui-test-"));
  try {
    writeFileSync(join(fixture, "main.tsx"), String.raw`
import { Editor } from '@tiptap/core';
import StarterKit from '@tiptap/starter-kit';
import { SuggestionOperations, editorSuggestionGroups } from '../../src/lib/suggestionOperations';
import { SavedSuggestionDecorations, savedSuggestionKey } from '../../src/lib/savedSuggestionDecorations';
import { suggestionMarkup } from '../../src/lib/textSuggestionMarkup';
import '../../src/index.css';
const check=(ok,message)=>{if(!ok)throw Error(message)};
try{
 const html='<p>Original text.</p><p>&nbsp;</p><p><br></p><p>More text.</p>';
 const host=document.createElement('div');document.body.append(host);
 const editor=new Editor({element:host,extensions:[StarterKit,SuggestionOperations,SavedSuggestionDecorations],content:html,parseOptions:{preserveWhitespace:'full'}});
 editor.commands.selectAll();editor.commands.insertContent('New wording');
 const removal=host.querySelector('[aria-label="Suggested deletion"]');
 check(removal.querySelectorAll('p').length===4,'Live deletion lost paragraph spacing');
 check(!removal.classList.contains('line-through'),'Deletion wrapper strikes empty lines');
 check([...removal.querySelectorAll('.line-through')].every(el=>el.textContent.trim()),'Live blank line became a dash');
 check(removal.querySelector('.line-through').textContent==='Original text.','Real deletion lost its strike');
 check(host.querySelector('[aria-label="Suggested insertion"]').classList.contains('bg-emerald-100'),'Live replacement is not green');
 check(editorSuggestionGroups(editor.state)[0].after_text==='New wording','Replacement missing from save payload');
 const item={id:'replacement',start:0,end:html.length,before_html:html,after_html:'<p>New wording</p>',before_text:'Original text. More text.',after_text:'New wording',author_name:'Reviewer',status:'PENDING',applicable:true};
 const preview=document.createElement('div');preview.innerHTML=suggestionMarkup(html,[item],null);document.body.append(preview);
 check([...preview.querySelectorAll('.line-through')].every(el=>el.textContent.trim()),'Saved preview strikes blank whitespace');
 check(preview.querySelector('[aria-label="Suggested insertion by Reviewer"]').classList.contains('bg-emerald-100'),'Saved replacement is not green');
 check(preview.querySelectorAll('p').length===5,'Saved preview lost paragraph spacing');
 editor.destroy();
 const saved=new Editor({element:host,extensions:[StarterKit,SuggestionOperations,SavedSuggestionDecorations],content:html,parseOptions:{preserveWhitespace:'full'}});
 saved.view.dispatch(saved.state.tr.setMeta(savedSuggestionKey,{html,items:[item],selected:null,shown:null,onSelect:()=>undefined}));
 check([...host.querySelectorAll('[aria-label="Saved suggested deletion"]')].every(el=>el.textContent.trim()),'Reopened editor strikes empty whitespace');
 check(host.querySelector('[aria-label="Saved suggested insertion"]').classList.contains('bg-emerald-100'),'Reopened replacement is not green');
 saved.destroy();document.body.innerHTML='<pre>SUGGESTIONS_UI_PASS</pre>';
}catch(error){document.body.innerHTML='';const pre=document.createElement('pre');pre.textContent='SUGGESTIONS_UI_FAIL:'+error.stack;document.body.append(pre)}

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
