const $=s=>document.getElementById(s), e=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;"),btn=(s,a)=>'<button '+a+'>'+e(s)+'</button>',get=async u=>{let r=await fetch(u,{cache:'no-store'});if(!r.ok)throw Error(await r.text());return r.json()},cfg=window.config||{};
let rows,M,F,V,tab=0,page=0,hits=[],locked=false,current,query;
async function start(){
 if(cfg.load){({rows,M,F,V}=await cfg.load())}
 else{V=(await get('data/version.json?t='+Date.now())).version;let f;[rows,M,f]=await Promise.all(['papers','monomers','favorites'].map(k=>get('data/'+k+'.json?v='+V)));F=Object.fromEntries(f.favorites.map(x=>[x.id,x]))}
 setup();draw()
}
function opts(k,name,values){return '<option value="">'+name+'</option>'+values.map(x=>'<option value="'+e(x)+'">'+e(k=='mon'?M[x].name:x)+'</option>').join('')}
let selection=null,focusPair=[]
document.querySelector('.bar').prepend(Object.assign(document.createElement('select'),{id:'scope'}))
document.querySelector('nav').innerHTML=['文献库','★ 重点收藏','单体库','材料库','组合矩阵'].map(x=>btn(x,'')).join('')
function setup(){
 let scope=cfg.load&&!cfg.offline?['核心合成','应用研究','待判','争议','排除']:['核心合成','应用研究']
 let vals=k=>[...new Set(rows.flatMap(r=>r[k]||[]).filter(Boolean))].sort()
 $('year').innerHTML=opts('y','全部年份',vals('y').reverse())
 $('more').innerHTML=Object.entries({nature:'研究性质',materialType:'材料类型',topics:'研究方向',state:'单体核实状态',mon:'单体结构',startForm:'起始形态',endForm:'材料形态',route:'引入方式',...cfg.extra}).map(([k,n])=>'<select data-field="'+k+'">'+opts(k,n,k=='mon'?Object.keys(M):vals(k))+'</select>').join('')+'<select data-field="exp">'+opts('exp','有实验数据',unique(rows.flatMap(r=>Object.keys(r.exp||{}))))+'</select>'+(cfg.filters||'')
 $('scope').innerHTML=scope.map(x=>'<option>'+x+'</option>').join('')
 $('scope').onchange=()=>draw()
 $('more').oninput=$('year').onchange=$('q').oninput=()=>draw()
 $('filter').onclick=()=>{$('more').hidden=!$('more').hidden}
 $('reset').onclick=()=>{selection=null;focusPair=[];$('q').value='';setup();draw()}
 document.querySelectorAll('nav button').forEach((b,i)=>b.onclick=()=>{tab=i;$('reset').click()})
}
function tile(k){let m=M[k];return '<div class="tile"><img loading="lazy" data-img="'+k+'" alt="'+e(m.name)+'" src="'+(cfg.img?cfg.img(k):'structures/'+k+'.svg?v='+V)+'"><b>'+e(m.name)+'</b><small>'+e(k+' · '+m.formula)+'</small>'+chemInfo(k)+btn('相关文献','data-rel="'+k+'"')+'</div>'}
function draw(p=0){
 page=p;locked=false;document.querySelector("aside").classList.remove("open");document.querySelectorAll('nav button').forEach((b,i)=>b.classList.toggle('active',i==tab))
 let terms=$('q').value.toLowerCase().trim().split(/\s+/),match=s=>terms.every(w=>s.toLowerCase().includes(w)),filters=[...document.querySelectorAll('[data-field]')]
 hits=rows.filter(r=>(r.bucket||'待判')==$('scope').value&&(!selection||selection.includes(r.id))&&(tab!=1||F[r.id])&&(!$('year').value||r.y==$('year').value)&&filters.every(s=>!s.value||(s.dataset.field=='exp'?Object.keys(r.exp||{}).includes(s.value):s.dataset.field=='mon'?r.refs.includes(s.value):[r[s.dataset.field]].flat().includes(s.value)))&&(!cfg.test||cfg.test(r))&&match([r.h,r.u,r.d,r.j,r.brief,r.m,r.f,r.id,r.topics,r.route,r.exp?.方法,r.samples?.map(v=>v.label),F[r.id]?.publicComment,...r.refs.map(k=>k+' '+M[k].name+' '+M[k].en+' '+M[k].cas)].join(' ')))
 document.querySelector('.grid').style.display=tab>=2?'none':'';for(let k of ['csv','ris','year','filter'])$(k).hidden=tab>=2
 $('gallery').innerHTML='';$('detail').innerHTML=''
 if(tab>=2)$('more').hidden=true
 $('scope').hidden=tab>=2
 $('gallery').style.display=tab===2?'grid':'block'
 if(tab>=2)return explore(match)
 $('count').textContent=hits.length+' 篇'
 $('list').innerHTML=hits.slice(p*20,p*20+20).map((r,i)=>'<article tabindex="0" data-i="'+(p*20+i)+'"><h3>'+(cfg.load&&!cfg.offline?btn(st.notes[r.id]?.fav?'★':'☆','data-private="'+(p*20+i)+'"'):(F[r.id]?'★ ':''))+e(r.brief||r.h)+'</h3>'+e(r.h)+'<p>'+e([r.j,r.y,'首位 '+r.u.split(';')[0],cfg.meta?.(r)].filter(Boolean).join(' · '))+'</p><small>'+e([r.m,r.state,...r.refs.filter(k=>M[k].n).map(k=>M[k].name),r.route,r.d].filter(Boolean).join(' · '))+'</small></article>').join('')||'<p>暂无匹配文献</p>'
 $('pages').innerHTML=hits.length?btn('上一页',p?'':'disabled')+' '+(p+1)+' / '+Math.ceil(hits.length/20)+btn('下一页',(p+1)*20<hits.length?'':'disabled'):''
 $('pages').onclick=a=>{if(a.target.tagName=='BUTTON'){draw(page+(a.target.innerText=='下一页'?1:-1));scrollTo(0,0)}}
 document.querySelectorAll('article').forEach(a=>{let i=+a.dataset.i;a.onmouseenter=()=>{if(!locked&&matchMedia('(hover:hover)').matches)show(i)};a.onclick=ev=>{if(ev.target.dataset.private!=null){let id=hits[i].id;change('note',{id,v:{fav:!st.notes[id]?.fav}});return}locked=true;show(i);$('detail').classList.add('open')};a.onkeydown=b=>{if(b.key=='Enter')a.click()}})
 if(hits.length)show(p*20)
}
window.addEventListener('resize',()=>{if(innerWidth<900&&$('detail').classList.contains('open')){$('detail').classList.remove('open');locked=false}})
function show(i){
 let r=current=hits[i],f=F[r.id];document.querySelectorAll('article').forEach(a=>a.classList.toggle('sel',+a.dataset.i===i))
 $('detail').innerHTML=btn('关闭','class="close" id="hide"')+'<h3>'+e(r.m||r.brief||r.h)+'</h3>'+(locked?btn('解除锁定','id="unlock"'):'')+(f?'<p class="blue">★ 重点文献 '+e(f.publicComment)+'</p>':'')+(cfg.panel?.(r)||'')+chem(r)+"<p>"+e(r.info)+'</p>'+e(r.h)+'<p>'+e(r.u)+'</p><b>'+e(r.j+' · '+r.y)+'</b><p>'+(r.d?'<a target="_blank" rel="noopener" href="https://doi.org/'+encodeURI(r.d)+'">'+e(r.d)+' ↗</a>':'')+'</p>'+e(r.e)+(r.source?.startsWith('https://')?'<p><a target="_blank" rel="noopener" href="'+e(r.source)+'">核对来源 ↗</a></p>':'')
 $('detail').scrollTop=0;$('hide').onclick=()=>{$('detail').classList.remove('open');locked=false};if($('unlock'))$('unlock').onclick=()=>{locked=false;show(i)};cfg.bind?.(r)
}
function modal(s){$('box').innerHTML=btn('关闭','class="close" id="close"')+s;$('close').onclick=()=>$('box').close();$('box').showModal()}
document.addEventListener('click',a=>{let {rel,img}=a.target.dataset;if(rel){if($('box').open)$('box').close();tab=0;$('detail').classList.remove('open');$('reset').click();document.querySelector('[data-field=mon]').value=rel;draw();scrollTo(0,0)}
 if(img){let m=M[img];modal('<h3>'+e(m.name)+'</h3>'+stats(img)+'<img class="big" src="'+e(a.target.src)+'"><p>'+e(m.en+' · '+m.formula+' · CAS '+m.cas)+'</p><a download="'+img+'.svg" href="'+e(a.target.src)+'">下载高清 SVG</a> '+(cfg.editMol?btn('编辑结构','id="editMol"'):''));if(cfg.editMol)$('editMol').onclick=()=>cfg.editMol(img)}})
function download(s,n){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([s],{type:'text/plain;charset=utf-8'}));a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
$('csv').onclick=()=>download('\ufeff'+[['题名','年份','来源','作者','DOI','概括','单体','核实状态','公开推荐'],...hits.map(r=>[r.h,r.y,r.j,r.u,r.d,r.brief,r.refs.map(k=>M[k].name).join(' / '),r.state,F[r.id]?.publicComment])].map(a=>a.map(v=>'"'+String(v||'').replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n'),'COF.csv')
$('ris').onclick=()=>download(hits.map(r=>[['TY',r.c=='期刊文献'?'JOUR':'THES'],['TI',r.h],...r.u.split(';').map(x=>['AU',x]),['T2',r.j],['PY',r.y],['DO',r.d],['ER','']].map(([k,v])=>k+'  - '+v.replace(/[\r\n]/g,' ')).join('\r\n')).join('\r\n\r\n'),'COF.ris')
function chemInfo(k){
 let m=M[k];return '<small>'+e([m.en,'CAS '+m.cas,'Mr '+m.mass,'磺酸基 '+m.n,m.kind+' · 反应位点 '+m.sites,m.salt].join(' · '))+'</small>'
}
function chem(r){
 let cand=r.state==='候选待核实',ss=[...(r.samples||[])].sort((a,b)=>Number(b.pair.join()==focusPair.join())-Number(a.pair.join()==focusPair.join()))
 let info=Object.entries(r.exp||{}).filter(([k,v])=>v)
 return '<p class="blue">'+e([r.bucket,r.nature,r.materialType,...(r.topics||[])].filter(Boolean).join(' · '))+'</p><p>'+e([r.state,r.route,r.startForm&&('起始 '+r.startForm+' → 材料 '+r.endForm)].filter(Boolean).join(' · '))+'</p>'+(!['核心合成','应用研究'].includes(r.bucket)?'<p>'+e(r.reason)+'</p>':'')+(ss.length?ss.map(t=>'<h4>'+e([t.role,t.label||t.family,t.form].join(' · '))+'</h4><div class="tiles">'+t.keys.map(k=>'<div>'+e(k==t.reagent?'后修饰试剂':k=='ADSA'?'封端剂':k=='DHB'?'缺陷调节剂':M[k].n?'磺酸功能组分':M[k].kind+'组分')+tile(k)+'</div>').join('')+'</div>').join(''):'<strong class="warn">'+(cand?'候选结构 · 未确认，禁止作为配方':r.refs.length?'已列组分不代表同一样品的配对':'')+'</strong><div class="tiles">'+r.refs.map(tile).join('')+'</div>')+(info.length?'<h4>实验与表征 · 已摘录字段</h4><dl>'+info.map(([k,v])=>'<dt>'+e(k)+'</dt><dd>'+e(v)+'</dd>').join('')+'</dl>':'')
}
const unique=a=>[...new Set(a.filter(Boolean))]
function links(){return rows.filter(r=>r.bucket==='核心合成'&&r.state==='已核实').flatMap(r=>(r.samples||[]).filter(t=>t.role!=='对照').map(t=>({r,t})))}
function ids(a){return unique(a.map(x=>x.r.id))}
function first(a){return unique(a.map(x=>x.r.y)).sort()[0]||'—'}
function stats(k){
 let a=links().filter(x=>x.t.keys.includes(k))
 return chemInfo(k)+'<p>'+e([ids(a).length+' 篇目标体系 · 最早 '+first(a),'二元配对 '+(unique(a.flatMap(x=>x.t.pair)).filter(v=>v!==k).join('、')||'当前库未检出'),unique(a.flatMap(x=>x.r.topics)).join('、'),unique(a.map(x=>x.r.exp?.方法)).join('、')].filter(Boolean).join(' ｜ '))+'</p>'+chemInfo(k)+btn('相关文献','data-rel="'+k+'"')
}
function explore(match){
 let all=links(),g=$('gallery'),count=$('count'),m=Object.keys(M)
 if(tab===2){
  let keys=m.filter(k=>match([k,M[k].name,M[k].en,M[k].cas,M[k].formula].join(' ')))
  let controls={n:'磺酸基数',salt:'形态',kind:'类型',sites:'反应位点数',scaffold:'骨架'}
  g.innerHTML='<div class="bar wide">'+Object.entries(controls).map(([k,n])=>'<select data-k="'+k+'">'+opts(k,n,unique(m.map(i=>String(M[i][k]))).sort())+'</select>').join('')+'<input type="number" min="0" placeholder="最少目标论文数" id="freq"></div><div class="tiles wide" id="mols"></div>'
  let update=()=>{let found=keys.filter(k=>[...g.querySelectorAll('select')].every(s=>!s.value||String(M[k][s.dataset.k])===s.value)&&ids(all.filter(x=>x.t.keys.includes(k))).length>=Number($('freq').value));count.textContent=found.length+' 种结构（含试剂）';$('mols').innerHTML=found.map(tile).join('')}
  g.firstChild.oninput=update;update();return
 }
 let a=all.filter(({r,t})=>match([r.m,r.h,r.d,t.label,t.family,...t.keys.map(k=>k+' '+M[k].name+' '+M[k].en)].join(' ')))
 let groups=[]
 function jump(list,label){groups.push(list);return btn(label,'data-group="'+(groups.length-1)+'"')}
 if(tab===3){
  let families=unique(a.map(x=>x.t.family)).sort((u,v)=>ids(a.filter(x=>x.t.family===v)).length-ids(a.filter(x=>x.t.family===u)).length)
  count.textContent=families.length+' 个构筑体系 · '+ids(a).length+' 篇有样品映射的论文'
  g.innerHTML='<p>按构筑单元和修饰路径归组。组内盐型、配比和拓扑可能不同，体系数不能代替独立晶体结构数。</p>'+families.map(f=>{let l=a.filter(x=>x.t.family===f);return '<article><h3>'+e(f)+'</h3>'+e(unique(l.flatMap(x=>[x.t.label,x.t.form,x.t.role])).join(' · '))+'<p>'+e(unique(l.flatMap(x=>x.r.topics)).join('、'))+'</p>'+jump(l,ids(l).length+' 篇 · 最早 '+first(l))+'</article>'}).join('')
 }else{
  let pairs=a.filter(x=>x.t.pair.length===2),ax=n=>unique(pairs.map(x=>x.t.pair[n])).sort(),cols=ax(1)
  count.textContent=unique(pairs.map(x=>x.t.pair.join('/'))).length+' 组二元配对 · '+ids(pairs).length+' 篇 · '+unique(pairs.flatMap(x=>x.t.pair.filter(k=>M[k].n))).length+' 种磺酸单体'
  g.innerHTML='<p>行是醛，列是胺。每格依次为论文数、核实配方数、库内最早年份。仅列有核实配对的行列。共聚、后修饰和对照不计入。</p><div class="matrix"><table><thead><tr><th>醛 / 胺</th>'+cols.map(k=>'<th title="'+e(M[k].name)+'">'+e(k)+'</th>').join('')+'</tr></thead><tbody>'+ax(0).map(k=>'<tr><th title="'+e(M[k].name)+'">'+e(k)+'</th>'+cols.map(j=>{let l=pairs.filter(x=>x.t.pair[0]===k&&x.t.pair[1]===j),n=ids(l).length;return n?'<td style="background:rgba(22,107,230,'+Math.min(.65,.12+.1*Math.log(n))+')">'+jump(l,n+' / '+unique(l.map(x=>x.t.family)).length+' / '+first(l))+'</td>':'<td>当前库未检出</td>'}).join('')+'</tr>').join('')+'</tbody></table></div>'
 }
 g.onclick=ev=>{let list=groups[ev.target.dataset.group];if(!list)return;tab=0;$('reset').click();selection=ids(list);focusPair=list[0].t.pair;draw();$('count').textContent+=' · '+(list[0].t.pair.join(' × ')||list[0].t.family);scrollTo(0,0)}
}

start().catch(err=>$('count').textContent='加载失败，请刷新。'+err.message)


