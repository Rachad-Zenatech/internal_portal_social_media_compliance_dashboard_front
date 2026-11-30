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
const mocks = {"@/lib/AuthContext":"export const useAuth=()=>({user:{id:'creator',full_name:'Creator'},hasPermission:()=>false,creatorView:true,isSuggester:false});","sonner":"export const toast={success(){},error(){},info(){}};","@/services/submissionService":"const copy=v=>structuredClone(v);export const submissionService={get:async()=>copy(window.post),comments:async()=>copy(window.comments),addComment:async(id,data)=>{const item={...window.comments[0],...data,id:'creator-note',author_id:'creator',author_name:'Creator',from_reviewer:false,created_at:new Date().toISOString()};window.comments.push(item);return copy(item)},resolveComment:async()=>null,deleteComment:async()=>null};","@/services/textSuggestionService":"const state=()=>structuredClone(window.suggestions);export const textSuggestionService={get:async()=>state(),resolve:async(id,itemId,revision,decision)=>{const item=window.suggestions.suggestions.find(item=>item.id===itemId);item.status=decision;window.suggestions.pending_count=0;window.suggestions.revision='r2';if(decision==='ACCEPTED'){window.suggestions.text='Updated copy.';window.suggestions.html='<p>Updated copy.</p>';window.post.caption_text='Updated copy.';window.post.caption_html='<p>Updated copy.</p>'}return state()},session:async(id,token,action)=>{window.suggestions.editing=action==='release'?null:{owner_id:'creator',owner_name:'Creator',expires_at:new Date(Date.now()+90000).toISOString()};return state()},saveText:async(id,data)=>{window.savedText=data;window.suggestions.text=data.text;window.suggestions.html=data.html;window.suggestions.revision='r3';window.suggestions.editing=null;window.post.caption_text=data.text;window.post.caption_html=data.html;return state()},save:async(id,data)=>{window.savedProposal=data;window.suggestions.editing=null;return state()},reply:async()=>state()};"};
const fixture = "import React from 'react';import{createRoot}from'react-dom/client';import{MemoryRouter}from'react-router-dom';import{QueryClient,QueryClientProvider}from'@tanstack/react-query';\nimport CreatorLiveReview from '@/components/submissions/CreatorLiveReview';import{useCreatorReviewLifecycle}from'@/hooks/useCreatorReviewLifecycle';\nconst now=new Date().toISOString(),until=new Date(Date.now()+3600000).toISOString();\nwindow.post={id:'post',reference_code:'SUB-LIVE',title:'Live post',status:'IN_REVIEW',content_type:'IMAGE',can_join_live_review:true,can_edit:false,can_suggest_after_approval:true,approval_needed_by:until,suggestions_until:until,caption_text:'Original copy.',caption_html:'<p>Original copy.</p>',platform_captions:{},files:[],platforms:['FACEBOOK'],current_version:1,reviewer_ids:['reviewer'],created_by:'creator'};\nwindow.comments=[{id:'reviewer-note',body:'Please check this text.',author_id:'reviewer',author_name:'Reviewer One',category:'NOTE',from_reviewer:true,version_number:1,created_at:now,resolved_at:null,can_delete:false}];\nwindow.suggestions={text:'Original copy.',html:'<p>Original copy.</p>',revision:'r1',platform:null,platforms:['FACEBOOK'],can_edit_text:true,can_suggest:true,can_resolve:true,can_reply:true,editing:null,pending_count:1,suggestions:[{id:'s1',author_id:'reviewer',author_name:'Reviewer One',created_at:now,status:'PENDING',platform:null,version:1,before_text:'Original',after_text:'Updated',before_html:'Original',after_html:'Updated',start:3,end:11,applicable:true,revision:'r1',can_withdraw:false,replies:[]}]};\nwindow.handoffs=0;\nfunction App(){const[post,setPost]=React.useState(window.post);const[status,setStatus]=React.useState(post.status);const[readOnly,setReadOnly]=React.useState(true);const[finalText,setFinalText]=React.useState('');useCreatorReviewLifecycle(post,setStatus,setReadOnly,next=>{window.handoffs++;setFinalText(next.caption_text)});window.finishFeedback=()=>{window.post={...window.post,status:'CHANGES_REQUESTED',can_edit:true,can_join_live_review:false,publish_after_changes:true};setPost(window.post)};window.refreshFinal=()=>setPost({...window.post,updated_at:Date.now()});if(post.status==='IN_REVIEW')return React.createElement(CreatorLiveReview,{post});return React.createElement('section',{'aria-label':'Final editing'},React.createElement('textarea',{'aria-label':'Final post text',value:finalText,onChange:event=>setFinalText(event.target.value)}),React.createElement('button',{disabled:readOnly},'Publish'));}\nconst client=new QueryClient({defaultOptions:{queries:{retry:false},mutations:{retry:false}}});createRoot(document.getElementById('app')).render(React.createElement(QueryClientProvider,{client},React.createElement(MemoryRouter,null,React.createElement(App))));";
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
    page = browser.new_page(viewport={'width': 1400, 'height': 1000})
    page.route('http://localhost/live-review-test', lambda route: route.fulfill(content_type='text/html', body='<style>body{font:16px Arial;padding:20px}button,textarea{font:16px Arial;margin:6px}section{padding:10px;border:1px solid #ddd}</style><div id="app"></div>'))
    page.goto('http://localhost/live-review-test')
    page.add_script_tag(content=code)
    page.get_by_role('heading', name='Work on text together').wait_for()
    page.get_by_text('Please check this text.', exact=True).wait_for()
    page.get_by_role('button', name='Edit text', exact=True).wait_for()
    assert page.locator('input[type=file]').count() == 0
    assert page.get_by_role('button', name='Publish', exact=True).count() == 0
    page.evaluate("window.comments.push({...window.comments[0],id:'follow-up',body:'Another live reviewer comment.'})")
    page.get_by_text('Another live reviewer comment.', exact=True).wait_for(timeout=6000)
    page.get_by_placeholder('Anything the reviewer should know? e.g. the figures are from the Oct 13 press release').fill('I am working on this correction now.')
    page.get_by_role('button', name='Send note', exact=True).click()
    page.get_by_text('I am working on this correction now.', exact=True).wait_for()
    page.get_by_role('button', name='Accept', exact=True).click()
    page.get_by_label('Saved post text', exact=True).get_by_text('Updated copy.', exact=True).wait_for()
    assert page.evaluate('window.post.status') == 'IN_REVIEW'
    assert page.get_by_role('button', name='Publish', exact=True).count() == 0
    page.get_by_role('button', name='Edit text', exact=True).click()
    page.locator('[contenteditable=true]').wait_for()
    page.locator('[contenteditable=true]').fill('Direct creator wording during feedback.')
    page.get_by_role('button', name='Save text', exact=True).click()
    page.get_by_label('Saved post text', exact=True).get_by_text('Direct creator wording during feedback.', exact=True).wait_for()
    assert page.evaluate('window.savedText.text') == 'Direct creator wording during feedback.'
    assert page.evaluate('window.suggestions.suggestions.length') == 1
    page.get_by_role('button', name='Suggest changes', exact=True).click()
    page.get_by_role('button', name='Save suggestions', exact=True).wait_for(state='visible')
    page.get_by_role('button', name='Cancel', exact=True).click()
    page.evaluate('finishFeedback()')
    page.get_by_role('region', name='Final editing').wait_for()
    assert page.get_by_label('Final post text').input_value() == 'Direct creator wording during feedback.'
    assert page.evaluate('window.handoffs') == 1
    page.get_by_label('Final post text').fill('Final creator wording.')
    page.evaluate('refreshFinal()')
    page.wait_for_timeout(100)
    assert page.get_by_label('Final post text').input_value() == 'Final creator wording.'
    assert page.evaluate('window.handoffs') == 1
    assert page.get_by_role('button', name='Publish', exact=True).is_enabled()
    browser.close()
print('Live creator browser regression passed: live reading/replies, accepting while in review, existing editor access, locked media/publishing, fresh handoff, and retained final drafts.')
