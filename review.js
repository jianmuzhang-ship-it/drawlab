'use strict';
// A score is the maximum main-zone match on a single ticket.
// dual is the maximum among tickets that also matched the entire second zone.
const Review = (()=>{
  function compare(ids, candidate, reference, k, rows){
    const n=Math.min(candidate[2].length,reference[2].length,ids.length);
    const counts={n:0,near:0,up:0,down:0,kept:0,oldFull:0,full:0,high:0,baseHigh:0,dual:0,perfect:0,
      highPlus:0,highMinus:0,gained:0,lost:0,imp:0,worse:0};
    const events=[];
    for(const i of rows){
      if(i>=n)continue;
      const a=+reference[2][i],b=+candidate[2][i];
      const d=candidate[3][i]==='-'?-1:+candidate[3][i],e=reference[3][i]==='-'?-1:+reference[3][i];
      const close=a===k-1,full=b===k,up=close&&full,down=close&&b<k-1;
      const gained=full&&a<k,lost=a===k&&!full,dual=d>=k-1;
      counts.n++;counts.near+=close;counts.up+=up;counts.down+=down;
      counts.oldFull+=a===k;counts.kept+=a===k&&full;counts.full+=full;
      counts.high+=b>=k-1;counts.baseHigh+=a>=k-1;counts.dual+=dual;counts.perfect+=d===k;
      counts.highPlus+=a<k-1&&b>=k-1;counts.highMinus+=a>=k-1&&b<k-1;
      counts.gained+=gained;counts.lost+=lost;counts.imp+=b>a;counts.worse+=b<a;
      events.push({i,id:ids[i],a,b,d,e,close,full,up,down,gained,lost,dual,change:a!==b,high:Math.max(a,b)>=k-1,all:true});
    }
    return {counts,events};
  }
  function slice(book,tail,omit,year){
    let list=book.ids.map((v,i)=>i).filter(i=>{
      const h=book.lookup.get(book.ids[i]);
      return (!omit||!h.flag)&&(!year||h.date.startsWith(String(year)));
    });
    return tail?list.slice(-tail):list;
  }
  function prepare(raw,game){
    const lookup=new Map(),data=[];
    for(const [id,date,a,b,flag] of raw.history){
      const row={id,date,a,b,flag};lookup.set(id,row);data.push(row);
    }
    if(lookup.size!==raw.history.length||new Set(raw.ids).size!==raw.ids.length||
        !raw.ids.every(q=>lookup.has(q)))throw Error('档案期号不匹配');
    for(const [r,name,hi,both] of raw.plans){
      if(!Number.isInteger(r)||!/^[A-Za-z0-9\u4e00-\u9fa5][A-Za-z0-9\u4e00-\u9fa5 /_-]{0,38}$/.test(name)||
        !hi.length||hi.length>raw.ids.length||hi.length!==both.length||
        !/^[0-6]+$/.test(hi)||!/^[-0-6]+$/.test(both))throw Error('成绩格式错误 '+name);
      for(let i=0;i<hi.length;i++)if(+hi[i]>game.k||both[i]!=='-'&&both[i]>hi[i])throw Error('命中数异常');
    }
    return {...raw,data,lookup};
  }
  function struct(d,prev,g){
    if(g.k===6)return !prev?'—':d.a[1]>prev.a[1]?'升':d.a[1]<prev.a[1]?'降':'平';
    const f=[0,0,0,0,0];d.a.forEach(x=>f[Math.floor((x-1)/7)]++);return f.join('·');
  }
  return {compare,slice,prepare,struct};
})();
if(typeof module!=='undefined')module.exports=Review;
