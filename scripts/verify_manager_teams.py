"""Browser regression for manager teams, access previews and independent creators."""
import json
from pathlib import Path
import subprocess

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
BUNDLE = r"""
import { build } from 'vite';
import ts from 'typescript';
import fs from 'node:fs';
import path from 'node:path';
const root=process.cwd(),entry=path.join(root,'__manager_teams_test__.js');
const mocks={
 '@/lib/AuthContext':`export function useAuth(){return {user:{is_super_admin:true},hasRole:()=>false,hasPermission:()=>true}}`,
 'sonner':`export const toast={success(){},error(message){window.errors.push(message)}}`,
 '@/services/managerTeamService':`
 const current=()=>{const value=structuredClone(window.teamData);value.reviewers.forEach(r=>r.brand_codes=value.managers.find(m=>m.id===r.manager_id)?.brand_codes??[]);return value};
 const access=id=>{const data=current(),m=data.managers.find(p=>p.id===id),r=data.reviewers.find(p=>p.id===id),manager=data.managers.find(p=>p.id===r?.manager_id);return {kind:m?'MANAGER':r?'REVIEWER':'CREATOR',brand_codes:m?.brand_codes??r?.brand_codes??window.creatorBrands,brands:data.brands,all_brands:false,manager_id:r?.manager_id??null,manager_name:manager?.name??null}};
 export const managerTeamService={list:async()=>current(),brands:async(id)=>access(id),saveBrands:async(id,codes)=>{const m=window.teamData.managers.find(p=>p.id===id);if(m)m.brand_codes=codes;else window.creatorBrands=codes;return access(id)},move:async(move)=>{const r=window.teamData.reviewers.find(p=>p.id===move.reviewer.id);if(r.manager_id!==move.reviewer.manager_id)throw Error('Stale manager');window.moves.push({reviewer_id:r.id,manager_id:move.manager?.id??null,expected_manager_id:r.manager_id});r.manager_id=move.manager?.id??null;return{saved:true}}};`,
};
const fixture=`import React from 'react';import{createRoot}from'react-dom/client';import{QueryClient,QueryClientProvider}from'@tanstack/react-query';
import ManagerTeams from '@/pages/Configurations/managerTeams/ManagerTeams';
import UserBrandAccess from '@/pages/Configurations/managerTeams/UserBrandAccess';
window.moves=[];window.errors=[];window.creatorBrands=['A'];window.teamData={managers:[{id:'m1',name:'Manager A',email:'a@example.test',brand_codes:['A']},{id:'m2',name:'Manager B',email:'b@example.test',brand_codes:['B']}],reviewers:[{id:'r1',name:'Riley',email:'r@example.test',manager_id:'m1',brand_codes:['A']},{id:'r2',name:'Sam',email:'s@example.test',manager_id:null,brand_codes:[]}],brands:[{code:'A',name:'Brand A'},{code:'B',name:'Brand B'}],creator_count:1};
const client=new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});
function App(){const[mode,setMode]=React.useState('teams');return React.createElement(QueryClientProvider,{client},React.createElement('main',null,React.createElement('nav',null,['teams','reviewer','creator'].map(value=>React.createElement('button',{key:value,onClick:()=>setMode(value)},value))),mode==='teams'?React.createElement(ManagerTeams):React.createElement(UserBrandAccess,{key:mode,userId:mode==='reviewer'?'r1':'c1'})))}
createRoot(document.getElementById('app')).render(React.createElement(App));`;
const result=await build({configFile:false,root,logLevel:'silent',define:{'process.env.NODE_ENV':JSON.stringify('production')},plugins:[{
 name:'manager-teams-fixture',enforce:'pre',resolveId(source){if(source===entry||source in mocks)return '\0'+source;if(source.startsWith('@/')){const base=path.join(root,'src',source.slice(2));return['','.tsx','.ts','/index.tsx','/index.ts'].map(ext=>base+ext).find(p=>fs.existsSync(p)&&fs.statSync(p).isFile())}},
 load(id){if(id==='\0'+entry)return fixture;if(id.startsWith('\0')&&id.slice(1) in mocks)return mocks[id.slice(1)]},
 transform(source,id){if(id.startsWith(path.join(root,'src'))&&/\.tsx?$/.test(id))return{code:ts.transpileModule(source,{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText,map:null}}
}],build:{write:false,minify:false,lib:{entry,formats:['iife'],name:'ManagerTeamsFixture'}}});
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
    page = browser.new_page(viewport={'width': 1440, 'height': 1100})
    failures = []
    page.on('pageerror', lambda error: failures.append(str(error)))
    page.set_content('<html class="dark"><body style="padding:24px"><div id="app"></div></body></html>')
    page.add_style_tag(path=str(next((ROOT / 'dist/assets').glob('index-*.css'))))
    page.add_script_tag(content=code)
    page.get_by_label('Manager for Riley').wait_for()
    page.get_by_label('Manager for Riley').select_option('m2')
    dialog = page.get_by_role('dialog')
    dialog.get_by_text('Gains access:', exact=False).wait_for()
    assert 'Brand B' in dialog.inner_text() and 'Brand A' in dialog.inner_text()
    assert page.evaluate('moves.length') == 0, 'Selecting a manager saved before confirmation'
    dialog.get_by_role('button', name='Cancel', exact=True).click()
    assert page.get_by_label('Manager for Riley').input_value() == 'm1'
    page.get_by_label('Manager for Riley').select_option('m2')
    page.get_by_role('button', name='Confirm move', exact=True).click()
    page.locator('[data-team-id="m2"] [data-reviewer-id="r1"]').wait_for()
    assert page.evaluate('moves[0].expected_manager_id') == 'm1'
    page.locator('[data-reviewer-id="r1"]').drag_to(page.locator('[data-team-id="unassigned"]'))
    page.get_by_role('dialog').get_by_text('Loses access:', exact=False).wait_for()
    page.get_by_role('button', name='Confirm move', exact=True).click()
    page.locator('[data-team-id="unassigned"] [data-reviewer-id="r1"]').wait_for()
    page.get_by_label('Manager for Riley').select_option('m2')
    page.get_by_role('button', name='Confirm move', exact=True).click()
    page.locator('[data-team-id="m2"] [data-reviewer-id="r1"]').wait_for()
    page.locator('[data-team-id="m2"]').get_by_role('button', name='Edit brands', exact=True).click()
    dialog = page.get_by_role('dialog')
    dialog.get_by_role('button', name='Brand A', exact=True).click()
    dialog.get_by_role('button', name='Save brands', exact=True).click()
    page.wait_for_function("teamData.managers.find(m=>m.id==='m2').brand_codes.length===2")
    page.keyboard.press('Escape')
    page.get_by_label('Search teams').fill('Riley')
    assert page.get_by_label('Manager for Sam').count() == 0
    page.get_by_label('Search teams').fill('')
    page.get_by_text('Creators stay independent', exact=True).wait_for()
    page.screenshot(path=str(ROOT / '.data/manager-teams-desktop.png'), full_page=True)
    page.set_viewport_size({'width': 390, 'height': 844})
    assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), 'Mobile layout overflows horizontally'
    page.screenshot(path=str(ROOT / '.data/manager-teams-mobile.png'), full_page=True)
    page.get_by_role('button', name='reviewer', exact=True).click()
    page.get_by_text('Inherited brand access', exact=True).wait_for()
    assert page.get_by_role('button', name='Brand A', exact=True).is_disabled()
    assert page.get_by_role('button', name='Save brands', exact=True).count() == 0
    page.get_by_role('button', name='creator', exact=True).click()
    page.get_by_text('Creators have independent brand access.', exact=False).wait_for()
    assert page.get_by_role('button', name='Brand A', exact=True).is_enabled()
    assert page.evaluate('creatorBrands') == ['A'], 'Team changes modified creator access'
    assert page.evaluate('errors') == []
    assert failures == [], failures
    browser.close()
print('Manager teams browser checks passed: confirmation, cancellation, drag/drop, dropdown, live brands, search, mobile layout, reviewer inheritance and independent creators.')
