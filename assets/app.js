const $=s=>document.getElementById(s), e=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'","&#39;"),btn=(s,a)=>'<button '+a+'>'+e(s)+'</button>',get=async u=>{let r=await fetch(u,{cache:'no-store'});if(!r.ok)throw Error(await r.text());return r.json()},cfg=window.config||{};
let rows,M,F,V,tab=0,page=0,hits=[],locked=false,current,query;
async function start(){
 if(cfg.load){({rows,M,F,V}=await cfg.load())}
 else{V=(await get('data/version.json?t='+Date.now())).version;let f;[rows,M,f]=await Promise.all(['papers','monomers','favorites'].map(k=>get('data/'+k+'.json?v='+V)));F=Object.fromEntries(f.favorites.map(x=>[x.id,x]))}
 setup();draw()
}
function opts(k,name,values){return '<option value="">'+name+'</option>'+values.map(x=>'<option value="'+e(x)+'">'+e(k=='mon'?M[x].name:x)+'</option>').join('')}
function setup(){
 let vals=k=>[...new Set(rows.map(r=>r[k]).filter(Boolean))].sort().reverse()
 $('year').innerHTML=opts('y','全部年份',vals('y'))
 $('more').innerHTML=Object.entries({c:'文献类型',t:'研究方向',state:'单体核实状态',mon:'单体结构',f:'磺酸形态',...cfg.extra}).map(([k,n])=>'<select data-field="'+k+'">'+opts(k,n,k=='mon'?Object.keys(M):vals(k))+'</select>').join('')+(cfg.filters||'')+'<details style="flex-basis:100%;font-size:14px"><summary>核实状态说明</summary>已核实指目标体系的主要构筑单体有文献依据。部分核实仅确认部分组分。待核实的结构仅作候选。暂无数据表示尚缺明确原料信息。原文存疑表示命名、图示或投料描述有疑点。无需核实用于未见独立实验配方的综述或模拟研究。</details>'
 $('more').oninput=$('year').onchange=$('q').oninput=()=>draw()
 $('filter').onclick=()=>{$('more').hidden=!$('more').hidden}
 $('reset').onclick=()=>{$('q').value='';setup();draw()}
 document.querySelectorAll('nav button').forEach((b,i)=>b.onclick=()=>{tab=i;$('reset').click()})
}
function tile(k){let m=M[k];return '<div class="tile"><img loading="lazy" data-img="'+k+'" alt="'+e(m.name)+'" src="'+(cfg.img?cfg.img(k):'structures/'+k+'.svg?v='+V)+'"><b>'+e(m.name)+'</b><small>'+e(k+' · '+m.formula)+'</small>'+btn('相关文献','data-rel="'+k+'"')+'</div>'}
function draw(p=0){
 page=p;locked=false;document.querySelector("aside").classList.remove("open");document.querySelectorAll('nav button').forEach((b,i)=>b.classList.toggle('active',i==tab))
 let terms=$('q').value.toLowerCase().trim().split(/\s+/),match=s=>terms.every(w=>s.toLowerCase().includes(w)),filters=[...document.querySelectorAll('[data-field]')]
 hits=rows.filter(r=>(tab!=1||F[r.id])&&(!$('year').value||r.y==$('year').value)&&filters.every(s=>!s.value||(s.dataset.field=='mon'?r.refs.includes(s.value):r[s.dataset.field]==s.value))&&(!cfg.test||cfg.test(r))&&match([r.h,r.u,r.d,r.j,r.brief,r.m,r.f,r.id,F[r.id]?.publicComment,...r.refs.map(k=>k+' '+M[k].name+' '+M[k].en+' '+M[k].cas)].join(' ')))
 document.querySelector('.grid').style.display=tab==2?'none':'';for(let k of ['csv','ris','year','filter'])$(k).hidden=tab==2
 $('gallery').innerHTML='';$('detail').innerHTML=''
 if(tab==2){let keys=Object.keys(M).filter(k=>match([k,M[k].name,M[k].en,M[k].cas].join(' ')));$('count').textContent=keys.length+' 种单体';$('gallery').innerHTML=keys.map(tile).join('');return}
 $('count').textContent=hits.length+' 篇'
 $('list').innerHTML=hits.slice(p*20,p*20+20).map((r,i)=>'<article tabindex="0" data-i="'+(p*20+i)+'"><h3>'+(F[r.id]?'★ ':'')+e(r.brief||r.h)+'</h3>'+e(r.h)+'<p>'+e([r.j,r.y,r.u.split(';')[0],cfg.meta?.(r)].filter(Boolean).join(' · '))+'</p><small>'+e([r.state,r.f,...r.refs.map(k=>M[k].name),r.d].filter(Boolean).join(' · '))+'</small></article>').join('')||'<p>暂无匹配文献</p>'
 $('pages').innerHTML=hits.length?btn('上一页',p?'':'disabled')+' '+(p+1)+' / '+Math.ceil(hits.length/20)+btn('下一页',(p+1)*20<hits.length?'':'disabled'):''
 $('pages').onclick=a=>{if(a.target.tagName=='BUTTON'){draw(page+(a.target.innerText=='下一页'?1:-1));scrollTo(0,0)}}
 document.querySelectorAll('article').forEach(a=>{let i=+a.dataset.i;a.onmouseenter=()=>{if(!locked&&matchMedia('(hover:hover)').matches)show(i)};a.onclick=()=>{locked=true;show(i);$('detail').classList.add('open')};a.onkeydown=b=>{if(b.key=='Enter')a.click()}})
 if(hits.length)show(p*20)
}
function show(i){
 let r=current=hits[i],f=F[r.id];document.querySelectorAll('article').forEach(a=>a.classList.toggle('sel',+a.dataset.i===i))
 $('detail').innerHTML=btn('关闭','class="close" id="hide"')+'<h3>'+e(r.m||r.brief||r.h)+'</h3>'+(locked?btn('解除锁定','id="unlock"'):'')+(f?'<p class="blue">★ 重点文献 '+e(f.publicComment)+'</p>':'')+(cfg.panel?.(r)||'')+'<p>'+e([r.state==='待核实'?'待核实（下图仅为候选）':r.state,r.f,r.route,r.bond].filter(Boolean).join(' · '))+'</p><div class="tiles">'+r.refs.map(tile).join('')+'</div><p>'+e(r.info)+'</p>'+e(r.h)+'<p>'+e(r.u)+'</p><b>'+e(r.j+' · '+r.y)+'</b><p>'+(r.d?'<a target="_blank" rel="noopener" href="https://doi.org/'+encodeURI(r.d)+'">'+e(r.d)+' ↗</a>':'')+'</p>'+e(r.e)+(r.source?.startsWith('https://')?'<p><a target="_blank" rel="noopener" href="'+e(r.source)+'">核对来源 ↗</a></p>':'')
 $('detail').scrollTop=0;$('hide').onclick=()=>{$('detail').classList.remove('open');locked=false};if($('unlock'))$('unlock').onclick=()=>{locked=false;show(i)};cfg.bind?.(r)
}
function modal(s){$('box').innerHTML=btn('关闭','class="close" id="close"')+s;$('close').onclick=()=>$('box').close();$('box').showModal()}
document.addEventListener('click',a=>{let {rel,img}=a.target.dataset;if(rel){tab=0;$('detail').classList.remove('open');$('reset').click();document.querySelector('[data-field=mon]').value=rel;draw();scrollTo(0,0)}
 if(img){let m=M[img];modal('<h3>'+e(m.name)+'</h3><img class="big" src="'+e(a.target.src)+'"><p>'+e(m.en+' · '+m.formula+' · CAS '+m.cas)+'</p><a download="'+img+'.svg" href="'+e(a.target.src)+'">下载高清 SVG</a> '+(cfg.editMol?btn('编辑结构','id="editMol"'):''));if(cfg.editMol)$('editMol').onclick=()=>cfg.editMol(img)}})
function download(s,n){let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([s],{type:'text/plain;charset=utf-8'}));a.download=n;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),30000)}
$('csv').onclick=()=>download('\ufeff'+[['题名','年份','来源','作者','DOI','概括','单体','核实状态','公开推荐'],...hits.map(r=>[r.h,r.y,r.j,r.u,r.d,r.brief,r.refs.map(k=>M[k].name).join(' / '),r.state,F[r.id]?.publicComment])].map(a=>a.map(v=>'"'+String(v||'').replace(/^\s*[=+@-]/,"'$&").replaceAll('"','""')+'"').join(',')).join('\r\n'),'COF.csv')
$('ris').onclick=()=>download(hits.map(r=>[['TY',r.c=='期刊文献'?'JOUR':'THES'],['TI',r.h],...r.u.split(';').map(x=>['AU',x]),['T2',r.j],['PY',r.y],['DO',r.d],['ER','']].map(([k,v])=>k+'  - '+v.replace(/[\r\n]/g,' ')).join('\r\n')).join('\r\n\r\n'),'COF.ris')
start().catch(err=>$('count').textContent='加载失败，请刷新。'+err.message)

