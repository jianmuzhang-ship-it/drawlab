/* DrawLab | Reproducible walk-forward evaluation, no dependencies */
const DrawLab = (() => {
  const games = {
    ssq:{name:'双色球', main:'红球',extra:'蓝球',m:33,k:6,n:16,l:1},
    dlt:{name:'大乐透', main:'前区',extra:'后区',m:35,k:5,n:12,l:2}
  };
  const methods=['高频加权','低频加权','均匀随机'];
  const range=n=>Array.from({length:n},(_,i)=>i+1);
  function rng(seed) {
    let x=seed|0;
    return function(){
      x=(x+0x6d2b79f5)|0;
      let v=Math.imul(x^(x>>>15),1|x);
      v^=v+Math.imul(v^(v>>>7),v|61);
      return ((v^(v>>>14))>>>0)/4294967296;
    };
  }
  function header(g){
    return ['期号',...range(g.k).map(i=>g.main+i),...range(g.l).map(i=>g.extra+i)].join(',');
  }
  function parse(raw,g){
    const rows=[],seen=new Set();
    raw.replace(/^\uFEFF/,'').split(/\r\n?|\n/).forEach((line,i)=>{
      if(!line.trim())return;
      let cells=line.trim().split(/[,，;\t]/).map(s=>s.trim().replace(/^"(.*)"$/,'$1').trim());
      const bad=s=>{throw Error('第 '+(i+1)+' 行 · '+s)};
      if(!rows.length && /^(期号|期次|issue|period|id|draw)$/i.test(cells[0])){
        if(cells.length!==8 || cells.some(c=>c.includes(g.main==='红球'?'前区':'红球')))bad('请检查彩种或表头，建议使用本页模板');
        return;
      }
      if(cells.length!==8)bad('需要期号和 7 个单独的号码，共 8 列');
      const id=cells.shift();
      if(!/^\d{1,14}$/.test(id)||Number(id)<1)bad('期号需为 1 至 14 位正整数');
      if(seen.has(+id))bad('重复期号 '+id);
      seen.add(+id);
      function zone(values,max,label){
        if(values.some(s=>!/^\d{1,2}$/.test(s)||+s<1||+s>max))bad(label+'应在 1 至 '+max+' 之间');
        const nums=values.map(Number);
        if(new Set(nums).size!==nums.length)bad(label+'出现重复号码');
        return nums.sort((a,b)=>a-b);
      }
      rows.push({id,a:zone(cells.slice(0,g.k),g.m,g.main),b:zone(cells.slice(g.k),g.n,g.extra)});
      if(rows.length>10000)bad('最多载入 10000 期');
    });
    if(rows.length<11)throw Error('最少需要 11 期数据，其中 10 期用来计算初始频率');
    return rows.sort((a,b)=>a.id-b.id);
  }
  // Cumulative weights. Reject repeated balls within each zone.
  function sampler(counts,method){
    let total=0;
    const cdf=counts.map(c=>total+=method===0?c+1:method===1?1/(c+1):1);
    return (rand,k)=>{
      const result=[];
      while(result.length<k){
        const v=rand()*total;
        let lo=0,hi=cdf.length-1;
        while(lo<hi){
          const mid=(lo+hi)>>1;
          if(cdf[mid]<=v)lo=mid+1;
          else hi=mid;
        }
        if(!result.includes(lo+1))result.push(lo+1);
      }
      return result.sort((a,b)=>a-b);
    };
  }
  function demo(g,size=360){
    const r=rng(719+g.k),a=sampler(Array(g.m).fill(0),2),b=sampler(Array(g.n).fill(0),2);
    return range(size).map(i=>({id:String(10000+i),a:a(r,g.k),b:b(r,g.l)}));
  }
  function frequency(rows,field,n){
    const c=Array(n).fill(0);
    for(const d of rows)for(const v of d[field])c[v-1]++;
    return c;
  }
  function generate(past,g,opts,method,index){
    const r=rng((opts.seed^Math.imul(index+1,0x45d9f3b)^Math.imul(method+3,0x9e3779b9))>>>0);
    const a=sampler(frequency(past,'a',g.m),method),b=sampler(frequency(past,'b',g.n),method);
    const seen=new Set(),tickets=[];
    for(let attempt=0;tickets.length<opts.size;attempt++){
      if(attempt>20000)throw Error('组合过于集中，无法满足去重要求，请减少每期注数');
      const t={a:a(r,g.k),b:b(r,g.l)},key=t.a.join('.')+'|'+t.b.join('.');
      if(!seen.has(key)){seen.add(key);tickets.push(t)}
    }
    return tickets;
  }
  function grade(t,actual,o){
    const h=t.a.filter(x=>actual.a.includes(x)).length;
    const e=t.b.filter(x=>actual.b.includes(x)).length;
    return {h,e,pass:h>=o.h&&e>=o.e};
  }
  function score(tickets,actual,o){
    let h=-1,e=-1,count=0,dual=-1;
    for(const t of tickets){
      const s=grade(t,actual,o);
      if(s.h>h || (s.h===h && s.e>e)){h=s.h;e=s.e}
      if(s.e===actual.b.length)dual=Math.max(dual,s.h);
      if(s.pass)count++;
    }
    return {h,e,count,dual,pass:count>0};
  }
  function run(rows,g,o){
    if(![o.win,o.size,o.seed,o.h,o.e].every(Number.isInteger)||o.win<1||o.win>=rows.length||
      o.size<1||o.size>100||o.h<0||o.h>g.k||o.e<0||o.e>g.l||o.seed<0||o.seed>4294967295)
      throw Error('请检查窗口、注数、随机种子或命中门槛');
    const start=o.tail?Math.max(o.win,rows.length-o.tail):o.win;
    const results=[];
    for(let i=start;i<rows.length;i++){
      const past=rows.slice(i-o.win,i);
      const sets=methods.map((_,j)=>generate(past,g,o,j,i));
      const draw=rows[i];
      results.push({i,draw,scores:sets.map(s=>score(s,draw,o))});
    }
    return results;
  }
  return {methods,games,header,range,parse,frequency,demo,generate,grade,score,run};
})();
if(typeof module!=='undefined')module.exports=DrawLab;
