// Run against the built local app. Never generate test traffic/ad impressions on production.
import assert from 'node:assert/strict';
import {TOOL_GUIDES} from '../lib/tool-guides.ts';

const base=new URL(process.env.SEO_TEST_BASE || 'http://127.0.0.1:3197');
assert.ok(['localhost','127.0.0.1','[::1]'].includes(base.hostname),'Use a local preview only');
const escape=s=>s.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll("'",'&#x27;').replaceAll('<','&lt;').replaceAll('>','&gt;');
const sitemap=await fetch(new URL('/sitemap.xml',base)).then(r=>r.text());
const urls=[...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(m=>new URL(m[1]));
assert.equal(urls.length,37);
assert.equal(new Set(urls.map(u=>u.href)).size,37);
assert.equal(Object.keys(TOOL_GUIDES).length,22);
assert.ok(!sitemap.includes('<lastmod>'),'Do not invent page modification timestamps');
const titles=new Set();let checked=0,guides=0;
for(let i=0;i<urls.length;i+=3) await Promise.all(urls.slice(i,i+3).map(async url=>{
  const response=await fetch(new URL(url.pathname,base),{headers:{'User-Agent':'Googlebot'}});
  assert.equal(response.status,200,url.pathname);
  const html=await response.text();
  const canonical=html.match(/<link rel="canonical" href="([^"]+)"/g)||[];
  assert.equal(canonical.length,1,url.pathname+' has one canonical');
  assert.ok(canonical[0].includes(`href="${url.href.replace(/\/$/,'')}"`),url.pathname+' canonical target');
  assert.ok(!/<meta name="robots" content="[^"]*noindex/.test(html),url.pathname+' indexable');
  assert.equal((html.match(/<h1(?:\s|>)/g)||[]).length,1,url.pathname+' has one H1');
  const title=html.match(/<title>(.*?)<\/title>/s)?.[1];
  assert.ok(title&&!titles.has(title),url.pathname+' has a distinct title');titles.add(title);
  assert.ok(/<meta name="description" content="[^"]+"/.test(html),url.pathname+' description');
  if (url.pathname==='/' || url.pathname==='/tools' || url.pathname.startsWith('/tools/')) {
    // One AdFit slot per page; do not multiply ad requests during a catalog filter.
    assert.equal((html.match(/class="kakao_ad_area"/g)||[]).length,1,url.pathname+' single approved AdFit slot');
  }
  const guide=TOOL_GUIDES[url.pathname.split('/').at(-1)];
  if(guide){
    assert.ok(title.includes(escape(guide.title)),url.pathname+' search title');
    for(const text of [guide.heading,guide.use,guide.example.input,guide.example.output,guide.question,guide.answer])
      assert.ok(html.includes(escape(text)),url.pathname+' visible server-rendered guidance: '+text);
    assert.ok(html.includes('name="twitter:title" content="'+escape(guide.title)+' | TrendKit"'),url.pathname+' per-tool sharing metadata');guides++;
  }
  for(const [,json] of html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g))JSON.parse(json);
  checked++;
}));
assert.equal(guides,22);
const admin=await fetch(new URL('/admin',base)).then(r=>r.text());
assert.ok(/<meta name="robots" content="[^"]*noindex/.test(admin));
assert.equal((await fetch(new URL('/tools/does-not-exist',base))).status,404);
console.log(`SEO check passed: ${checked} public pages, ${guides} visible guides, canonical/title/robots/JSON-LD and private/404 checks.`);
