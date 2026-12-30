const {test}=require('node:test');
const assert=require('node:assert/strict');
const D=require('../engine');
for(const [key,g] of Object.entries(D.games)){
  const o={size:100,win:30,h:g.k-2,e:1,seed:2026,tail:0};
  const data=D.demo(g,70);
  const lines=data.map(d=>[d.id,...d.a,...d.b].join(','));
  test(key+' | CSV round trip, BOM, descending order, TSV',()=>{
    const raw=['\uFEFF'+D.header(g),...lines.slice().reverse()].join('\r\n');
    assert.deepEqual(D.parse(raw,g),data);
    assert.deepEqual(D.parse(raw.replaceAll(',','\t'),g),data);
  });
  test(key+' | input validation',()=>{
    const invalid=line=>D.parse([...lines,line].join('\n'),g);
    assert.throws(()=>invalid(lines[0]),/重复期号/);
    assert.throws(()=>invalid('20001,1,1,3,4,5,6,7'),/重复号码/);
    assert.throws(()=>invalid('20001,1,2,3,4,5,6,99'),/之间/);
    assert.throws(()=>invalid('20001,1,2,3,4,5,6'),/8 列/);
    assert.throws(()=>invalid('=SUM(0),1,2,3,4,5,6,7'),/期号/);
    assert.throws(()=>D.run(data,g,{...o,win:70}));
  });
  test(key+' | no duplicate combinations, deterministic reconstruction',()=>{
    for(const j of [0,1,2]){
      const tickets=D.generate(data.slice(0,30),g,o,j,30);
      assert.equal(new Set(tickets.map(t=>JSON.stringify(t))).size,100);
      for(const t of tickets){
        assert.equal(new Set(t.a).size,g.k);
        assert.equal(new Set(t.b).size,g.l);
        assert.ok(t.a.every(x=>x>=1&&x<=g.m)&&t.b.every(x=>x>=1&&x<=g.n));
      }
      assert.deepEqual(tickets,D.generate(data.slice(0,30),g,o,j,30));
    }
  });
  test(key+' | future rows have no effect, window boundaries are consistent',()=>{
    const r=D.run(data,g,o);
    assert.equal(r.length,40);
    const changed=data.map((d,i)=>i<55?d:{...data[0],id:d.id});
    assert.deepEqual(D.run(changed,g,o).slice(0,25),r.slice(0,25));
    assert.deepEqual(D.run(data,g,{...o,tail:10}),r.slice(-10));
    const last=data.at(-1);
    for(let j=0;j<3;j++){
      const tickets=D.generate(data.slice(39,69),g,o,j,69);
      assert.deepEqual(r.at(-1).scores[j],D.score(tickets,last,o));
    }
  });
  test(key+' | no stitching hits across different tickets, one pass per period',()=>{
    const actual={a:D.range(g.k),b:D.range(g.l)};
    const misses={a:actual.a.map(x=>x+10),b:actual.b.map(x=>x+5)};
    const split=[{a:actual.a,b:misses.b},{a:misses.a,b:actual.b}];
    assert.equal(D.score(split,actual,o).pass,false);
    const both=D.score([actual,{a:[...actual.a.slice(1),11],b:actual.b}],actual,o);
    assert.equal(both.count,2);assert.equal(both.pass,true);
    assert.equal(D.score([...split,actual],actual,o).count,1);
  });
}
