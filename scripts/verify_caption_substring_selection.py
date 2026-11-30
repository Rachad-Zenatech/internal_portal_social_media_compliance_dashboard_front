import json
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BUNDLE = r"""
import { build } from 'vite';
import ts from 'typescript';
import fs from 'node:fs';
import path from 'node:path';
const root = process.cwd();
const entry = path.join(root, '__caption_selection_test__.js');
const mocks = {
  '@/hooks/useReview': `const add = {isPending:false, mutateAsync:async(data)=>{window.savedNote=data;return{id:'saved'}}}; export function useReviewComments(){return {add}}`,
  'sonner': `export const toast={success(){}};`,
};
const fixture = `import React from 'react';import{createRoot}from'react-dom/client';
import ReviewerTextNotes from '@/components/compliance/screener/ReviewerTextNotes';
import MarkedReviewerCaption from '@/components/compliance/screener/MarkedReviewerCaption';
window.generalCommentClicks=0;
function App(){ const [tick,setTick]=React.useState(0);React.useEffect(()=>{const timer=setInterval(()=>setTick(v=>v+1),100);return()=>clearInterval(timer)},[]);return React.createElement(ReviewerTextNotes,{submissionId:'post',canComment:true,textOnly:true,onSaved:()=>{}},
React.createElement(MarkedReviewerCaption,{text:'abcd',html:'abcd',terms:[],picked:null,onFlag:()=>{},onComment:()=>window.generalCommentClicks++}));}createRoot(document.getElementById('app')).render(React.createElement(App));`;
const result = await build({configFile:false,root,logLevel:'silent',define:{'process.env.NODE_ENV':JSON.stringify('production')},plugins:[{
  name:'caption-selection-fixture',enforce:'pre',
  resolveId(source){
    if(source===entry || source in mocks)return '\0'+source;
    if(source.startsWith('@/')){
      const base=path.join(root,'src',source.slice(2));
      return ['', '.tsx', '.ts', '/index.tsx', '/index.ts'].map(ext=>base+ext).find(p=>fs.existsSync(p)&&fs.statSync(p).isFile());
    }
  },
  load(id){if(id==='\0'+entry)return fixture;if(id.startsWith('\0') && id.slice(1) in mocks)return mocks[id.slice(1)]},
  transform(source,id){if(id.startsWith(path.join(root,'src'))&&/\.tsx?$/.test(id))return{code:ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText,map:null}}
}],build:{write:false,minify:false,lib:{entry,formats:['iife'],name:'CaptionSelectionFixture'}}});
console.log(JSON.stringify((Array.isArray(result)?result[0]:result).output.find(item=>item.type==='chunk').code));
"""
code = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', BUNDLE], cwd=ROOT, encoding='utf-8'))
with sync_playwright() as runtime:
    try:
        browser = runtime.chromium.launch(headless=True)
    except Exception as error:
        if "Executable doesn't exist" not in str(error):
            raise
        browser = runtime.chromium.launch(headless=True, channel='msedge')
    page = browser.new_page(viewport={'width': 1100, 'height': 700})
    page.set_content('<style>body{font:24px Arial;padding:60px}button,textarea{font:18px Arial;margin:12px}</style><div id="app"></div>')
    page.add_script_tag(content=code)
    page.locator('#review-caption-post').wait_for()
    for backwards in (False, True):
        bounds = page.evaluate('''() => {
            const root=document.getElementById('review-caption-post');
            const node=document.createTreeWalker(root,NodeFilter.SHOW_TEXT).nextNode();
            const range=document.createRange();range.setStart(node,1);range.setEnd(node,3);
            const rect=range.getBoundingClientRect();return {start:rect.left+0.5,end:rect.right-0.5,y:rect.top+rect.height/2};
        }''')
        begin, end = (bounds['end'], bounds['start']) if backwards else (bounds['start'], bounds['end'])
        page.mouse.move(begin, bounds['y'])
        page.mouse.down()
        page.wait_for_timeout(200)
        page.mouse.move(end, bounds['y'], steps=12)
        page.mouse.up()
        page.wait_for_timeout(500)
        assert page.evaluate('window.getSelection().toString()') == 'bc', 'Selecting one word expanded the native selection'
        assert page.evaluate('window.generalCommentClicks') == 0, 'Selecting text triggered general comment navigation'
        assert page.evaluate("CSS.highlights.has('draft-caption-comment')") is False, 'Draft rendering interfered before composing'
        page.get_by_role('button', name='Comment on selected text').click()
        assert page.locator('blockquote').inner_text() == 'bc'
        page.get_by_label('Reviewer note').fill('Change only this word.')
        assert page.evaluate("Array.from(CSS.highlights.get('draft-caption-comment'))[0].toString()") == 'bc'
        if backwards:
            page.get_by_role('button', name='Cancel', exact=True).click()
        else:
            page.get_by_role('button', name='Save text note', exact=True).click()
            assert page.evaluate('window.savedNote.body') == 'Caption excerpt:\n> bc\n\nChange only this word.'
        page.wait_for_timeout(100)
        assert page.evaluate("CSS.highlights.has('draft-caption-comment')") is False
    browser.close()
print('SUB-1226 substring regression passed: selecting bc within abcd while the parent refreshes, forward/backward dragging, exact saved excerpt, and cancellation.')
