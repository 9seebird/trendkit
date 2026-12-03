import test from 'node:test';
import assert from 'node:assert/strict';
import {encodeSavedWork,readSavedWork,isBillDraft,isNoticeDraft,isPriceDraft,MAX_SAVED_CHARS} from '../lib/everyday/saved-work.ts';
import {planResultImages,IMAGE_MAX_HEIGHT,imageStyles} from '../lib/everyday/result-image.ts';
import {noticePresets} from '../lib/everyday/notice-presets.ts';

const bill={people:[{id:'a',name:'하늘'},{id:'b',name:'바다'}],expenses:[{id:'e',title:'아직 입력 중',amount:'',payer:'a',members:[]}]};
const entry=data=>({id:'test-record',name:'합성 작업',updatedAt:'2026-12-03T00:00:00.000Z',data});
const measure=(text,role)=>Array.from(text).length*imageStyles[role].size*.7;

test('snapshots round-trip incomplete drafts and detach nested editable state',()=>{
  const raw=encodeSavedWork([entry(bill)],isBillDraft);
  const loaded=readSavedWork(raw,isBillDraft);
  loaded[0].data.people[0].name='수정';
  assert.equal(bill.people[0].name,'하늘');
  assert.equal(readSavedWork(raw,isBillDraft)[0].data.expenses[0].amount,'');
  assert.deepEqual(readSavedWork(null,isBillDraft),[]);
});
test('corrupt snapshots, dangling references, duplicate IDs and quotas fail without partial recovery',()=>{
  assert.throws(()=>readSavedWork('{broken',isBillDraft),/기존 저장/);
  assert.throws(()=>readSavedWork(JSON.stringify({version:2,items:[]}),isBillDraft));
  assert.throws(()=>encodeSavedWork([entry(bill),entry(bill)],isBillDraft));
  assert.throws(()=>encodeSavedWork(Array.from({length:21},(_,i)=>({...entry(bill),id:String(i)})),isBillDraft));
  assert.throws(()=>readSavedWork(' '.repeat(MAX_SAVED_CHARS+1),isBillDraft),/용량/);
  for(const patch of [{payer:'deleted'},{members:['a','a']},{members:['deleted']}])
    assert.equal(isBillDraft({...bill,expenses:[{...bill.expenses[0],...patch}]}),false);
  assert.equal(isBillDraft({...bill,people:[bill.people[0],bill.people[0]]}),false);
});
test('price snapshots retain shipping, promotion, OCR text and units while rejecting invalid shapes',()=>{
  const p={id:'a',url:'https://example.com/product',name:'테스트 상품',price:'3,500',amount:'500',unit:'mL',count:'2',shipping:'3000',source:'',store:'',promo:'1+1',photo:'합성 OCR\n500mL 3500원'};
  const draft={products:[p,{...p,id:'b',unit:'L'}],shipping:true};
  assert.equal(isPriceDraft(draft),true);
  assert.deepEqual(readSavedWork(encodeSavedWork([entry(draft)],isPriceDraft),isPriceDraft)[0].data,draft);
  assert.equal(isPriceDraft({...draft,products:[p,p]}),false);
  assert.equal(isPriceDraft({...draft,products:[p,{...p,id:'b',unit:'추정'}]}),false);
  assert.equal(isPriceDraft({...draft,products:[p,{...p,id:'b',source:'javascript:alert(1)'}]}),false);
});
test('all notice templates stay within editable bounds and QR drafts survive saving',()=>{
  assert.equal(Object.keys(noticePresets).length,12);
  for(const [preset,fields] of Object.entries(noticePresets)) {
    const draft={preset,...fields,accent:'#2563eb',qr:true,qrText:'https://example.com/행사'};
    assert.equal(isNoticeDraft(draft),true);
    assert.equal(readSavedWork(encodeSavedWork([entry(draft)],isNoticeDraft),isNoticeDraft)[0].data.qrText,draft.qrText);
  }
  assert.equal(isNoticeDraft({preset:'free',title:'',body:'',footer:'',accent:'red',qr:false,qrText:''}),false);
});
test('1000 results across 37 teams appear exactly once regardless of page count',()=>{
  const rows=Array.from({length:1000},(_,i)=>({text:`${i+1}. 합성 참가자 ${i+1}`}));
  const sections=Array.from({length:37},(_,i)=>({heading:`${i+1}팀`,rows:rows.filter((_,n)=>n%37===i)}));
  const pages=planResultImages({title:'팀 나누기 결과',subtitle:'전체 1000개',sections},measure);
  assert.ok(pages.length>1);
  assert.deepEqual(pages.flatMap(p=>p.lines.filter(l=>l.role==='body').map(l=>l.text)),sections.flatMap(s=>s.rows.map(r=>r.text)));
  for(const page of pages) for(const line of page.lines) {
    assert.ok(page.height<=IMAGE_MAX_HEIGHT);
    assert.ok(line.y+imageStyles[line.role].line<=page.height-90,`${line.text} clips footer`);
  }
});
test('an oversized unbroken row wraps across images without losing Korean or emoji',()=>{
  const text='가나다🧾'.repeat(1500);
  const pages=planResultImages({title:'긴 내용',sections:[{heading:'물건',rows:[{text,detail:'마지막 담당자'}]}]},measure);
  assert.ok(pages.length>2);
  assert.equal(pages.flatMap(p=>p.lines.filter(l=>l.role==='body').map(l=>l.text)).join(''),text);
  assert.equal(pages.flatMap(p=>p.lines.filter(l=>l.role==='detail').map(l=>l.text)).join(''),'마지막 담당자');
  for(const page of pages) assert.ok(page.lines.every(l=>l.y+imageStyles[l.role].line<=page.height-90));
});
