import test from 'node:test';
import assert from 'node:assert/strict';
import {compareText, cleanText, shuffled, makeTeams, parseEntries, splitBill, labelLayout, textCsv} from '../lib/everyday/quick-tools.ts';

test('diff reconstructs both inputs including Korean, emoji and blank lines', () => {
  for (const mode of ['line','word','character']) for (const [a,b] of [['',''],['가나다 🐦\n\n끝','가나다 🌳\n끝!'],['one\ntwo\n','one\nthree\n'],['abc','xyz']]) {
    const {parts} = compareText(a,b,mode);
    assert.equal(parts.filter(p=>p.type!=='add').map(p=>p.text).join(''),a);
    assert.equal(parts.filter(p=>p.type!=='remove').map(p=>p.text).join(''),b);
  }
  assert.equal(compareText('a\r\nb','a\nb').changed,false);
  assert.equal(compareText('a  \n','a\n','line',true).changed,false);
  assert.equal(compareText('a b','a  b','line',true).changed,true);
  const large = compareText('가'.repeat(2000),'나'.repeat(2000),'character');
  assert.equal(large.coarse,true);
  assert.throws(()=>compareText('x'.repeat(100001),''));
});
test('cleanup retains paragraphs and only removes exact duplicate nonempty lines', () => {
  const source='  첫째   줄\r\n둘째 줄\n\n\n셋째\n셋째\n';
  assert.equal(cleanText(source,{trim:true,spaces:true,blankLines:true,joinLines:false,duplicates:true}),'첫째 줄\n둘째 줄\n\n셋째');
  assert.equal(cleanText('첫째\n둘째\n\n셋째',{trim:false,spaces:false,blankLines:false,joinLines:true,duplicates:false}),'첫째 둘째\n\n셋째');
  assert.ok(source.includes('\r\n'));
});
test('randomization preserves entries and balances teams', () => {
  const input=Array.from({length:31},(_,i)=>i);
  const result=shuffled(input);
  assert.deepEqual([...result].sort((a,b)=>a-b),input);
  const teams=makeTeams(input,6);
  assert.deepEqual(teams.flat().sort((a,b)=>a-b),input);
  assert.ok(Math.max(...teams.map(t=>t.length))-Math.min(...teams.map(t=>t.length))<=1);
  assert.deepEqual(parseEntries(' 가\n나\n가\n',true),['가','나']);
  assert.throws(()=>makeTeams(input,32));
});
test('bill sum and all transfer balances remain exact across subsets and remainders', () => {
  for(let count=2;count<=30;count++) {
    const people=Array.from({length:count},(_,i)=>({id:String(i),name:`사람${i}`}));
    const expenses=Array.from({length:37},(_,i)=>({id:String(i),title:'합성 지출',amount:1+(i*11003)%999999,payer:String(i%count),members:people.filter((_,j)=>(j+i)%3!==0 || j===0).map(p=>p.id)}));
    const result=splitBill(people,expenses);
    assert.equal(result.rows.reduce((s,r)=>s+r.share,0),result.total);
    assert.equal(result.rows.reduce((s,r)=>s+r.paid,0),result.total);
    const balances=new Map(result.rows.map(r=>[r.id,r.balance]));
    for(const t of result.transfers) {assert.ok(Number.isSafeInteger(t.amount)&&t.amount>0); balances.set(t.from,balances.get(t.from)+t.amount); balances.set(t.to,balances.get(t.to)-t.amount);}
    assert.ok([...balances.values()].every(n=>n===0));
  }
  const people=[{id:'a',name:'가'},{id:'b',name:'나'},{id:'c',name:'다'}];
  const r=splitBill(people,[{id:'1',title:'대납',amount:11,payer:'a',members:['b','c']}]);
  assert.equal(r.rows[0].share,0); assert.deepEqual(r.rows.map(p=>p.share),[0,6,5]);
  assert.throws(()=>splitBill(people,[{id:'1',title:'잘못된 금액',amount:1.1,payer:'a',members:['a']}]));
});
test('A4 label bounds and exported CSV are safe', () => {
  assert.deepEqual(labelLayout({width:62,height:31,margin:10,gap:2}),{columns:3,rows:8,perPage:24});
  for(const settings of [{width:62.5,height:31.2,margin:10,gap:2},{width:100,height:100,margin:0,gap:0}]) {
    const l=labelLayout(settings);
    assert.ok(l.columns*settings.width+(l.columns-1)*settings.gap+2*settings.margin<=210);
    assert.ok(l.rows*settings.height+(l.rows-1)*settings.gap+2*settings.margin<=297);
  }
  assert.throws(()=>labelLayout({width:300,height:30,margin:10,gap:2}));
  assert.throws(()=>labelLayout({width:NaN,height:30,margin:10,gap:2}));
  assert.equal(textCsv([['=1+1','가,"나',-3]]),'\ufeff"\'=1+1","가,""나","-3"');
});
