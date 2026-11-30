import json
from pathlib import Path
import subprocess
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[1]
COMPILE = r"""
const fs = require('node:fs');
const ts = require('typescript');
const compile = (file) => ts.transpileModule(fs.readFileSync('src/lib/' + file + '.ts', 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 }
}).outputText;
console.log(JSON.stringify({highlight: compile('selectedTextHighlight'), locate: compile('locateOnPage'), caption: compile('captionNote'), draft: compile('draftTextHighlight'), selection: compile('commentSelection')}));
"""
modules = json.loads(subprocess.check_output(['node', '-e', COMPILE], cwd=ROOT, encoding='utf-8'))
with sync_playwright() as runtime:
    try:
        browser = runtime.chromium.launch(headless=True)
    except Exception as error:
        if "Executable doesn't exist" not in str(error):
            raise
        browser = runtime.chromium.launch(headless=True, channel='msedge')
    page = browser.new_page(viewport={'width': 1100, 'height': 500})
    page.set_content('''<style>body{background:#11151b;color:white;font:18px sans-serif;padding:40px}main{display:flex;gap:60px}section,button{padding:25px;border:1px solid #46556b;border-radius:12px;background:#17202b;color:white}button{cursor:pointer;text-align:left}button:focus{outline:3px solid #4f94ef}</style><main><section><h3>Text</h3><div id="review-caption-post"><div><span>This is a test post</span></div></div></section><button id="comment">Caption excerpt:<br>&gt; This is a tes<br><br>tes test</button></main>''')
    page.evaluate('''modules => {
        const highlight = {}, locate = {}, caption = {}, draft = {}, selection = {};
        new Function('exports', 'require', modules.highlight)(highlight, () => null);
        new Function('exports', 'require', modules.locate)(locate, () => highlight);
        new Function('exports', 'require', modules.caption)(caption, () => locate);
        new Function('exports', 'require', modules.draft)(draft, () => highlight);
        new Function('exports', 'require', modules.selection)(selection, () => null);
        window.selectionApi = selection;
        window.draftApi = draft;
        window.captionApi = caption;
        document.getElementById('comment').onclick = () => {
            window.clearHighlight?.();
            window.clearHighlight = caption.highlightCaptionNote('post', 'Caption excerpt:\\n> This is a tes\\n\\ntes test');
        };
    }''', modules)
    selected = "Array.from(CSS.highlights.get('selected-caption-comment') ?? [])[0]?.toString()"
    page.locator('#comment').click()
    assert page.evaluate(selected) == 'This is a tes', 'Exact screenshot comment did not highlight'
    page.evaluate("document.getElementById('review-caption-post').innerHTML = '<div><span>This is a test post</span></div>'")
    page.wait_for_timeout(100)
    assert page.evaluate(selected) == 'This is a tes', 'Caption rerender erased the selected comment highlight'
    page.wait_for_timeout(2500)
    assert page.evaluate(selected) == 'This is a tes'
    page.evaluate("(body) => { document.getElementById('review-caption-post').remove(); window.clearHighlight?.(); window.clearHighlight = captionApi.highlightCaptionNote('post', body); }", "Caption excerpt:\n> This is a tes\n\ntes test")
    page.evaluate("document.querySelector('section').insertAdjacentHTML('beforeend', '<div id=\"review-caption-post\">This is a test post</div>')")
    page.wait_for_timeout(100)
    assert page.evaluate(selected) == 'This is a tes', 'Caption that loaded after comment selection was not highlighted'
    page.evaluate('window.clearHighlight()')
    assert page.evaluate("CSS.highlights.has('selected-caption-comment')") is False
    page.evaluate(r'''() => {
        document.body.insertAdjacentHTML('beforeend', '<div id="draft-text">test and test</div><textarea id="draft-note"></textarea>');
        const root = document.getElementById('draft-text');
        const range = document.createRange();
        range.setStart(root.firstChild, 9);
        range.setEnd(root.firstChild, 13);
        window.getSelection().removeAllRanges();
        window.getSelection().addRange(range);
        window.clearDraft = draftApi.holdDraftTextHighlight(root, range);
        window.clearSaved = captionApi.highlightCaptionNote('post', 'Caption excerpt:\n> This is a tes\n\ntes test');
    }''')
    draft_selected = "Array.from(CSS.highlights.get('draft-caption-comment') ?? [])[0]?.toString()"
    assert page.evaluate(draft_selected) == 'test'
    page.locator('#draft-note').fill('Please update this wording.')
    assert page.evaluate(draft_selected) == 'test', 'Typing cleared the draft highlight'
    page.evaluate("document.getElementById('draft-text').innerHTML = '<span>test and </span><strong>test</strong>'")
    page.wait_for_timeout(100)
    assert page.evaluate(draft_selected) == 'test'
    assert page.evaluate("Array.from(CSS.highlights.get('draft-caption-comment'))[0].startContainer.parentElement.tagName") == 'STRONG', 'Wrong repeated occurrence was highlighted'
    page.wait_for_timeout(2200)
    assert page.evaluate(draft_selected) == 'test'
    page.evaluate('clearDraft()')
    assert page.evaluate("CSS.highlights.has('draft-caption-comment')") is False
    assert page.evaluate("CSS.highlights.has('selected-caption-comment')"), 'Draft cleanup removed the saved comment highlight'
    page.evaluate('clearSaved()')
    page.evaluate('''() => {
        document.body.insertAdjacentHTML('beforeend', '<aside id="comment-text-active"><button id="inside-comment">Reply</button></aside><button id="outside-comment">Elsewhere</button><aside id="comment-image-active">Image comment</aside><button id="image-marker" data-review-comment-id="image-active"><span>Image region</span></button>');
        window.clearSaved = captionApi.highlightCaptionNote('post', captionApi.captionNoteBody('This is a tes', 'Suggestion'));
        window.stopWatching = selectionApi.watchCommentOutside('text-active', () => clearSaved());
    }''')
    page.locator('#inside-comment').click()
    assert page.evaluate("CSS.highlights.has('selected-caption-comment')"), 'Clicking inside the comment removed its highlight'
    page.locator('#outside-comment').click()
    assert page.evaluate("CSS.highlights.has('selected-caption-comment')") is False, 'Outside click did not clear the text highlight'
    page.evaluate('stopWatching()')
    page.evaluate('''() => {
        document.getElementById('image-marker').dataset.active = 'true';
        window.stopWatching = selectionApi.watchCommentOutside('image-active', () => {
            delete document.getElementById('image-marker').dataset.active;
        });
    }''')
    page.locator('#comment-image-active').click()
    assert page.locator('#image-marker').get_attribute('data-active') == 'true'
    page.locator('#image-marker span').click()
    assert page.locator('#image-marker').get_attribute('data-active') == 'true'
    page.locator('#outside-comment').click()
    assert page.locator('#image-marker').get_attribute('data-active') is None, 'Outside click did not clear image selection'
    page.evaluate('stopWatching()')
    browser.close()
print('Comment highlight browser regressions passed: text/image outside clicks, comment/marker inside clicks, draft typing, rerenders, and cleanup.')

