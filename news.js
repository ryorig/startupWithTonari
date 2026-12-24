/* 隣の高専生ニュース。記事は news/articles.json、写真は news/photos.json と assets/news/ */
(() => {
/* 記事は毎日変わるので、軽いフォント（tools/build-fonts.py）に無い漢字だけを、最初の記事と写真が出た後に Google Fonts から補う */
const showRest=()=>{rest=true;document.querySelector('main.news').classList.add('is-ready');document.querySelectorAll('.news img[data-src]').forEach(i=>{i.src=i.dataset.src;i.removeAttribute('data-src')});dispatchEvent(new Event('news-shown'));const l=document.createElement('link');l.rel='stylesheet';l.href='https://fonts.googleapis.com/css2?family=Noto+Sans+JP:wght@400..900&display=swap';document.head.append(l)};
const afterLead=()=>{const i=$('lead').querySelector('img'),go=()=>afterPaint(showRest);if(!i||i.complete)go();else{i.addEventListener('load',go,{once:true});i.addEventListener('error',go,{once:true})}};
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safe=u=>/^https:\/\//.test(u)?esc(u):'#';
const CATS=['コンテスト','研究・開発','起業','地域・教育','進路・制度','隣の高専生'];
/* 58高専のおおよその位置（緯度,経度） */
const K='函館 41.78 140.8,苫小牧 42.66 141.53,釧路 43.01 144.27,旭川 43.8 142.35,八戸 40.52 141.45,一関 38.92 141.11,仙台 38.27 140.75,秋田 39.76 140.07,鶴岡 38.71 139.79,福島 37.02 140.87,茨城 36.4 140.55,小山 36.31 139.83,群馬 36.38 139.02,木更津 35.38 139.95,東京 35.64 139.3,長岡 37.43 138.88,富山 36.65 137.22,石川 36.67 136.76,福井 35.93 136.17,長野 36.69 138.23,岐阜 35.44 136.66,沼津 35.13 138.87,豊田 35.1 137.15,鳥羽商船 34.48 136.83,鈴鹿 34.85 136.58,舞鶴 35.49 135.44,明石 34.69 134.9,奈良 34.65 135.76,和歌山 33.83 135.17,米子 35.46 133.29,松江 35.5 133.02,津山 35.08 134.01,広島商船 34.25 132.9,呉 34.23 132.6,徳山 34.05 131.84,宇部 33.96 131.27,大島商船 33.94 132.19,阿南 33.9 134.67,香川 34.3 134.01,新居浜 33.95 133.3,弓削商船 34.26 133.2,高知 33.56 133.68,久留米 33.3 130.54,有明 33.01 130.47,北九州 33.82 130.87,佐世保 33.15 129.75,熊本 32.88 130.75,大分 33.24 131.65,都城 31.77 131.08,鹿児島 31.74 130.73,沖縄 26.53 128.03,都立産技 35.6 139.75,大阪公大 34.77 135.63,神戸市立 34.68 135.07,サレジオ 35.57 139.4,国際 36.58 136.64,近大 34.63 136.1,神山まるごと 33.97 134.35'
 .split(',').map(s=>{const[n,a,o]=s.split(' ');return n=='沖縄'?{n,x:770,y:770}:{n,x:(o-129.1)*55.5+10,y:(44.35-a)*66+10}});
let arts=[],meta={},cat='',shown=12;
const wd='日月火水木金土',D=s=>{const[y,m,d]=s.split('-').map(Number);return{y,m,d,w:wd[new Date(y,m-1,d).getDay()]}};
const sort=a=>[...a].sort((x,y)=>y.date<x.date?-1:y.date>x.date?1:x.id<y.id?-1:1);

/* 分野のイラスト。公式サイトと同じ青いシルエット（160×100、中央の100×100が正方形の切り抜き） */
const B='#213a89',M='#5b78c6',L='#c3cfec',W='#fff',town=`<path d="M0 100V70h16V56h20v14h10V62h18v38zM96 100V60h18v10h10V50h20v18h16v32z" fill="${L}" opacity=".7"/>`;
const PIC={
'コンテスト':`${town}<path d="M50 40h42v5H50z" fill="${M}"/><path d="M76 20h7v36h-7z" fill="${B}"/><path d="M47 34h7v14h-7z" fill="${B}"/><path d="M42 48h17l-2 17q-6-4-13 0z" fill="${W}" stroke="${B}" stroke-width="1.6"/><path d="M60 56h42a4 4 0 0 1 4 4v18H56V60a4 4 0 0 1 4-4z" fill="${B}"/><path d="M64 62h16v9H64z" fill="${W}"/><circle cx="69" cy="66.500" r="2" fill="${B}"/><circle cx="75" cy="66.500" r="2" fill="${B}"/><path d="M86 63h13M86 69h9" stroke="${L}" stroke-width="2.400"/><circle cx="66" cy="82" r="8" fill="${B}"/><circle cx="96" cy="82" r="8" fill="${B}"/><circle cx="66" cy="82" r="3" fill="${L}"/><circle cx="96" cy="82" r="3" fill="${L}"/><path d="M79.500 20V10l13 4.500-13 4.500" fill="${M}"/>`,
'研究・開発':`<path d="M20 24h34M20 24v40h22M140 78h-32M140 78V44h-20" fill="none" stroke="${L}" stroke-width="3"/><circle cx="20" cy="64" r="0"/><circle cx="54" cy="24" r="3.500" fill="${L}"/><circle cx="120" cy="44" r="3.500" fill="${L}"/><path d="M70 16h20v5h-3v20l21 37a6 6 0 0 1-5 9H57a6 6 0 0 1-5-9l21-37V21h-3z" fill="${W}" stroke="${B}" stroke-width="2.600" stroke-linejoin="round"/><path d="M64.500 59h31l11 20a4 4 0 0 1-3.500 6H57a4 4 0 0 1-3.500-6z" fill="${B}"/><circle cx="72" cy="72" r="4" fill="${M}"/><circle cx="86" cy="67" r="2.800" fill="${L}"/><circle cx="90" cy="78" r="3.400" fill="${M}"/><circle cx="82" cy="50" r="2.200" fill="${M}"/>`,
'起業':`${town}<g transform="rotate(24 80 48)"><path d="M80 6c13 11 16 27 14 48H66C64 33 67 17 80 6z" fill="${B}"/><path d="M66 38L53 55v13l14-9zM94 38l13 17v13l-14-9z" fill="${M}"/><circle cx="80" cy="32" r="7" fill="${W}"/><circle cx="80" cy="32" r="4" fill="${L}"/><path d="M70 56h20v5H70z" fill="${M}"/><path d="M72 63h16q-1 13-8 21-7-8-8-21z" fill="${L}"/></g>`,
'地域・教育':`${town}<path d="M44 90V50h72v40z" fill="${B}"/><path d="M68 50V34l12-9 12 9v16z" fill="${B}"/><circle cx="80" cy="39" r="5.500" fill="${W}"/><path d="M80 36v3.500l2.500 1.500" stroke="${B}" stroke-width="1.400" fill="none"/><g fill="${L}"><path d="M50 57h9v9h-9zM63 57h9v9h-9zM88 57h9v9h-9zM101 57h9v9h-9zM50 72h9v9h-9zM101 72h9v9h-9z"/></g><path d="M73 90V68h14v22z" fill="${W}"/><path d="M30 90V78" stroke="${B}" stroke-width="2.500"/><circle cx="30" cy="70" r="11" fill="${M}"/><path d="M130 90V80" stroke="${B}" stroke-width="2.500"/><circle cx="130" cy="73" r="9" fill="${M}"/>`,
'進路・制度':`${town}<path d="M77 14h6v78h-6z" fill="${B}"/><path d="M52 22h48l12 9-12 9H52z" fill="${B}"/><path d="M108 47H62l-12 9 12 9h46z" fill="${M}"/><path d="M62 31h30M70 56h30" stroke="${W}" stroke-width="2.600" stroke-linecap="round"/><path d="M66 92q14-8 28 0z" fill="${B}"/>`,
'隣の高専生':`<g fill="${L}"><path d="M22 18h34v26H22zM104 18h34v26h-34z"/></g><circle cx="58" cy="38" r="11" fill="${B}"/><path d="M38 74q0-22 20-22t20 22z" fill="${B}"/><circle cx="102" cy="38" r="11" fill="${M}"/><path d="M82 74q0-22 20-22t20 22z" fill="${M}"/><path d="M42 58h30v17H42z" fill="${W}" stroke="${B}" stroke-width="2"/><path d="M88 58h30v17H88z" fill="${W}" stroke="${B}" stroke-width="2"/><path d="M50 66l4 3-4 3M57 72h7" fill="none" stroke="${B}" stroke-width="1.800"/><path d="M94 71l6-6 5 4 7-7" fill="none" stroke="${B}" stroke-width="1.800"/><path d="M24 76h112v6H24z" fill="${B}"/><path d="M32 82h5v14h-5zM123 82h5v14h-5z" fill="${B}"/>`};
const pic=(c,k,m)=>`<svg class="${k}" viewBox="0 0 160 100" preserveAspectRatio="xMidYMid ${m||'slice'}" aria-hidden="true">${PIC[c]||PIC['地域・教育']}</svg>`;
/* 写真: img/ の中の名前、説明、撮影者、ライセンス。school があるものは、その学校の記事に自動で使う */
let PH={};
const BY={};
const phk=a=>PH[a.photo]?a.photo:(a.schools||[]).map(x=>BY[x]).find(Boolean),cred=p=>`写真：${p.cap} / ${p.by}${p.lic?' ('+p.lic+')':''}`;
/* 一覧の写真は、先頭の写真が出てから読む */
let rest=false;
const shot=(a,k,cr)=>{const n=phk(a);return `<button class="ph ${k}" data-open="${esc(a.id)}" aria-label="${esc(a.title)}を開く${n&&cr?esc(' 写真：'+PH[n].cap):''}">${n?`<img ${k=='big'||rest?'src':'data-src'}="assets/news/${n}${k=='big'?'':'-s'}.webp" ${k=='big'?`srcset="assets/news/${n}-s.webp 480w, assets/news/${n}.webp 800w" sizes="(max-width: 900px) 50vw, 420px" fetchpriority="high"`:'loading="lazy"'} alt="${esc(PH[n].cap)}">${cr?`<span class="cr">${esc('写真：'+PH[n].cap)}</span>`:''}`:pic(a.category,'')}</button>`};
let kept=new Set,view='list';try{kept=new Set(JSON.parse(localStorage.getItem('kosen-keep')||'[]'));view=localStorage.getItem('kosen-view')=='grid'?'grid':'list'}catch{}
const mark=a=>`<button class="keep" data-keep="${esc(a.id)}" aria-pressed="${kept.has(a.id)}"><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3.500 2h9v12L8 10.500 3.500 14z" stroke-linejoin="round"/></svg>${kept.has(a.id)?'保存済み':'保存'}</button>`;
const ago=s=>{const[y,m,d]=s.split('-').map(Number),n=new Date,k=Math.round((new Date(n.getFullYear(),n.getMonth(),n.getDate())-new Date(y,m-1,d))/864e5);return k<=0?'今日':k==1?'昨日':k<31?`${k}日前`:`${y}年${m}月${d}日`};
const T=a=>`<a class="t" href="${safe(a.url)}" data-open="${esc(a.id)}">${esc(a.title)}</a>`,names=a=>(a.schools||[]).map(x=>x+'高専').join('、');

let li=0,near=[];
function lead(dir){const s=sort(arts);if(!s.length){$('lead').innerHTML='<h2>最初の記事を準備しています</h2>';$('three').innerHTML='';$('pick').hidden=true;return}
 const top=s.filter(b=>b.category!='隣の高専生').slice(0,6),n=top.length;li=(li+n)%n;const a=top[li];
 near=s.filter(b=>b.id!=a.id&&((b.schools||[]).some(x=>(a.schools||[]).includes(x))||b.category==a.category)).slice(0,2);
 $('lead').innerHTML=`<p class="sec">トップストーリー</p><div class="${dir?'fade':''}" style="--dx:${dir<0?-14:dir>0?14:0}px"><h2>${T(a)}</h2><p class="meta">${esc(ago(a.date))}　出典 ${esc(a.source)}</p><div class="two"><div><p>${esc(a.summary)}</p>${near.length?`<ul class="line" aria-label="関連する記事">${near.map(b=>`<li><span>${esc(ago(b.date))}</span>${T(b)}</li>`).join('')}</ul>`:''}</div><div>${shot(a,'big',1)}</div></div></div><div class="nstep"><span>${li+1} / ${n}</span><button class="ic" data-step="-1" aria-label="前のトップ記事">${$('dp').innerHTML}</button><button class="ic" data-step="1" aria-label="次のトップ記事">${$('dx').innerHTML}</button></div>`;
 if(dir)return;
 $('three').innerHTML=s.filter(b=>!top.includes(b)&&b.category!='隣の高専生').slice(0,3).map(b=>`<article>${shot(b,'sq')}<div><h2>${T(b)}</h2><p class="meta">${esc(ago(b.date))}　${esc(names(b))}</p></div></article>`).join('');
 const p=s.find(b=>b.category=='隣の高専生');$('pick').hidden=!p;if(p)$('pick').innerHTML=`<div><p class="meta">隣の高専生から</p><h2>${T(p)}</h2><p>${esc(p.summary)}</p><p class="meta" style="margin-top:8px">${esc(ago(p.date))}　出典 ${esc(p.source)}</p></div>${shot(p,'')}`}
/* 記事を開く */
let seq=[],di=0;
function show(dir){const a=arts.find(x=>x.id==seq[di]);if(!a)return;const n=phk(a),p=PH[n],rel=sort(arts).filter(b=>b.id!=a.id&&(b.schools||[]).some(x=>(a.schools||[]).includes(x))).slice(0,3);
 $('dn').textContent=`${di+1} / ${seq.length}`;$('dp').disabled=$('dx').disabled=seq.length<2;
 $('db').innerHTML=`<div class="fade" style="--dx:${dir<0?-14:dir>0?14:0}px">${p?`<img class="dimg" src="assets/news/${n}.webp" alt="${esc(p.cap)}"><p class="dcr">写真：${esc(p.cap)} / <a href="${safe(p.url)}">${esc(p.by)}</a>${p.lic?' ('+esc(p.lic)+')':''}</p>`:pic(a.category,'dimg')}<div class="dbody"><p class="meta">${esc(ago(a.date))}　${esc(a.category)}${names(a)?'　'+esc(names(a)):''}</p><h2 id="dt">${esc(a.title)}</h2><p>${esc(a.summary)}</p><div class="dact"><a class="btn f" href="${safe(a.url)}">元記事を読む</a>${mark(a)}<span class="meta">出典 ${esc(a.source)}</span></div>${rel.length?`<ul class="line" aria-label="同じ学校の記事">${rel.map(b=>`<li><span>${esc(ago(b.date))}</span>${T(b)}</li>`).join('')}</ul>`:''}</div></div>`;$('dlg').scrollTop=0}
const go=d=>{di=(di+d+seq.length)%seq.length;show(d)};
$('dp').onclick=()=>go(-1);$('dx').onclick=()=>go(1);$('dc').onclick=()=>$('dlg').close();
$('dlg').addEventListener('click',e=>{if(e.target==$('dlg'))$('dlg').close()});
$('dlg').addEventListener('keydown',e=>{if(e.key=='ArrowRight')go(1);if(e.key=='ArrowLeft')go(-1)});
document.addEventListener('click',e=>{const st=e.target.closest('[data-step]');if(st){const d=+st.dataset.step;li+=d;lead(d);$('lead').querySelector(`[data-step="${d}"]`).focus();return}
 const k=e.target.closest('[data-keep]');if(k){const id=k.dataset.keep;kept.has(id)?kept.delete(id):kept.add(id);try{localStorage.setItem('kosen-keep',JSON.stringify([...kept]))}catch{}
  document.querySelectorAll(`[data-keep="${CSS.escape(id)}"]`).forEach(b=>{b.setAttribute('aria-pressed',kept.has(id));b.lastChild.textContent=kept.has(id)?'保存済み':'保存'});if(cat=='保存')list();return}
 const o=e.target.closest('[data-open]');if(o&&!e.metaKey&&!e.ctrlKey&&!e.shiftKey){e.preventDefault();const id=o.dataset.open;seq=cur.some(a=>a.id==id)?cur.map(a=>a.id):sort(arts).map(a=>a.id);di=seq.indexOf(id);show(0);if(!$('dlg').open)$('dlg').showModal()}});
let cur=[];
document.querySelector('.view').addEventListener('click',e=>{const b=e.target.closest('button');if(!b)return;view=b.dataset.v;try{localStorage.setItem('kosen-view',view)}catch{}list()});
function side(){const seen=new Map;for(const a of sort(arts))for(const x of a.schools||[])if(!seen.has(x))seen.set(x,a);
 const u=new Set,rows=[...seen].filter(([,a])=>!u.has(a.id)&&u.add(a.id)).slice(0,5);
 $('schools').innerHTML=rows.map(([x,a])=>`<div class="sch"><button data-s="${esc(x)}">${esc(x)}高専</button><p class="meta">${esc(ago(a.date))}</p>${T(a)}</div>`).join('')}
function map(){
 const lim=Date.now()-60*864e5,cnt={};
 for(const a of arts){const[y,m,d]=a.date.split('-');if(+new Date(y,m-1,d)>=lim)for(const s of a.schools||[])cnt[s]=(cnt[s]||0)+1}
 const w=$('map').clientWidth||700,fs=Math.max(17,14*880/w),on=K.filter(k=>cnt[k.n]),used=on.map(k=>[k.x-13,k.y-13,26,26]);
 const hit=(a,b)=>a[0]<b[0]+b[2]&&b[0]<a[0]+a[2]&&a[1]<b[1]+b[3]&&b[1]<a[1]+a[3];
 $('map').innerHTML=`<path d="M690 850V725H870" fill="none" stroke="#c3cde8" stroke-width="3"/>`+K.filter(k=>!cnt[k.n]).map(k=>`<circle class="d" cx="${k.x}" cy="${k.y}" r="9"><title>${k.n}高専</title></circle>`).join('')+
 on.map(k=>{const tw=k.n.length*fs+4,h=fs*1.25;let best;
  for(const r of[18,34,54,78]){for(const[bx,by]of[[k.x+r,k.y-h/2],[k.x-r-tw,k.y-h/2],[k.x-tw/2,k.y+r],[k.x-tw/2,k.y-r-h],[k.x+r*.7,k.y+r*.7],[k.x+r*.7,k.y-r*.7-h]]){const b=[bx,by,tw,h];if(bx>0&&bx+tw<878&&by>0&&by+h<858&&!used.some(u=>hit(u,b))){best=b;break}}if(best)break}
  best=best||[k.x+18,k.y-h/2,tw,h];used.push(best);
  return `<g class="on${$('school').value==k.n?' sel':''}" tabindex="0" role="button" data-s="${k.n}" aria-label="${k.n}高専の記事 ${cnt[k.n]}件"><circle class="hit" cx="${k.x}" cy="${k.y}" r="26"/><circle cx="${k.x}" cy="${k.y}" r="${13+Math.min(cnt[k.n],5)*1.6}"/><text x="${best[0]+2}" y="${best[1]+fs}" font-size="${fs}">${k.n}</text></g>`}).join('')}
function opts(){const v=$('school').value,s=[...new Set(arts.flatMap(a=>a.schools||[]))].sort((a,b)=>a.localeCompare(b,'ja'));if(v&&!s.includes(v))s.push(v);
 $('school').innerHTML='<option value="">すべての学校</option>'+s.map(x=>`<option value="${esc(x)}">${esc(x)}高専</option>`).join('');$('school').value=v}
function list(){
 const s=$('school').value,q=$('q').value.trim().toLowerCase();
 const r=sort(arts).filter(a=>(!cat||(cat=='保存'?kept.has(a.id):a.category==cat))&&(!s||(a.schools||[]).includes(s))&&(!q||[a.title,a.summary,a.source,...(a.schools||[])].join(' ').toLowerCase().includes(q)));
 const on=!!(cat||s||q);$('front').hidden=on;$('lh').textContent=on?[cat=='保存'?'保存した記事':cat,s&&s+'高専',q&&`「${$('q').value.trim()}」`].filter(Boolean).join(' / ')+` ${r.length}件`:'新着';
 cur=r;$('new').classList.toggle('on',on);document.querySelectorAll('.view button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v==view));
 const mt=a=>`<p class="meta">${esc(ago(a.date))}　${esc(a.category)}${names(a)?'　'+esc(names(a)):''}</p>`;
 $('days').className=view=='grid'?'grid':'';
 $('days').innerHTML=r.slice(0,shown).map(a=>view=='grid'?`<article class="card">${shot(a,'')}<h3>${T(a)}</h3>${mt(a)}${mark(a)}</article>`:`<article class="item"><div><h3>${T(a)}</h3><p class="s">${esc(a.summary)}</p>${mt(a)}${mark(a)}</div>${shot(a,'')}</article>`).join('')||`<p class="none">${cat=='保存'?'まだ保存した記事はありません。記事の「保存」を押すと、このブラウザに残ります。':'この条件の記事はまだありません。分野を「総合」に戻してみてください。'}</p>`;
 $('more').hidden=r.length<=shown;
 $('cats').innerHTML=['',...CATS,'保存'].map(c=>`<button aria-pressed="${c==cat}" data-c="${c}">${c=='保存'?'保存した記事':c||'総合'}</button>`).join('')}
function stat(){if(!meta?.updated)return;const[d,t]=meta.updated.split('T'),x=D(d);$('status').textContent=`最終更新 ${x.y}年${x.m}月${x.d}日 ${t.slice(0,5)}`}
const all=()=>{opts();lead();side();map();list();stat()};

$('cats').addEventListener('click',e=>{const b=e.target.closest('button');if(b){cat=b.dataset.c;shown=12;if(!cat){$('school').value='';$('q').value='';map()}list();$('cats').querySelector('[aria-pressed=true]').focus()}});
$('school').addEventListener('change',()=>{shown=12;map();list()});$('q').addEventListener('input',()=>{shown=12;list()});
$('more').addEventListener('click',()=>{shown+=12;list()});
const pick=e=>{const g=e.target.closest('.on');if(!g)return;$('school').value=$('school').value==g.dataset.s?'':g.dataset.s;cat='';shown=12;map();list();$(($('school').value)?'new':'top').scrollIntoView()};
$('schools').addEventListener('click',e=>{const b=e.target.closest('button');if(b){$('school').value=b.dataset.s;cat='';shown=12;map();list();scrollTo(0,0)}});$('map').addEventListener('click',pick);$('map').addEventListener('keydown',e=>{if(e.key=='Enter'||e.key==' '){e.preventDefault();pick(e)}});
let lw=0;const ro=new ResizeObserver(()=>{const w=$('map').clientWidth;if(Math.abs(w-lw)>20){lw=w;map()}});ro.observe($('map'));
const load=f=>fetch(f,{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error(f+' '+r.status);return r.json()});
Promise.all([load('news/articles.json'),load('news/photos.json')]).then(([a,p])=>{
 PH=p;for(const k in PH)if(PH[k].school)BY[PH[k].school]=k;
 arts=a.articles;meta={updated:a.updated};
 $('credits').innerHTML=Object.values(PH).filter(p=>p.lic).map(p=>`<li><a href="${safe(p.url)}">${esc(p.cap)}</a> ${esc(p.by)}、${esc(p.lic)}</li>`).join('');
 all();afterLead();
}).catch(()=>{showRest();$('days').innerHTML='<p class="none">記事を読み込めませんでした。時間をおいて、もう一度開いてください。</p>'});
})();
