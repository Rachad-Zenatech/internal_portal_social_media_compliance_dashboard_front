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
import ReviewerPicker from '@/components/submissions/ReviewerPicker';
import { routingSelection } from '@/lib/brandReviewRouting';
const person=(id,name)=>({id,name,email:id+'@example.test',kind:'REVIEWER',is_super_admin:false});
const teams=[[{manager:person('manager-z','ZenaTech Manager'),reviewers:[person('reviewer-z','Team Reviewer')]}],[{manager:person('manager-d','Drone Manager'),reviewers:[person('reviewer-d','Drone Reviewer')]}],[]];
window.routingSelection=routingSelection;window.teams=teams;
function App(){const [brand,setBrand]=React.useState(0);const [picks,setPicks]=React.useState([]);const groups=teams[brand];const selected=routingSelection(groups,picks);return React.createElement('main',null,
React.createElement('button',{onClick:()=>setBrand(value=>(value+1)%teams.length)},'Change brand'),
React.createElement(ReviewerPicker,{groups,selected,locked:[],onChange:setPicks,status:{isLoading:false,isError:false},brandCount:1,error:false}),
React.createElement('output',{id:'selected'},JSON.stringify(selected)));}
createRoot(document.getElementById('app')).render(React.createElement(App));`;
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
    page.set_content('<style>body{font:18px Arial;padding:40px}button,input{font:16px Arial;margin:8px}section{border:1px solid gray;padding:16px}</style><div id="app"></div>')
    page.add_script_tag(content=code)
    page.get_by_text('ZenaTech Manager', exact=True).wait_for()
    assert json.loads(page.locator('#selected').inner_text()) == ['manager-z']
    assert page.get_by_label('Remove ZenaTech Manager').count() == 0
    page.get_by_text('Select reviewers', exact=True).click()
    page.get_by_role('button', name='Team Reviewer', exact=True).click()
    page.keyboard.press('Escape')
    assert json.loads(page.locator('#selected').inner_text()) == ['manager-z', 'reviewer-z']
    page.get_by_label('Remove Team Reviewer').click()
    assert json.loads(page.locator('#selected').inner_text()) == ['manager-z']
    page.get_by_text('Select reviewers', exact=True).click()
    page.get_by_role('button', name='Team Reviewer', exact=True).click()
    page.keyboard.press('Escape')
    page.get_by_role('button', name='Change brand', exact=True).click()
    page.get_by_text('Drone Manager', exact=True).wait_for()
    assert json.loads(page.locator('#selected').inner_text()) == ['manager-d'], 'Previous brand routing leaked into the new brand'
    page.get_by_text('Select reviewers', exact=True).click()
    assert page.get_by_role('button', name='Team Reviewer', exact=True).count() == 0
    page.get_by_role('button', name='Drone Reviewer', exact=True).wait_for()
    page.keyboard.press('Escape')
    assert page.evaluate("routingSelection(teams[0], ['outsider', 'reviewer-z'])") == ['manager-z', 'reviewer-z']
    assert page.evaluate("routingSelection(teams[0], [], ['old-reviewer'], true)") == ['old-reviewer']
    page.get_by_role('button', name='Change brand', exact=True).click()
    page.get_by_role('alert').wait_for()
    assert 'No active Content Manager' in page.get_by_role('alert').inner_text()
    assert json.loads(page.locator('#selected').inner_text()) == []
    browser.close()
print('Brand routing browser regression passed: automatic manager, team dropdown, removing optional reviewers, brand changes, locked assignments, and missing-manager message.')
