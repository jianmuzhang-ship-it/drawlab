'use strict';
const $=id=>document.getElementById(id);
const D=DrawLab, colors=['#008779','#7961cd','#de852c'];
const methods=D.methods, dot=j=>'<i class="dot" style="--c:'+colors[j]+'"></i>'+methods[j];
const pad=x=>String(x).padStart(2,'0'), pct=x=>(x*100).toFixed(1)+'%';
const table=(headers,rows)=>'<div class="scroll gap"><table><thead><tr>'+headers.map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map(x=>'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const balls=d=>'<span class="num">'+d.a.map(pad).join(' ')+' <span class="extra">＋ '+d.b.map(pad).join(' ')+'</span></span>';
const sources={};
for(const [id,game] of Object.entries(D.games)) sources[id]={data:D.demo(game),label:'模拟数据',demo:true};
let g,data,o,results,cum,view=0,rolling=false,active=0,historyPage=0;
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
  const windows=[10,20,30,50,60,100,150,200,300].filter(x=>x<data.length);
  options('win',windows,x=>x+' 期',windows.includes(30)?30:windows.at(-1));
  if(reset){
    options('h',D.range(g.k),x=>'≥ '+x+' 个',g.k-2);
    options('e',[0,...D.range(g.l)],x=>x?'≥ '+x+' 个':'不限',1);
    $('tail').value=0;
    $('seed').value=2026;
  }
  historyPage=0;$('query').value='';$('filter').value='all';run();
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
      $('download').disabled=false;
      show(view);
    }catch(err){
      $('error').textContent=err.message;$('error').hidden=false;
      for(const id of ['summary','history','audit'])$(id).hidden=true;
      results=null;
    }finally{$('settings').inert=false;$('import').disabled=$('reset').disabled=false;$('go').textContent='运行回测';$('go').disabled=false}
  },18);
}
function show(i){
  view=i;
  document.querySelectorAll('nav button').forEach((b,j)=>{
    b.classList.toggle('on',i===j);
    if(i===j)$('title').textContent=b.textContent;
  });
  ['summary','history','audit'].forEach((id,j)=>$(id).hidden=i!==j||!results);
  if(!results)return;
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
  $('stats').innerHTML=[['a',g.m,g.main],['b',g.n,g.extra]].map(([k,n,t])=>{
    const counts=D.frequency(data,k,n),mx=Math.max(...counts);
    return '<article class="panel gap"><div class="row"><h2>'+t+'出现频次</h2><small>全部 '+data.length+' 期 · 颜色越深，出现次数越多</small></div><div class="hist">'+counts.map((c,i)=>'<div class="cell" style="background:rgba(12,167,143,'+(.035+.28*c/mx)+')"><b>'+pad(i+1)+'</b><span>'+c+' 次</span><span>'+pct(c/data.length)+'</span></div>').join('')+'</div></article>';
  }).join('');
  paginate('records',data.slice().reverse(),historyPage,p=>{historyPage=p;historyView()},['期号','开奖号码',g.main+'和值','跨度','奇数个数','连号对数','与上期重号'],(d,i)=>[d.id,balls(d),...features(d,data[data.length-2-historyPage*15-i])]);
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
function originLabel(){return sources[$('game').value].demo?'模拟数据':'本地导入'}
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
window.addEventListener('resize',()=>{if(!view)plot()});
setGame(true);
