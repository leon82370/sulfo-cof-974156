const $=s=>document.getElementById(s), e=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;"),btn=(s,a)=>'<button '+a+'>'+e(s)+'</button>',get=async u=>{let r=await fetch(u,{cache:'no-store'});if(!r.ok)throw Error(await r.text());return r.json()},cfg=window.config||{};
let rows,M,F,V,tab=0,page=0,hits=[],current,query;
async function start(){
 if(cfg.load){({rows,M,F,V}=await cfg.load())}
 else{V=(await get('data/version.json?t='+Date.now())).version;let f;[rows,M,f]=await Promise.all(['papers','monomers','favorites'].map(k=>get('data/'+k+'.json?v='+V)));F=Object.fromEntries(f.favorites.map(x=>[x.id,x]))}
 if(reviewNav){
  reviewRows=(await get('data/review.json?v='+V)).map(r=>({...r,c:'期刊文献',state:r.group,brief:r.summary,refs:[],bucket:'待核文献'}))
  initReview()
 }
 indexData();setup();draw()
}
function opts(k,name,values){return '<option value="">'+name+'</option>'+values.map(x=>'<option value="'+e(x)+'">'+e(k=='mon'?M[x].name:x)+'</option>').join('')}
let selection=null,focusPair=[]
document.querySelector('.bar').prepend(Object.assign(document.createElement('select'),{id:'scope'}))
document.querySelector('nav').innerHTML=['文献库','★ 我的收藏','单体库','材料库','组合矩阵'].map(x=>btn(x,'')).join('')
function setup(){
 let scope=cfg.load&&!cfg.offline?['核心合成','应用研究','待判','争议','排除']:['核心合成','应用研究']
 let vals=k=>[...new Set((reviewing()?reviewRows:rows).flatMap(r=>r[k]||[]).filter(Boolean))].sort()
 $('year').innerHTML=opts('y','全部年份',vals('y').reverse())
 $('more').innerHTML=Object.entries({nature:'研究性质',materialType:'材料类型',topics:'研究方向',state:'单体核实状态',mon:'单体结构',startForm:'起始形态',endForm:'材料形态',route:'引入方式',...cfg.extra}).map(([k,n])=>'<select data-field="'+k+'">'+opts(k,n,k=='mon'?Object.keys(M):vals(k))+'</select>').join('')+'<select data-field="exp">'+opts('exp','有实验数据',unique(rows.flatMap(r=>Object.keys(r.exp||{}))))+'</select>'+(cfg.filters||'')
 $('scope').innerHTML=scope.map(x=>'<option>'+x+'</option>').join('')
 $('scope').onchange=()=>draw()
 $('more').oninput=$('year').onchange=$('q').oninput=()=>draw()
 $('filter').onclick=()=>document.body.classList.toggle('filters')
 $('reset').onclick=()=>{quick.clear();selection=null;focusPair=[];$('q').value='';setup();draw()}
 document.querySelectorAll('nav button').forEach((b,i)=>b.onclick=()=>{tab=i;shared=false;reviewStar=false;activeGroup=0;$('reset').click()})
}
function tile(k){let m=M[k];return '<div class="tile"><img loading="lazy" data-img="'+k+'" alt="'+e(m.name)+'" src="'+(cfg.img?cfg.img(k):'structures/'+k+'.svg?v='+V)+'"><b>'+e(m.name)+'</b><small>'+e(k+' · '+m.formula)+'</small>'+chemInfo(k)+btn('相关文献','data-rel="'+k+'"')+'</div>'}
function draw(p=0){
 page=p;document.querySelector("aside").classList.remove("open");document.querySelectorAll('nav button').forEach((b,i)=>b.classList.toggle('active',i==tab))
 let terms=$('q').value.toLowerCase().trim().split(/\s+/),match=s=>terms.every(w=>s.toLowerCase().includes(w)),filters=[...document.querySelectorAll('[data-field]')]
 const inReview=reviewing(),catalog=tab>=2&&tab<=4
 if(reviewNav){$('reviewBar').hidden=!inReview;document.body.classList.toggle('inReview',inReview)}
 hits=inReview?reviewMatches(match):rows.filter(r=>refine(r)&&(r.bucket||'待判')==$('scope').value&&(!selection||selection.includes(r.id))&&(tab!=1||(shared?F[r.id]:saved(r)))&&(!$('year').value||r.y==$('year').value)&&filters.every(s=>!s.value||(s.dataset.field=='exp'?Object.keys(r.exp||{}).includes(s.value):s.dataset.field=='mon'?r.refs.includes(s.value):[r[s.dataset.field]].flat().includes(s.value)))&&(!cfg.test||cfg.test(r))&&match([r.h,r.u,r.d,r.j,r.brief,r.m,r.f,r.id,r.topics,r.route,r.exp?.方法,r.samples?.map(v=>v.label),F[r.id]?.publicComment,...r.refs.map(k=>k+' '+M[k].name+' '+M[k].en+' '+M[k].cas)].join(' ')))
 document.querySelector('.grid').style.display=catalog?'none':'';for(let k of ['csv','ris','year','filter'])$(k).hidden=catalog
 hits.sort((a,b)=>inReview&&[2,3].includes($('order').selectedIndex)?Number(b.y)-Number(a.y):rank(a)-rank(b));p=page=Math.min(p,Math.max(0,Math.ceil(hits.length/20)-1));toolbar();starBar();$('detail').classList.remove('full');$('gallery').innerHTML='';$('detail').innerHTML=''
 
 $('scope').hidden=catalog||inReview;updateReviewLink()
 $('gallery').style.display=tab===2?'grid':'block'
 if(catalog)return explore(match)
 $('count').textContent=hits.length+' 篇'
 $('list').innerHTML=hits.slice(p*20,p*20+20).map((r,i)=>'<article tabindex="0" data-i="'+(p*20+i)+'">'+paper(r,p*20+i)+'</article>').join('')||'<p style="padding:16px">'+(tab===1&&!shared&&!rows.some(saved)?'还没有收藏。点击论文旁的星标，在这里查看。':'暂无匹配文献')+'</p>'
 $('pages').innerHTML=hits.length?btn('上一页',p?'':'disabled')+' '+(p+1)+' / '+Math.ceil(hits.length/20)+btn('下一页',(p+1)*20<hits.length?'':'disabled'):''
 $('pages').onclick=a=>{if(a.target.tagName=='BUTTON'){draw(page+(a.target.innerText=='下一页'?1:-1));scrollTo(0,0)}}
 document.querySelectorAll('article').forEach(a=>{let i=+a.dataset.i;a.onmouseenter=()=>{if(current!==hits[i]&&!$('detail').classList.contains('full')&&matchMedia('(hover:hover)').matches)show(i)};a.onclick=ev=>{if(ev.target.closest(".saveStar"))return;if(ev.target.classList.contains("pick"))return;if(ev.target.dataset.private!=null){let id=hits[i].id;change('note',{id,v:{fav:!st.notes[id]?.fav}});return}if(current!==hits[i])show(i);$('detail').classList.add('open')};a.onkeydown=b=>{if(b.key=='Enter'&&b.target===a)a.click()}})
 if(hits.length)show(p*20)
}
window.addEventListener('resize',()=>{if(innerWidth<900&&$('detail').classList.contains('open')){$('detail').classList.remove('open','full')}})
function show(i){
 let r=current=hits[i],f=F[r.id];document.querySelectorAll('article').forEach(a=>a.classList.toggle('sel',+a.dataset.i===i))
 $('detail').innerHTML=btn('关闭','class="close" id="hide"')+'<h3>'+e(r.group?r.h:(r.m||r.brief||r.h))+'</h3>'+(f?'<p class="blue">★ 重点文献 '+e(f.publicComment)+'</p>':'')+details(r)+(cfg.panel?.(r)||'')
 wire(r)
 $('detail').scrollTop=0;$('hide').onclick=()=>{$('detail').classList.remove('open','full')};cfg.bind?.(r)
}
function modal(s){$('box').innerHTML=btn('关闭','class="close" id="close"')+s;$('close').onclick=()=>$('box').close();$('box').showModal()}
document.addEventListener('click',a=>{let {rel,img}=a.target.dataset;if(rel){if($('box').open)$('box').close();tab=0;$('detail').classList.remove('open','full');$('reset').click();document.querySelector('[data-field=mon]').value=rel;draw();scrollTo(0,0)}
 if(img){let m=M[img];modal('<h3>'+e(m.name)+'</h3>'+stats(img)+'<img class="big" src="'+e(a.target.src)+'"><p>'+e(m.en+' · '+m.formula+' · CAS '+m.cas)+'</p><a download="'+img+'.svg" href="'+e(a.target.src)+'">下载高清 SVG</a> '+(cfg.editMol?btn('编辑结构','id="editMol"'):''));if(cfg.editMol)$('editMol').onclick=()=>cfg.editMol(img)}})
function download(s,n){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([s],{type:'text/plain;charset=utf-8'}));a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
$('csv').onclick=()=>download('\ufeff'+[['题名','年份','来源','作者','DOI','概括','单体','核实状态','公开推荐',...(reviewing()?['证据等级','证据定位','待补内容']:[])],...hits.map(r=>[r.h,r.y,r.j,r.u,r.d,r.brief,r.refs.map(k=>M[k].name).join(' / '),r.state,F[r.id]?.publicComment,...(reviewing()?[r.grade,r.loc,r.gap]:[])])].map(a=>a.map(v=>'"'+String(v||'').replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n'),'COF.csv')
$('ris').onclick=()=>download(hits.map(r=>[['TY',r.c=='期刊文献'?'JOUR':'THES'],['TI',r.h],...r.u.split(';').map(x=>['AU',x]),['T2',r.j],['PY',r.y],['DO',r.d],...(r.group?[['N1',r.group+' / '+r.grade+' / '+r.summary]]:[]),['ER','']].map(([k,v])=>k+'  - '+v.replace(/[\r\n]/g,' ')).join('\r\n')).join('\r\n\r\n'),'COF.ris')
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
  $('freq').insertAdjacentHTML('afterend','<select id=sortM><option>默认顺序</option><option>低频优先</option><option>高频优先</option></select>');let update=()=>{let found=keys.slice().sort((a,b)=>[0,1,-1][$('sortM').selectedIndex]*(ids(all.filter(x=>x.t.keys.includes(a))).length-ids(all.filter(x=>x.t.keys.includes(b))).length)).filter(k=>[...g.querySelectorAll('select[data-k]')].every(s=>!s.value||String(M[k][s.dataset.k])===s.value)&&ids(all.filter(x=>x.t.keys.includes(k))).length>=Number($('freq').value));count.textContent=found.length+' 种结构（含试剂）';$('mols').innerHTML=found.map(tile).join('')}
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
 if(tab===4)modes(a.filter(x=>x.t.pair.length===2),jump);g.onclick=ev=>{let list=groups[ev.target.dataset.group];if(!list)return;tab=0;$('reset').click();selection=ids(list);focusPair=list[0].t.pair;draw();$('count').textContent+=' · '+(list[0].t.pair.join(' × ')||list[0].t.family);scrollTo(0,0)}
}

const adminMode=cfg.load&&!cfg.offline, selected=new Set,quick=new Set,nav=document.querySelector('nav'),head=document.querySelector('header'),main=document.querySelector('main')
function icon(path){return '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+path+'"/></svg>'}
head.querySelector('strong').innerHTML=icon('M12 2 3 7v10l9 5 9-5V7L12 2Zm0 4-5 3v6l5 3 5-3M17 9l5-6')+'SulfoCOF'
let paths=['M4 3h16v18H4zM8 3v18M11 8h6M11 12h5','M12 2l3 6 7 1-5 5 1 7-6-3-6 3 1-7-5-5 7-1z','M12 2 3 7v10l9 5 9-5V7zM7 9v6l5 3M17 9l-5-3','M12 3 2 8l10 5 10-5zM2 12l10 5 10-5M2 16l10 5 10-5','M3 3h18v18H3zM3 9h18M3 15h18M9 3v18M15 3v18']
let labels=['文献库','我的收藏','单体库','材料库','组合矩阵']
;[...nav.children].forEach((b,i)=>{b.innerHTML=icon(paths[i])+'<span>'+labels[i]+'</span>';b.title=labels[i]})
head.insertAdjacentHTML('afterbegin','<button id="fold" aria-label="折叠侧栏">'+icon('M3 5h18M3 12h18M3 19h18')+'</button>')
head.insertAdjacentHTML('beforeend','<small>磺酸共价有机框架文献数据库</small>')
let rail=document.createElement('div');rail.id='rail';head.after(rail);rail.append(nav,$('more'));$('more').hidden=false
$('fold').onclick=()=>document.body.classList.toggle('fold')
$('filter').onclick=null
$('q').placeholder='搜索论文、材料、单体、DOI…'
$('q').setAttribute('aria-label','检索');$('q').before(Object.assign(document.createElement('div'),{id:'magnify',innerHTML:icon('M18 10a8 8 0 1 1-16 0 8 8 0 1 1 16 0M16 16l6 6')}))
let controls=$('count').parentElement
controls.before(Object.assign(document.createElement('div'),{id:'quick'}))
controls.insertAdjacentHTML('afterbegin','<b id="heading"></b>')
controls.insertAdjacentHTML('beforeend','<select id="order" aria-label="排序"><option>最新发表</option><option>最早发表</option><option>低频优先</option><option>实验完整度</option><option>收藏优先</option>'+(adminMode?'<option>影响因子</option>':'')+'</select><select id="density" aria-label="密度"><option>标准</option><option>宽松</option><option>紧凑</option></select><button id="tableView">表格</button><button id="compare">对比</button><button id="report">导出</button>')
$('csv').hidden=$('ris').hidden=true
try{$('order').value=localStorage.getItem('sulfo-order')||'最新发表'}catch{}
$('order').onchange=()=>{try{localStorage.setItem('sulfo-order',$('order').value)}catch{}draw()}
$('density').onchange=()=>document.body.dataset.spacing=$('density').selectedIndex
$('tableView').onclick=()=>{$('tableView').textContent=document.body.classList.toggle('tableMode')?'卡片':'表格'}
const qs=['全部文献','单磺酸','双磺酸','已核实','有实验配方','低频单体','直接合成','后修饰']
$('quick').innerHTML=qs.map((q,i)=>btn(q,'data-quick="'+i+'"')).join('')
$('quick').onclick=ev=>{let i=+ev.target.dataset.quick;if(!i&&i!==0)return;if(!i)return $('reset').click();quick.has(i)?quick.delete(i):quick.add(i);draw()}
let freqMap={},molKeys=new Map
function indexData(){
 for(let r of rows){
 let keys=unique((r.state==='已核实'?r.samples||[]:[]).filter(s=>s.role!=='对照').flatMap(s=>s.keys.filter(k=>k!==s.reagent&&M[k].n>0&&M[k].kind!=='后修饰')))
 molKeys.set(r,keys);for(let k of keys)freqMap[k]=(freqMap[k]||0)+1
 }
}
function low(r){if(r.group)return 999;return Math.min(999,...molKeys.get(r).map(k=>freqMap[k]))}
function refine(r){
 let n=molKeys.get(r).map(k=>+M[k].n)
 return (!(quick.has(1)||quick.has(2))||n.some(x=>x<=2&&quick.has(x)))&&(!quick.has(3)||r.state==='已核实')&&(!quick.has(4)||r.exp?.投料)&&(!quick.has(5)||low(r)<=3)&&(!quick.has(6)||/直接合成/.test(r.route))&&(!quick.has(7)||/合成后|接枝/.test(r.route)||r.samples?.some(s=>s.reagent))
}
function rank(r){return [-Number(r.y),Number(r.y),low(r),-Object.keys(r.exp||{}).length,-Number(saved(r)),-Number(r.jp||0)][$('order').selectedIndex]}
function toolbar(){
 $('heading').textContent=labels[tab];$('csv').hidden=$('ris').hidden=true
 for(let k of ['quick','order','density','tableView','compare'])$(k).hidden=reviewing()?k!=='order':tab>1
 $('filter').hidden=reviewing()||tab>1
 if(reviewNav)for(let o of $('order').options)o.hidden=reviewing()&&[2,3].includes(o.index)
 $('more').classList.toggle('gone',tab>1||reviewing())
 for(let b of $('quick').children){let i=+b.dataset.quick;b.setAttribute('aria-pressed',i?quick.has(i):!quick.size);b.title=i===5?'已核实目标论文不超过 3 篇':i===4?'已摘录投料信息':i===1||i===2?'按目标样品中单个已核实单体计，酸式和盐式均含，排除后修饰试剂、对照和候选项':b.textContent}
 document.querySelectorAll('select').forEach(s=>{if(!s.hasAttribute('aria-label'))s.setAttribute('aria-label',s.options[0]?.text||'筛选')})
}
function paper(r,i){
 if(r.group)return reviewPaper(r)
 return '<input class="pick" aria-label="加入对比" type="checkbox" data-pick="'+i+'" '+(selected.has(r)?'checked':'')+'><div class="line"><b>'+e(r.y)+'</b> '+e(r.j)+' · '+e(r.u.split(';')[0])+' '+e(cfg.meta?.(r)||'')+'</div><h3>'+(adminMode?btn(st.notes[r.id]?.fav?'★':'☆','data-private="'+i+'"'):starButton(r,false))+(F[r.id]?'<small class="publicTag">公开重点</small> ':'')+e(r.brief||r.h)+'</h3><div class="english">'+e(r.h)+'</div><div class="tags"><span class="'+(r.state==='已核实'?'ok':'pending')+'">'+e(r.state)+'</span>'+e([r.m,...molKeys.get(r),r.route].filter(Boolean).join('  ·  '))+'</div><small class="doi">'+e(r.d)+'</small>'
}
$('list').addEventListener('change',ev=>{let t=ev.target,r=hits[+t.dataset.pick];if(!r)return;if(t.checked&&selected.size>=5){t.checked=false;return alert('最多对比 5 篇')}t.checked?selected.add(r):selected.delete(r);$('compare').textContent='对比 '+selected.size})
function details(r){
 if(r.group)return reviewDetails(r)
 let arr=r.samples||[],data=Object.entries(r.exp||{}),perf=/BET|孔径|产率|IEC|性能|结构|拓扑|堆积|结晶|稳定|维度|连接键|磺酸基含量/
 let source='<p>'+e(r.e)+'</p><a href="https://doi.org/'+e(r.d)+'" target="_blank" rel="noopener">'+e(r.d)+' ↗</a>'
 let entries=a=>a.length?'<dl>'+a.map(([k,v])=>'<dt>'+e(k)+'</dt><dd>'+e(v)+'</dd>').join('')+'</dl>':'<p>尚未摘录该项数据</p>'
 return (adminMode?'':starButton(r,true))+'<button id="full">全屏</button><div class="line">'+e(r.state)+' · '+e(r.y)+'</div>'+(arr.length>1?'<select id="sample" aria-label="选择样品">'+arr.map((x,i)=>'<option value="'+i+'">'+e(x.role+' · '+(x.label||x.family))+'</option>').join('')+'</select>':'')+'<div id="scheme"></div><div class="tabs">'+['材料概览','实验合成','性能表征'].map((n,i)=>btn(n,'data-pane="'+i+'"')).join('')+'</div><div class="pane">'+entries([['研究内容',r.brief],['引入方式',r.route],['起始形态',r.startForm],['材料形态',r.endForm],['研究方向',r.topics?.join('、')],['说明',r.info||r.reason]].filter(x=>x[1]))+'<details><summary>完整题录</summary>'+e(r.h)+'<p>'+e(r.u)+'</p></details></div><div class="pane" hidden>'+entries(data.filter(x=>!perf.test(x[0])))+(r.exp?.投料?btn('复制论文配方','id="copyMix" '+(/警告|不符/.test(r.exp.投料)?'disabled':'')):'')+'</div><div class="pane" hidden>'+entries(data.filter(x=>perf.test(x[0])))+'</div>'+source
}
function wire(r){
 let panel=$('detail')
 $('full').onclick=()=>{$('full').textContent=panel.classList.toggle('full')?'还原':'全屏'}
 if(r.group)return
 function scheme(){
 let s=r.samples?.[+$('sample')?.value||0],ks=s?.keys||r.refs
 $('scheme').innerHTML=(s?'<div class="line">'+e(s.role+' · '+(s.label||s.family))+'</div>':'<p class="warn">'+(ks.length?'组分待核，未确认配对':'暂无结构')+'</p>')+'<div class="scheme '+(!s||s.reagent?"unverified":"")+'">'+ks.map(k=>'<div title="'+e(M[k].en+' · CAS '+M[k].cas+' · '+M[k].formula)+'"><img tabindex="0" role="button" data-img="'+k+'" src="'+(cfg.img?cfg.img(k):'structures/'+k+'.svg')+'" alt="'+e(M[k].name)+'"><b>'+e(k)+'</b><small>'+e(M[k].name)+'</small><small>'+e(k===s?.reagent?'后修饰试剂':M[k].n?M[k].n+' 个磺酸基':M[k].kind+'类')+'</small></div>').join('')+'</div>'
 }
 scheme();if($('sample'))$('sample').onchange=scheme
 let panes=panel.querySelectorAll('.pane');panel.querySelectorAll('[data-pane]').forEach((b,i)=>b.onclick=()=>{panes.forEach((p,j)=>p.hidden=j!==i);for(let t of b.parentElement.children)t.classList.toggle('active',b===t)})
 panel.querySelector('[data-pane]').click()
 if($('copyMix'))$('copyMix').onclick=async()=>{let t=[r.h,r.d,r.e,...Object.entries(r.exp).map(a=>a.join('  '))].join('\n');try{await navigator.clipboard.writeText(t);$('copyMix').textContent='已复制'}catch{modal('<textarea readonly>'+e(t)+'</textarea>')}}
 if(adminMode){let n=st.notes[r.id]||{};$('note').insertAdjacentHTML('beforebegin','<select id="readState" aria-label="阅读状态">'+['未阅读','正在阅读','已阅读','值得精读','计划复现'].map(t=>'<option>'+t+'</option>').join('')+'</select><input id="custom" placeholder="私人标签">');$('readState').value=n.read||'未阅读';$('custom').value=n.tags||'';for(let id of ['custom','readState'])$(id).oninput=()=>{let v={read:$('readState').value,tags:$('custom').value};st.notes[r.id]={...st.notes[r.id],...v};post('note',{id:r.id,v})}}
}


function report(title,body){modal('<h2>'+title+'</h2>'+btn('打印 / 保存 PDF','id="print"')+body);$('print').onclick=()=>{document.querySelectorAll('dialog img').forEach(i=>i.loading='eager');window.print()}}
$('compare').onclick=()=>{
 if(selected.size<2)return modal('请在文献列表右上角勾选 2–5 篇论文。')
 let rs=[...selected]
 report('文献对比','<div class="scroll"><table>'+['研究','单体','材料','引入方式',...unique(rs.flatMap(r=>Object.keys(r.exp||{}))),'DOI'].map(k=>'<tr><th>'+k+'</th>'+rs.map(r=>'<td>'+(k==='单体'?r.refs.map(x=>'<img alt="'+x+'" width="100" src="'+(cfg.img?cfg.img(x):'structures/'+x+'.svg')+'">'+x).join(' '):e(({研究:r.brief,材料:r.m,引入方式:r.route,DOI:r.d})[k]||r.exp?.[k]||'—'))+'</td>').join('')+'</tr>').join('')+'</table></div>')
}
$('report').onclick=()=>{modal('<h3>导出当前结果</h3>'+(reviewing()?['题录 CSV','题录 RIS']:['题录 CSV','题录 RIS','单体图集','实验摘录','组合矩阵','重点文献']).map((v,i)=>btn(v,'data-export="'+i+'"')).join(''));$('box').querySelectorAll('[data-export]').forEach((b,i)=>b.onclick=()=>{
 $('box').close();if(i<2)return $(i?'ris':'csv').click()
 if(i===4){tab=4;$('reset').click();report('单体组合矩阵',$('gallery').querySelector('.matrix').outerHTML);return}
 let rs=i===5?rows.filter(r=>F[r.id]):reviewing()?hits:tab>=2?rows.filter(r=>r.bucket==='核心合成'):hits
 report(b.textContent,i===2?'<div class="tiles">'+unique(rs.flatMap(r=>r.refs)).map(tile).join('')+'</div>':rs.filter(r=>i===5||r.exp&&Object.keys(r.exp).length).map(r=>'<article><b>'+e(r.brief)+'</b><p>'+e(r.d)+' · '+e(r.e)+'</p>'+e(i===5?F[r.id].publicComment:Object.entries(r.exp).map(x=>x.join(' ')).join(' ｜ '))+'</article>').join('')||'当前没有对应记录')
 })}
function modes(pairs,jump){
 let g=$('gallery'),matrix=g.querySelector('.matrix')
 matrix.insertAdjacentHTML('beforebegin','<div id="switch">'+['热力矩阵','关系网络','组合清单'].map(s=>btn(s,'')).join('')+'</div><div id="alt"></div>')
 let sets=unique(pairs.map(x=>x.t.pair.join(' × '))).map(k=>[k,pairs.filter(x=>x.t.pair.join(' × ')===k)])
 ;[...$('switch').children].forEach((b,i)=>b.onclick=()=>{
 matrix.hidden=!!i;$('alt').innerHTML=''
 if(i===2){$('alt').innerHTML='<select id="by"><option>报道次数</option><option>最早年份</option></select><div id="pairList"></div>';$('by').onchange=()=>$('pairList').innerHTML=sets.sort((a,b)=>$('by').selectedIndex?first(a[1])-first(b[1]):ids(b[1]).length-ids(a[1]).length).map(([k,l])=>'<p>'+jump(l,k+' · '+ids(l).length+' 篇 · '+first(l))+'</p>').join('');$('by').onchange()}
 if(i===1){let nodes=n=>unique(pairs.map(x=>x.t.pair[n])),y=(n,k)=>28+nodes(n).indexOf(k)*42
 $('alt').innerHTML='<svg viewBox="0 0 600 '+(Math.max(nodes(0).length,nodes(1).length)*42+30)+'">'+sets.map(([_,l])=>{let [a,b]=l[0].t.pair;return '<path d="M120 '+y(0,a)+' L480 '+y(1,b)+'" stroke="#6199db" stroke-width="'+(1+Math.log(l.length))+'"><title>'+a+' × '+b+' · '+l.length+'</title></path>'}).join('')+[0,1].map(n=>nodes(n).map(k=>'<text data-rel="'+k+'" x="'+(n?490:30)+'" y="'+(y(n,k)+5)+'">'+k+'</text>').join('')).join('')+'</svg>'}
 })
 matrix.querySelectorAll('th[title]').forEach(t=>{t.onmouseenter=()=>{let k=t.textContent;t.insertAdjacentHTML('beforeend','<img width="145" src="'+(cfg.img?cfg.img(k):'structures/'+k+'.svg')+'">')};t.onmouseleave=()=>t.querySelector('img')?.remove()})
}
document.addEventListener('keydown',ev=>{if(ev.key==='Enter'&&ev.target.dataset.img)ev.target.click();if(ev.key==='Escape'&&!$('box').open)$('hide')?.click()})


let grid=document.querySelector('.grid')
$('list').parentElement.insertAdjacentHTML('beforeend','<div id="resize" tabindex="0" role="separator" aria-label="调整列表宽度" aria-orientation="vertical"></div>')
let widthPct=55
function split(x){widthPct=Math.max(38,Math.min(65,x));grid.style.setProperty('--left',widthPct+'%');$('resize').setAttribute('aria-valuenow',Math.round(widthPct))}
$('resize').onpointerdown=a=>{$('resize').setPointerCapture(a.pointerId)}
$('resize').onpointermove=a=>{if($('resize').hasPointerCapture(a.pointerId))split((a.clientX-grid.getBoundingClientRect().left)*100/grid.clientWidth)}
$('resize').onkeydown=a=>{if(['ArrowLeft','ArrowRight'].includes(a.key))split(widthPct+(a.key==='ArrowLeft'?-3:3))}

let shared=false
const starKey='sulfo-cof-974156:stars:v1'
function readStars(){
 let ids=JSON.parse(localStorage.getItem(starKey)||'[]')
 if(!Array.isArray(ids))throw Error()
 return new Set(ids)
}
let stars=new Set()
try{stars=readStars()}catch{}
function saved(r){return adminMode?!!st.notes[r.id]?.fav:stars.has(r.id)}
function starButton(r,long){
 let on=saved(r),title=on?'取消收藏':'加入我的收藏'
 return '<button type="button" class="saveStar" data-id="'+e(r.id)+'" aria-pressed="'+on+'" aria-label="'+title+'" title="'+title+'">'+icon(paths[1])+(long?(on?'已收藏':'收藏'):'')+'</button>'
}
$('quick').before(Object.assign(document.createElement('div'),{id:'starBar'}))
function starBar(){
 let bar=$('starBar');bar.hidden=tab!==1
 if(tab!==1)return
 bar.innerHTML=btn('我的收藏 '+rows.filter(saved).length,'aria-pressed="'+(!shared&&!reviewStar)+'"')+btn('公开重点 '+Object.keys(F).length,'aria-pressed="'+shared+'"')+(reviewNav?btn('待核收藏 '+reviewRows.filter(saved).length,'aria-pressed="'+reviewStar+'"'):'')+'<small>'+(shared?'公开推荐的文献，所有人可见。':adminMode?'私人收藏仅保存在本机。':'仅保存在当前浏览器，清除网站数据会丢失。')+'</small>'
 ;[...bar.querySelectorAll('button')].forEach((b,i)=>b.onclick=()=>{shared=i===1;reviewStar=i===2;activeGroup=0;$('reset').click()})
}
function updateStars(){
 if(tab===1&&!shared){draw(page);return}
 document.querySelectorAll('.saveStar').forEach(b=>{
 let on=stars.has(b.dataset.id),title=on?'取消收藏':'加入我的收藏'
 b.setAttribute('aria-pressed',on);b.setAttribute('aria-label',title);b.title=title
 if(b.closest('aside'))b.lastChild.textContent=on?'已收藏':'收藏'
 })
 starBar()
}
document.addEventListener('click',ev=>{
 let b=ev.target.closest('.saveStar');if(!b)return
 let id=b.dataset.id
 try{
  let next=readStars()
  if(b.getAttribute('aria-pressed')==='true')next.delete(id);else next.add(id)
  localStorage.setItem(starKey,JSON.stringify([...next]))
  stars=next
 }catch{alert('当前浏览器无法保存收藏，请允许网站存储后重试。');return}
 updateStars()
})
window.addEventListener('storage',ev=>{if(!adminMode&&rows&&(ev.key===starKey||ev.key===null)){try{stars=readStars();updateStars()}catch{}}})

const reviewGroups=['缺原文','证据不足','原文存疑','合成待核','应用研究','对照研究','排除倾向','排除参考']
const reviewHashes=['missing','incomplete','disputed','synthesis','application','controls','screening','excluded']
let reviewRows=[],reviewStar=false,activeGroup=0
const reviewing=()=>tab===5||(tab===1&&reviewStar)
const reviewNav=!cfg.load
function initReview(){
 if(!reviewNav)return
 document.body.classList.add('withReview')
 let b=document.createElement('button')
 b.title='待核文献';b.setAttribute('aria-label','待核文献')
 b.innerHTML=icon('M14 4H4v16h10M8 9h4M8 13h3M20 14a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm-1 3 3 3')+'<span>待核文献</span>'
 nav.append(b);labels.push('待核文献')
 $('quick').after(Object.assign(document.createElement('div'),{id:'reviewBar',hidden:true}))
 let target=reviewHashes.indexOf(location.hash.slice(1))
 if(target>=0||location.hash==='#review'){tab=5;activeGroup=Math.max(target,0)}
 window.addEventListener('hashchange',()=>{
  let i=reviewHashes.indexOf(location.hash.slice(1))
  if(i<0&&location.hash!=='#review'&&location.hash!=='')return
  tab=location.hash?5:0;activeGroup=Math.max(i,0);reviewStar=false;shared=false;$('reset').click()
 })
}
function updateReviewLink(){
 if(!reviewNav)return
 const hash=tab===5?'#'+reviewHashes[activeGroup]:''
 if(location.hash!==hash)history.replaceState(null,'',location.pathname+location.search+hash)
}
function reviewMatches(match){
 let pool=reviewRows.filter(r=>(!reviewStar||saved(r))&&(!$('year').value||r.y===$('year').value)&&match([r.h,r.u,r.d,r.j,r.summary,r.gap,r.grade,r.loc,r.group].join(' ')))
 let groups=reviewGroups.map(g=>pool.filter(r=>r.group===g))
 if(!groups[activeGroup].length&&pool.length)activeGroup=groups.findIndex(a=>a.length)
 const bar=$('reviewBar')
 bar.innerHTML='<div class="reviewGroups" role="group" aria-label="待核分组">'+reviewGroups.map((g,i)=>btn(g+' '+groups[i].length,'data-review="'+i+'" aria-pressed="'+(i===activeGroup)+'" '+(!groups[i].length?'disabled':''))).join('')+'</div><small>待核共 '+reviewRows.length+' 篇 · 分组查看，不计入核心库和组合矩阵</small>'
 bar.onclick=ev=>{let b=ev.target.closest('[data-review]');if(!b)return;activeGroup=+b.dataset.review;draw()}
 return groups[activeGroup]
}
function reviewPaper(r){
 return '<div class="line"><b>'+e(r.y)+'</b> '+e(r.j)+' · '+e(r.u.split(';')[0])+'</div><h3>'+starButton(r,false)+e(r.h)+'</h3><div class="tags"><span class="pending">'+e(r.group)+'</span>'+e(r.grade)+'</div><div class="reviewNote">'+e(r.summary)+'</div><small class="doi">'+e(r.d||'DOI 未确认')+'</small>'
}
function reviewDetails(r){
 const line=(k,v)=>v?'<dt>'+e(k)+'</dt><dd>'+e(v)+'</dd>':''
 let ref=r.d?'<a href="https://doi.org/'+e(r.d)+'" rel="noopener noreferrer" target="_blank">'+e(r.d)+' ↗</a>':'DOI 未确认'
 return starButton(r,true)+'<button id="full">全屏</button><div class="line">'+e(r.group)+' · '+e(r.grade)+'</div><dl>'+line('核查记录',r.summary)+line('待补内容',r.gap)+line('证据定位',r.loc)+line('期刊',[r.j,r.y].join(' · '))+line('作者',r.u)+'</dl><p>'+ref+'</p>'
}

start().catch(err=>$('count').textContent='加载失败，请刷新。'+err.message)


