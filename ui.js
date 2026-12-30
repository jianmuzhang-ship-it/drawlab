'use strict';
const $=id=>document.getElementById(id);
const D=DrawLab, colors=['#008779','#7961cd','#de852c'];
const methods=D.methods, dot=j=>'<i class="dot" style="--c:'+colors[j]+'"></i>'+methods[j];
const pad=x=>String(x).padStart(2,'0'), pct=x=>(x*100).toFixed(1)+'%';
const table=(headers,rows)=>'<div class="scroll gap"><table><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const balls=d=>'<span class="num">'+d.a.map(pad).join(' ')+' <span class="extra">＋ '+d.b.map(pad).join(' ')+'</span></span>';
const sources={};
for(const [id,game] of Object.entries(D.games)) sources[id]={data:D.demo(game),label:'模拟数据',demo:true};
let g,data,o,results,cum,hSpan=0,view=3,rolling=false,active=0,historyPage=0;
const sum=a=>a.reduce((x,y)=>x+y,0);
function save(name,lines){
  const url=URL.createObjectURL(new Blob(['\ufeff'+lines.join('\r\n')],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a');
  link.href=url;link.download=name+'.csv';link.click();
  setTimeout(()=>URL.revokeObjectURL(url),3000);
}
function modal(title,html){
  $('modalTitle').textContent=title;$('body').innerHTML=html;
  if(!$('modal').open)$('modal').showModal();
}
$('close').onclick=()=>$('modal').close();
function options(id,list,label,v){
  $(id).innerHTML=list.map(n=>'<option value="'+n+'">'+label(n)+'</option>').join('');
  $(id).value=v;
}
function setGame(reset){
  const src=sources[$('game').value];
  g=D.games[$('game').value];data=src.data;
  $('badge').textContent=src.demo?'模拟数据 · 非真实开奖':'本地数据 · 未核验';
  $('badge').className='tag'+(src.demo?'':' real');
  $('source').textContent=g.name+'　/　共 '+data.length+' 期　/　'+data[0].id+' – '+data.at(-1).id+'　/　'+src.label;
  $('main').textContent=g.main;$('extra').textContent=g.extra;
  const windows=[10,20,30,50,60,100,120,150,200,300].filter(x=>x<data.length);
  options('win',windows,x=>x+' 期',windows.includes(30)?30:windows.at(-1));
  if(reset){
    options('h',D.range(g.k),x=>'≥ '+x+' 个',g.k-2);
    options('e',[0,...D.range(g.l)],x=>x?'≥ '+x+' 个':'不限',1);
    $('tail').value=0;
    $('seed').value=2026;
  }
  historyPage=0;hSpan=0;$('query').value='';$('filter').value='all';results=null;
  run();
}
function run(){
  if(!$('settings').reportValidity())return;
  const opts=Object.fromEntries(['win','size','seed','h','e','tail'].map(k=>[k,+$(k).value]));
  $('go').textContent='计算中…';$('go').disabled=true;$('error').hidden=true;
  $('download').disabled=true;
  $('settings').inert=true; $('import').disabled=$('reset').disabled=true; results=null; show(view);
  const startData=data;
  setTimeout(()=>{
    if(startData!==data)return;
    try{
      const res=D.run(data,g,opts);
      results=res;o=opts;active=0;
      cum=methods.map((_,j)=>{
        let n=0;
        return results.map(d=>n+=+d.scores[j].pass);
      });
      stash[$('game').value]=fromRun();resetReview();
      $('download').disabled=false;
      show(view);
    }catch(err){
      $('busy').hidden=true;$('error').textContent=err.message;$('error').hidden=false;
      for(const id of ['summary','history','audit'])$(id).hidden=true;
      results=null;
    }finally{$('settings').inert=false;$('import').disabled=$('reset').disabled=false;$('go').textContent='运行回测';$('go').disabled=false}
  },18);
}
function show(i){
  view=i;
  $('busy').hidden=!!results||i===1;
  document.querySelectorAll('nav button').forEach(b=>{
    const on=+b.dataset.view===i;b.classList.toggle('on',on);
    if(on)$('title').textContent=b.textContent;
  });
  $('basicHero').hidden=$('settings').hidden=$('reset').hidden=i===3;
  $('archive').hidden=i!==3||!results;
  $('download').hidden=i===1;
  if(i===3)$('error').hidden=true;
  if(i!==3&&o&&results&&['win','size','seed','h','e','tail'].some(k=>+$(k).value!==o[k])){$('error').textContent='基础参数已更改，请点“运行回测”以应用。';$('error').hidden=false}
  ['summary','history','audit'].forEach((id,j)=>$(id).hidden=i!==j||(!results&&i!==1));
  if(i===3){
    if(!$('archive').hidden)renderReview();
    return;
  }
  if(i===1){historyView();return}
  if(!results){if(!$('go').disabled)run();return}
  [overview,historyView,auditView][i]();
}
function overview(){
  const n=results.length,counts=cum.map(x=>x.at(-1));
  $('cards').innerHTML='<div class="metric"><div class="sub">实际回测期数</div><div class="big">'+n+'<small>期</small></div><small>每种方法每期 '+o.size+' 注</small></div>'+
    counts.map((c,j)=>'<div class="metric"><div>'+dot(j)+'</div><div class="big" style="color:'+colors[j]+'">'+pct(c/n)+'</div><small>达标 '+c+' 期 / 共 '+n+' 期</small></div>').join('');
  $('keys').innerHTML=methods.map((_,j)=>'<span>'+dot(j)+'</span>').join('');
  $('paired').innerHTML=[0,1].map(j=>{
    const win=results.filter(d=>d.scores[j].pass&&!d.scores[2].pass).length;
    const loss=results.filter(d=>!d.scores[j].pass&&d.scores[2].pass).length;
    const delta=win-loss;
    return '<div class="pair"><div class="row"><b>'+dot(j)+'</b><b>'+(delta>0?'+':'')+delta+' 期</b></div><div class="bars">'+
      [win,n-win-loss,loss].map((c,k)=>'<div style="background:'+[colors[j],'#dde7e9',colors[2]][k]+';width:'+100*c/n+'%"></div>').join('')+
      '</div><div class="legend"><span>仅本法 '+win+'</span><span>相同 '+(n-win-loss)+'</span><span>仅随机 '+loss+'</span></div></div>';
  }).join('');
  $('definition').textContent='达标条件为同一注'+g.main+'至少 '+o.h+' 个，'+(o.e?g.extra+'至少 '+o.e+' 个。':g.extra+'不限。')+'同一期多注达标只记 1 期。随机基准为固定种子的一次模拟。';
  $('bestTitle').textContent='每期单注最高命中分布 · '+g.main;
  const levels=[0,...D.range(g.k)];
  $('dist').innerHTML=table(['方法',...levels.map(x=>x+' 个'), '合计（期）'],methods.map((_,j)=>[dot(j),...levels.map(h=>results.filter(d=>d.scores[j].h===h).length),n]));
  plot();
}
function plot(){
  const el=$('plot'),w=el.clientWidth,h=el.clientHeight;
  if(!w||!cum)return;
  const n=results.length,len=Math.min(30,n),offset=rolling?len-1:0;
  const ys=cum.map(a=>rolling?a.slice(offset).map((v,i)=>100*(v-(i?a[i-1]:0))/len):a);
  const m=ys[0].length,max=Math.max(1,...ys.map(a=>Math.max(...a)));
  const step=Math.max(1,Math.ceil(max/4)),left=42,right=w-25;
  const X=i=>left+(right-left)*(m===1?.5:i/(m-1)),Y=v=>h-31-(h-51)*v/(step*4);
  let svg='<svg role="img" aria-label="三种方法的达标趋势" viewBox="0 0 '+w+' '+h+'" font-size="11" fill="#6a8087">';
  for(let j=0;j<5;j++){
    let y=Y(j*step);
    svg+='<path d="M'+left+' '+y+'H'+right+'" stroke="#e1eaeb" stroke-dasharray="4 3"/><text x="'+(left-8)+'" y="'+(y+4)+'" text-anchor="end">'+j*step+(rolling?'%':'')+'</text>';
  }
  const ticks=Math.min(m,w<460?3:6);
  for(let j=0;j<ticks;j++){
    const i=Math.round(j*(m-1)/Math.max(1,ticks-1));
    svg+='<text x="'+X(i)+'" y="'+(h-8)+'" text-anchor="middle">'+results[i+offset].draw.id+'</text>';
  }
  for(let j=2;j>=0;j--){
    const a=ys[j];
    svg+='<polyline points="'+a.map((v,i)=>X(i).toFixed(2)+','+Y(v).toFixed(2)).join(' ')+'" fill="none" stroke="'+colors[j]+'" stroke-width="2.3" stroke-linejoin="round"/><circle cx="'+X(m-1)+'" cy="'+Y(a.at(-1))+'" r="3" fill="'+colors[j]+'"/>';
  }
  el.innerHTML=svg+'<path id="marker" stroke="#7a969f" stroke-dasharray="3 3"/></svg><div class="tip" hidden></div>';
  $('plotTitle').textContent=rolling?'滚动达标率':'累计达标期数';
  $('caption').textContent=(rolling?'每个点统计截至当期的 '+len+' 个回测期。':'横轴为期号，纵轴为截至当期的达标期数。')+' 移动指针或轻触查看数值。';
  const tip=el.lastElementChild;
  el.onpointermove=el.onpointerdown=ev=>{
    const i=Math.min(m-1,Math.max(0,Math.round((ev.clientX-el.getBoundingClientRect().left-left)/(right-left)*(m-1))));
    $('marker').setAttribute('d','M'+X(i)+' 12V'+(h-30));
    tip.hidden=false;tip.style.left=Math.max(0,Math.min(w-146,X(i)+(X(i)>w/2?-154:8)))+'px';
    tip.innerHTML='第 '+results[i+offset].draw.id+' 期'+ys.map((a,j)=>'<br>'+dot(j)+'　'+(rolling?a[i].toFixed(1)+'%':a[i]+' 期')).join('');
  };
  el.onpointerleave=()=>{tip.hidden=true;$('marker').removeAttribute('d')};
}
function paginate(id,rows,idx,update,headers,fn){
  const pages=Math.max(1,Math.ceil(rows.length/15));
  const box=$(id);
  box.innerHTML=(rows.length?table(headers,rows.slice(idx*15,idx*15+15).map(fn)):'<p class="gap">没有符合条件的记录。</p>')+
    '<div class="row pager"><small>共 '+rows.length+' 期 · 第 '+(idx+1)+' / '+pages+' 页</small><div class="buttons"><button '+(idx?'':'disabled')+'>上一页</button><button '+(idx+1<pages?'':'disabled')+'>下一页</button></div></div>';
  box.querySelectorAll('.pager button').forEach((b,j)=>b.onclick=()=>update(idx+(j?1:-1)));
}
function features(d,prev){
  const a=d.a;
  return [sum(a),a.at(-1)-a[0],a.filter(x=>x%2).length,a.filter((x,i)=>i&&x-a[i-1]===1).length,prev?a.filter(x=>prev.a.includes(x)).length:'—'];
}
function historyView(){
  const structTitle=g.k===6?'第二位升平降':'五分区分布';
  const subset=data.slice(-(+hSpan||data.length));
  const offset=data.length-subset.length;
  const distribution={};
  subset.forEach((d,i)=>{
    const key=Review.struct(d,data[offset+i-1],g);
    if(key!=='—')distribution[key]=(distribution[key]||0)+1;
  });
  const items=Object.entries(distribution).sort((a,b)=>b[1]-a[1]).slice(0,6);
  $('stats').innerHTML='<article class="panel gap"><div class="row"><h2>'+structTitle+'</h2><select id="histWindow" aria-label="历史统计区间"></select></div><p class="sub">'+
    (g.k===6?'比较本期与上期升序第二位红球。首条记录没有前期时跳过。':'按 01–07、08–14、15–21、22–28、29–35 分组，各组显示落入的前区球数。列出最常见的六种分布。')+'</p><div class="gridStats">'+items.map(([name,n])=>'<span>'+name+'　<b>'+n+'</b> 期</span>').join('')+'</div></article>'+
    [['a',g.m,g.main],['b',g.n,g.extra]].map(([k,n,t])=>{
    const counts=D.frequency(subset,k,n),mx=Math.max(...counts);
    return '<article class="panel gap"><div class="row"><h2>'+t+'出现频次</h2><small>统计 '+subset.length+' 期 · 颜色越深，出现次数越多</small></div><div class="hist">'+counts.map((c,i)=>'<div class="cell" style="background:rgba(12,167,143,'+(.035+.28*c/mx)+')"><b>'+pad(i+1)+'</b><span>'+c+' 次</span><span>'+pct(c/subset.length)+'</span></div>').join('')+'</div></article>';
  }).join('');
  options('histWindow',[0,30,60,120,300].filter(n=>n<data.length),x=>x?'近 '+x+' 期':'全部历史',hSpan);
  $('histWindow').onchange=()=>{hSpan=+$('histWindow').value;historyPage=0;historyView()};
  paginate('records',subset.slice().reverse(),historyPage,p=>{historyPage=p;historyView()},['期号','日期','开奖号码',structTitle,g.main+'和值','跨度','奇数个数','连号对数','与上期重号'],(d,i)=>{
    const prev=data[data.length-2-historyPage*15-i];
    return [d.id+(d.flag?' *':''),d.date||'—',balls(d),Review.struct(d,prev,g),...features(d,prev)];
  });
}
function auditView(){
  const rows=results.filter(r=>{
    const count=r.scores.filter(s=>s.pass).length;
    return r.draw.id.includes($('query').value.trim())&&({all:true,diff:count>0&&count<3,any:count>0,none:!count})[$('filter').value];
  }).reverse();
  paginate('audits',rows,active,p=>{active=p;auditView()},['期号','开奖号码',...methods,'操作'],d=>[d.draw.id,balls(d.draw),...d.scores.map(s=>s.pass?'<b class="good">'+s.count+' 注</b>':'0 注'),'<button class="link" data-index="'+d.i+'">看明细</button>']);
  $('audits').querySelectorAll('[data-index]').forEach(b=>b.onclick=()=>detail(+b.dataset.index,0));
}
function detail(i,j){
  const d=data[i],tickets=D.generate(data.slice(i-o.win,i),g,o,j,i);
  const list=tickets.map((t,k)=>({t,k,s:D.grade(t,d,o)}));
  modal('第 '+d.id+' 期 · 组合明细','<p>当期结果　'+balls(d)+'</p><div class="seg">'+methods.map((m,k)=>'<button class="'+(j===k?'on':'')+'">'+m+'</button>').join('')+'</div><p class="sub">训练期 '+data[i-o.win].id+' – '+data[i-1].id+'　·　共 '+list.filter(z=>z.s.pass).length+' 注达标</p><div class="detail">'+table(['序号','组合',g.main,g.extra,'达标'],list.map(({t,k,s})=>[k+1,balls(t),s.h,s.e,s.pass?'<b class="good">是</b>':'—']))+'</div><button id="exportOne" class="gap">导出该方法本期明细</button>');
  $('body').querySelectorAll('.seg button').forEach((b,k)=>b.onclick=()=>detail(i,k));
  $('exportOne').onclick=()=>save(g.name+'-'+d.id+'-'+methods[j],['来源,期号,方法,窗口,种子,序号,主区,副区,主区命中,副区命中,达标',...list.map(({t,k,s})=>[originLabel(),d.id,methods[j],o.win,o.seed,k+1,t.a.join(' '),t.b.join(' '),s.h,s.e,+s.pass].join(','))]);
}
function originLabel(){const s=sources[$('game').value];return s.demo?'模拟数据':'本地导入'}
function csv(rows){return [D.header(g),...rows.map(d=>[d.id,...d.a,...d.b].join(','))]}
$('download').onclick=()=>{
  const columns=['来源','彩种','期号','主区','副区','窗口','注数','种子','主区门槛','副区门槛','训练起期','训练止期',...methods.flatMap(m=>[m+'达标注数',m+'是否达标',m+'最高主区命中',m+'最高主区时的副区命中'])];
  save('DrawLab-'+g.name+'-'+originLabel()+'-'+results.at(-1).draw.id,[columns.join(','),...results.map(({draw:d,i,scores})=>[originLabel(),g.name,d.id,d.a.join(' '),d.b.join(' '),o.win,o.size,o.seed,o.h,o.e,data[i-o.win].id,data[i-1].id,...scores.flatMap(s=>[s.count,+s.pass,s.h,s.e])].join(','))]);
};
$('raw').onclick=()=>save(g.name+'-'+originLabel(),csv(data));
$('import').onclick=()=>{
  modal('导入'+g.name+'数据','<p>每行按期号、'+g.k+' 个'+g.main+'、'+g.l+' 个'+g.extra+'排列。支持 UTF-8 CSV 或直接从 Excel 复制 8 列。按数字期号升序排列，缺期不补，最多 10,000 期。</p><div class="buttons"><button class="lite" id="template">下载模拟数据模板</button><button class="lite" id="pick">选择 CSV / TXT 文件</button><input id="file" type="file" accept=".csv,.tsv,.txt" hidden></div><p class="sub" id="filename">或将表格粘贴到下方，含表头时请使用模板格式。</p><textarea id="paste" aria-label="历史记录"></textarea><p id="msg" style="color:#ab4b31" role="alert"></p><div class="row"><small>仅当前页面有效，刷新后清除。</small><button class="primary" id="apply">导入并回测</button></div>');
  $('paste').placeholder=csv(D.demo(g,2)).join('\n');
  $('template').onclick=()=>save(g.name+'-模拟模板',csv(D.demo(g,60)));
  $('pick').onclick=()=>$('file').click();
  $('file').onchange=async ev=>{
    const f=ev.target.files[0];if(!f)return;
    try{
      if(f.size>2000000)throw Error('文件过大，最大支持 2 MB');
      $('paste').value=await f.text();
      $('filename').textContent=f.name;$('msg').textContent='';
    }catch(e){$('msg').textContent=e.message}
  };
  $('apply').onclick=()=>{
    try{
      const rows=D.parse($('paste').value,g);
      const demo=D.demo(g,rows.length);
      const isDemo=rows.every((d,i)=>JSON.stringify(d)===JSON.stringify(demo[i]));
      sources[$('game').value]={data:rows,label:isDemo?'模拟模板':'已按期号排序',demo:isDemo};
      $('modal').close();setGame(true);
    }catch(e){$('msg').textContent=e.message}
  };
};
$('help').onclick=()=>modal('回测方法与限制','<div class="help"><h3>如何复算一期</h3><p>每期只使用之前指定窗口内的记录。先生成三个方法的全部组合，再用当期结果评分。两区分开抽样，同一区内不重复，每个方法每期完整组合去重。切换测试范围只改变统计起点。</p><h3>三种方法</h3><p>设号码在窗口内出现 c 次，高频权重为 c + 1，低频权重为 1 / (c + 1)，均匀随机权重为 1。按权重逐个不放回抽样。相同数据及参数可复现。修改参数后请点“运行回测”。</p><h3>如何看结果</h3><p>同一注同时达到两个区的门槛即达标。达标率为至少一注达标的期数除以回测期数，与中奖率、回报率含义不同。按期比较时，“相同”包括同时达标和同时未达标。主区分布只看最高命中数。</p><h3>如何避免误读</h3><p>随机对照只有一条路径，请改变种子检查波动。反复调参会放大偶然优势。先固定方法，再用未参与调参的新数据检验。公平独立开奖下，历史频率不能改变下一期单注命中的理论概率。</p><p class="sub">模拟数据由固定种子生成。导入记录须自行核实彩种、完整性和来源，系统不会联网检查。</p></div>');
$('reset').onclick=()=>{
  if(!sources[$('game').value].demo&&!confirm('清除当前页面中该彩种的导入记录并恢复模拟数据？'))return;
  sources[$('game').value]={data:D.demo(g),label:'模拟数据',demo:true};setGame(true);
};
$('game').onchange=()=>setGame(true);
$('settings').onsubmit=ev=>{ev.preventDefault();run()};
$('settings').oninput=ev=>{
  if(ev.target.id==='game')return;
  $('error').textContent='参数已修改。下方仍为上次结果，请点击“运行回测”更新。';$('error').hidden=false;
};
$('query').oninput=$('filter').onchange=()=>{active=0;auditView()};
$('total').onclick=$('rolling').onclick=ev=>{
  rolling=ev.target.id==='rolling';$('total').classList.toggle('on',!rolling);$('rolling').classList.toggle('on',rolling);plot();
};
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>show(+b.dataset.view));
window.addEventListener('resize',()=>{if(!view&&results)plot()});

// Archived observations never feed ticket generation. Public mode creates a
// fresh comparison from the current baseline run on each game.
const stash={};
let aView,evtPage=0;

function fromRun(){
  const ids=results.map(r=>r.draw.id);
  const plans=methods.map((name,j)=>[1,name,results.map(r=>r.scores[j].h).join(''),results.map(r=>r.scores[j].dual<0?'-':r.scores[j].dual).join('')]);
  return {plans,ids,data,lookup:new Map(data.map(d=>[d.id,d]))};
}
function book(){return stash[$('game').value]}
function resetReview(){
  const b=book();
  if(!b)return;
  const rounds=Array.from(new Set(b.plans.map(p=>p[0]))).reverse();
  const years=Array.from(new Set(b.ids.map(q=>b.lookup.get(q).date?.slice(0,4)).filter(Boolean))).reverse();
  options('aYear',[0,...years],v=>v?v+' 年':'全部年份',0);
  $('aYear').disabled=!years.length;
  options('aRound',rounds,r=>'本次运行',rounds[0]);
  $('aRound').disabled=rounds.length===1;
  $('unverified').hidden=!b.data.some(d=>d.flag);
  $('omit').checked=false;
  $('aSpan').value=0;$('eFind').value='';$('eFilter').value='high';
  selectPlans(true);
}
function selectPlans(reset=false){
  const b=book(),round=+$('aRound').value;
  const pool=b.plans.map((v,i)=>i).filter(i=>b.plans[i][0]===round);
  const lastRef=+$('aRef').value;
  const defaultIndex=0;
  options('aPlan',pool,i=>b.plans[i][1],defaultIndex);
  const compareIndices=pool;
  const defaultRef=2;
  options('aRef',compareIndices,i=>b.plans[i][0]===round?b.plans[i][1]:'参考方案',!reset&&compareIndices.includes(lastRef)?lastRef:defaultRef);
  evtPage=0;
}
function rTotal(v){return v.toLocaleString('en-US')}
function rRate(v,d){return d?(100*v/d).toFixed(2)+'%':'—'}
function rDelta(n){return '<span class="'+(n>0?'pos':n<0?'neg':'muted')+'">'+(n>0?'+':'')+n+'</span>'}
function rMetric(title,val,line,first=false){return '<div class="metric '+(first?'first':'')+'"><div class="sub">'+title+'</div><div class="big">'+val+'</div><small>'+line+'</small></div>'}
function renderReview(){
  const src=book();if(!src)return;
  const key=$('game').value,game=D.games[key],k=game.k,round=+$('aRound').value;
  $('ssqTab').classList.toggle('on',key==='ssq');$('dltTab').classList.toggle('on',key==='dlt');
  const primary=+$('aPlan').value,control=+$('aRef').value,p=src.plans[primary],ref=src.plans[control];
  const indices=Review.slice(src,0,$('omit').checked,+$('aYear').value);
  const limit=+$('aSpan').value;
  const indicesFor=t=>{
    const valid=indices.filter(i=>i<Math.min(t[2].length,ref[2].length));return limit?valid.slice(-limit):valid;
  };
  const calc=t=>Review.compare(src.ids,t,ref,k,indicesFor(t));
  const {counts:c,events}=calc(p);
  aView={events,p,ref,game,key,src,round};
  const dualName=game.main+'≥'+(k-1)+' 且'+game.extra+'全中';
  const label=originLabel();
  $('rBadge').textContent=label;
  $('rBadge').className='tag'+('');
  $('aInfo').textContent=game.name+'　/　历史 '+rTotal(src.data.length)+' 期　/　'+('本次回测 '+rTotal(src.ids.length)+' 期 · 3 种方法');
  const span=(events.length?events[0].id+' – '+events.at(-1).id:'暂无可比期')+'　·　每期 '+(o.size)+' 注';
  $('rScope').textContent=span+('　·　窗口 '+o.win+' 期，种子 '+o.seed);
  $('rSave').disabled=!c.n;
  let note='当前显示基础回测的运行结果。可在「基础回测」导入数据或修改参数。';
  const warning=primary===control?'当前观察与对照是同一方案，请切换其中一项。':!c.n?'当前条件下没有可比期次，请放宽年份或筛选条件。':'';
  $('rAlert').className='summaryNote'+(warning?' warn':'');$('rAlert').textContent=warning||note;
  $('rCards').innerHTML=rMetric('可比期数',rTotal(c.n),p[1]+' 对照 '+ref[1],true)+
    rMetric('主区全中',c.full+'<small>期</small>','对照 '+c.oldFull+' 期，净变化 '+rDelta(c.full-c.oldFull))+
    rMetric(k===6?'五红升六红':'四前升五前',rRate(c.up,c.near),c.near?c.up+' / '+c.near+' 个差一期次':'对照无差一期次')+
    rMetric('同注双区达标',c.dual+'<small>期</small>',dualName);
  const bands=[['升全',c.up,'#038779'],['仍差一',c.near-c.up-c.down,'#b1c8d1'],['降档',c.down,'#d38b51']];
  $('breakdown').innerHTML='<div id="flow">'+bands.filter(x=>x[1]).map(v=>'<div style="--tone:'+v[2]+';flex:'+v[1]+'"></div>').join('')+'</div><div class="keyrow">'+bands.map(v=>'<span><i class="dot" style="--c:'+v[2]+'"></i>'+v[0]+' <b>'+v[1]+'</b></span>').join('')+'</div><div class="note">对照最高恰中 '+(k-1)+' 个的共 '+c.near+' 期。原全中 '+c.oldFull+' 期中保住 '+c.kept+' 期，失去 '+c.lost+' 期。</div>';
  $('deltas').innerHTML=[['新增达标',c.highPlus],['失去达标',c.highMinus],['净增期次',rDelta(c.high-c.baseHigh)]].map(([t,n])=>'<div><small>'+t+'</small><strong>'+n+'</strong></div>').join('');
  $('pairText').textContent='这里按主区至少命中 '+(k-1)+' 个计算，观察方案 '+c.high+' 期，对照 '+c.baseHigh+' 期。两区全部命中同一注共 '+c.perfect+' 期。';
  $('tableHead').textContent='三种基础方法对比';
  const lines=[],shown=[];
  src.plans.forEach((v,j)=>{
    if(v[0]!==round&&j!==control)return;
    const t=calc(v).counts;
    const rate=rRate(t.up,t.near);
    shown.push(j);
    lines.push(['<button data-choice="'+j+'">'+v[1]+'</button>'+(j===control?' <small>对照</small>':''),t.n,t.high,rDelta(t.high-t.baseHigh),t.full,t.up+' / '+t.near,rate,t.down,t.kept+' / '+t.oldFull,t.dual,t.perfect]);
  });
  $('aTable').innerHTML=table(['方案','有效期','主区≥'+(k-1),'净增','主区全中','升全 / 差一','转化率','降档','保住 / 原全中','双区达标','两区全中'],lines);
  $('aTable').querySelectorAll('tbody tr').forEach((tr,j)=>tr.classList.toggle('focused',shown[j]===primary));
  $('aTable').querySelectorAll('[data-choice]').forEach(btn=>btn.onclick=()=>{
    const index=+btn.dataset.choice;
    if(src.plans[index][0]!==round){$('aRound').value=src.plans[index][0];selectPlans(true)}
    $('aPlan').value=index;evtPage=0;renderReview();
  });
  $('rCaveat').textContent=('当前结果仅作统计参考。')+' 同一批历史上的差异不能证明未来预测优势。';
  drawEvents();
}
function reason(v){
  return v.up?'差一升全':v.down?'差一降档':v.lost?'失去全中':v.gained?'新增全中':v.a===v.b?'持平':v.b>v.a?'提升':'下降';
}
function drawEvents(){
  const {events,src,game}=aView,s=$('eFind').value.trim(),f=$('eFilter').value;
  let list=events.filter(v=>v[f]&&v.id.includes(s)).reverse();
  paginate('eTable',list,evtPage,i=>{evtPage=i;drawEvents()},['期号','日期','开奖号码','对照主区','观察主区','副区全中时的主区最高','变化'],v=>{
    const d=src.lookup.get(v.id);
    return [d.id+(d.flag?' *':''),d.date||'—',balls(d),v.a,v.b,v.d<0?'—':v.d,'<span class="pill '+(v.b>v.a?'good':v.a>v.b?'neg':'faint')+'">'+reason(v)+'</span>'];
  });
}
function exportComparison(){
  const {events,src,p,ref,game,round}=aView;
  const stamp=originLabel();
  save('DrawLab-'+stamp+'-'+game.name+'-对照',[
   '来源,彩种,观察轮次,观察方案,对照轮次,对照方案,期号,日期,对照主区,观察主区,对照副区全中时主区最高,观察副区全中时主区最高,变化,记录说明',
   ...events.map(v=>[stamp,game.name,round,p[1],ref[0],ref[1],v.id,src.lookup.get(v.id).date||'',v.a,v.b,v.e<0?'':v.e,v.d<0?'':v.d,reason(v),src.lookup.get(v.id).flag?'未独立核实':''].join(','))]);
}
$('rSave').onclick=exportComparison;
$('rReset').onclick=()=>{resetReview();renderReview()};
$('aRound').onchange=()=>{selectPlans(true);renderReview()};
for(const id of ['aPlan','aRef','aYear','aSpan','omit'])$(id).onchange=()=>{evtPage=0;renderReview()};
$('eFilter').onchange=$('eFind').oninput=()=>{evtPage=0;drawEvents()};
$('seeClose').onclick=()=>{$('eFilter').value='close';$('eFind').value='';evtPage=0;drawEvents();$('checkRows').scrollIntoView({block:'start'})};
for(const key of ['ssq','dlt'])$(key+'Tab').onclick=()=>{
  if(key===$('game').value)return;
  $('game').value=key;setGame(true);
};
$('rHelp').onclick=()=>modal('如何看这份对照','<div class="help"><p>先选择观察方法和对照，再比较同一期、相同注数下的结果。双区达标必须由同一注同时满足主区最多差一球和副区全中。同一期有多注达标只算一次。</p><p>差一升全率的分母是对照方案主区最高恰好差一球的期数，分子是这些期次中观察方案主区全中的期数。降档统计同一分母内低于原门槛的期次。分母为零时显示横线。</p><p>支持取最近若干可比期。期次追溯中的搜索和筛选只改变明细，导出包含当前对照的所有可比期。</p><p>“副区全中时的主区最高”只统计副区全中的注。横线表示该期没有任何一注副区全中。</p>'+('<p>本页成绩由基础回测产生。可修改基础参数，运行后返回这里比较。</p>')+'</div>');

setGame(true);
