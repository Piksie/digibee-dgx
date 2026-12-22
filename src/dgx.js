/*! DGX sections for digibee.com (Webflow) — v0.1.0
 * Runs only where a [data-dgx="story"] wrapper exists. In the Webflow Designer custom code does not run,
 * so the sections stay static there; on the published page this adds the motion.
 * Webflow layers keep their own #DGX / … classes; this script adds short internal aliases
 * (pcard, pc-art, …) at runtime so the motion code can stay identical to the approved prototype. */
(() => {
'use strict';
const story = document.querySelector('[data-dgx="story"]');
if (!story || story.dataset.dgxReady) return;
story.dataset.dgxReady = '1';
const $$ = (s, r = story) => [...r.querySelectorAll(s)];
const alias = (sel, cls) => $$(sel).forEach(e => e.classList.add(...cls.split(' ')));
alias('[data-dgx="problem"]', 'stack');
alias('.dgx-problem-head', 'st-head');
alias('.dgx-problem-row', 'st-row');
$$('.dgx-problem-row').forEach((r, i) => r.classList.add(i ? 'r2' : 'r1'));
alias('.dgx-problem-card', 'pcard');
alias('.dgx-problem-art', 'pc-art');
alias('.dgx-problem-art-hl', 'pc-art pc-hl');
alias('.dgx-problem-spot', 'pc-spot');
alias('.dgx-problem-copy', 'pc-copy');
alias('.dgx-problem-lead', 'pc-lead');
alias('.dgx-problem-body', 'pc-body');
$$('.dgx-problem-card').forEach(c => { c.dataset.mode = c.dataset.dgxCard; });
// Webflow wraps embed code in a div: lift each drawing so it is the art box's own child
$$('.dgx-problem-art').forEach(a => {
  const svg = a.querySelector('svg'); if (!svg) return;
  const wrap = svg.parentElement; if (wrap !== a) { a.appendChild(svg); if (!wrap.children.length) wrap.remove(); }
});
// the spotlight layer is a copy of the drawing (ids suffixed so gradients and clips stay separate)
$$('.dgx-problem-card').forEach(c => {
  const base = c.querySelector('.dgx-problem-art > svg'), hl = c.querySelector('.dgx-problem-art-hl');
  if (!base || !hl || hl.querySelector('svg')) return;
  const copy = base.cloneNode(true), ids = [...copy.querySelectorAll('[id]')].map(n => n.id);
  copy.querySelectorAll('[id]').forEach(n => { n.id += '_h'; });
  for (const n of copy.querySelectorAll('*')) for (const at of [...n.attributes])
    if (at.value.includes('url(#')) at.value = at.value.replace(/url\(#([^)]+)\)/g, (m, id) => ids.includes(id) ? `url(#${id}_h)` : m);
  hl.appendChild(copy);
});
const css = document.createElement('style');
css.id = 'dgx-motion-css';
css.textContent = `
.dgx-js .st-head h2,.dgx-js .st-head p{opacity:0;transform:translateY(18px);transition:opacity .58s cubic-bezier(.33,0,.2,1) var(--d,0s),transform .83s cubic-bezier(.16,1,.3,1) var(--d,0s)}
.dgx-js .st-head p{--d:.105s}
.dgx-js .st-head.in h2,.dgx-js .st-head.in p{opacity:1;transform:none}
.dgx-js .pcard .pc-art>svg .el{opacity:0;translate:0 -10px;transition:opacity .34s cubic-bezier(.33,0,.2,1) var(--d,0s),translate .56s cubic-bezier(.16,1,.3,1) var(--d,0s)}
.dgx-js .pcard.in .pc-art>svg .el{opacity:1;translate:0 0}
.dgx-js .pc-copy>*{opacity:0;transform:translateY(9px);transition:opacity .46s cubic-bezier(.33,0,.2,1) var(--d,0s),transform .65s cubic-bezier(.16,1,.3,1) var(--d,0s)}
.dgx-js .pcard.in .pc-copy>*{opacity:1;transform:none}
.spawn .dgx-story .pcard .pc-art>svg .el{transition:none}
.dgx-js .arrived .pc-art>svg .el,.dgx-js .arrived .pc-copy>*,.dgx-js .st-head.arrived>*{transition:none!important}
@media (prefers-reduced-motion:reduce){.dgx-js .st-head :is(h2,p),.dgx-js .pcard .pc-art>svg .el,.dgx-js .pc-copy>*{opacity:1;translate:none;transform:none;transition:none}}
`;
document.head.appendChild(css);
story.classList.add('dgx-js');
})();

/* ---- problem cards: hover spotlight (prototype, unchanged) ---- */

const problemHover=new WeakMap();
{
  /* AI stack cards — the hover highlight from "Problem section – hover highlight":
     a feathered spotlight follows the cursor over each card and deepens every shape's own purple,
     while nearby shapes lift and drift apart a little. */
  const still = matchMedia('(prefers-reduced-motion: reduce)');
  const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x);
  const HOV = [], visible=new Set();
const RAMP_FILL = ['#F9F6F0', '#FAF7F4', '#F9F6F7', '#F6F1F8', '#EDE2FF', '#E3D2FF', '#D8C2FF'];
  const RAMP_LINE = ['#ECEAEF', '#E8DDF8', '#CBB3ED', '#AF84EC', '#863CEF', '#6F27E2', '#5B14D0'];
  const HOVER = .75;   // steps up inside the spotlight (about 12% of the ramp)

  /* Motion near the cursor (px). lift: rise · push: drift away from cursor
     rail: slide apart along the rails · layer: extra lift per stacked layer
     pan: whole drawing leans toward the cursor · reach: radius of influence */
  const MODES = {
    rail:    { lift: 5, rail: 9, pan: 4, reach: 190 },
    net:     { lift: 6, pan: 4, reach: 170 },
    rise:    { lift: 11, pan: 4, reach: 170 },
    scatter: { lift: 2, push: 8, pan: 4, reach: 170 },
    stack:   { lift: 3, push: 6, layer: 5, pan: 3, reach: 170 },
  };
  const RAIL = [0.858, 0.513];

  const hex = c => { c = c.trim().toLowerCase(); if (c === 'white') return [255, 255, 255];
    if (!/^#[0-9a-f]{6}$/.test(c)) return null; return [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16)); };
  const mix = (a, b, t) => 'rgb(' + a.map((v, i) => Math.round(v + (b[i] - v) * t)).join(',') + ')';
  const lerp3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const ramps = { fill: RAMP_FILL.map(hex), line: RAMP_LINE.map(hex) };
  // where a colour sits on a ramp (nearest point on the polyline), as a fractional step
  const levelOf = (c, R) => {
    let best = 1e9, lvl = 0;
    for (let i = 0; i < R.length - 1; i++) {
      const a = R[i], d = R[i + 1].map((v, k) => v - a[k]);
      const dd = d.reduce((s, v) => s + v * v, 0) || 1;
      const u = Math.max(0, Math.min(1, c.reduce((s, v, k) => s + (v - a[k]) * d[k], 0) / dd));
      const e = c.reduce((s, v, k) => s + (v - a[k] - d[k] * u) ** 2, 0);
      if (e < best) { best = e; lvl = i + u; }
    }
    return lvl;
  };
  const colourAt = (lvl, R) => { lvl = Math.max(0, Math.min(R.length - 1, lvl));
    const i = Math.min(R.length - 2, Math.floor(lvl)); return lerp3(R[i], R[i + 1], lvl - i); };
  const deepen = (c, line) => { const R = line ? ramps.line : ramps.fill; return mix(c, colourAt(levelOf(c, R) + HOVER, R), 1); };

  // the highlight copy: every colour climbs HOVER steps up its ramp, once, at load
  for (const s of document.querySelectorAll('.pc-hl svg')) {
    for (const n of s.querySelectorAll('[fill],[stroke]')) for (const attr of ['fill', 'stroke']) {
      const v = n.getAttribute(attr), c = v && hex(v);
      if (!c || v === 'white' || n.closest('mask, clipPath')) continue;
      n.setAttribute(attr, deepen(c, attr === 'stroke' || n.tagName === 'ellipse'));
    }
    for (const g of s.querySelectorAll('linearGradient')) {
      const line = !!s.querySelector(`[stroke="url(#${g.id})"]`);
      for (const st of g.querySelectorAll('stop')) {
        const v = st.getAttribute('stop-color'), c = hex(v || '');
        if (!c || v === 'white' || st.getAttribute('stop-opacity') === '0') continue;
        st.setAttribute('stop-color', deepen(c, line));
      }
    }
  }


  for (const el of document.querySelectorAll('.pcard')) {
    const P = MODES[el.dataset.mode];
    const spot = el.querySelector('.pc-spot');
    const arts = [...el.querySelectorAll('.pc-art')];
    const svgs = arts.flatMap(a => [...a.querySelectorAll(':scope > svg')]);
    const sets = svgs.map(s => [...s.querySelectorAll('.el')]);
    const links = svgs.map(s => s.querySelector('.link')).filter(Boolean);
    const vb = svgs[0].viewBox.baseVal;
    let geo = null;                     // card-space geometry, measured lazily (layout can change)
    const measure = () => {
      // the drawing fills the text column's width and hangs from the box's top edge (xMidYMin meet)
      const a = arts[0], bw = a.clientWidth, bh = a.clientHeight, s = Math.min(bw / vb.width, bh / vb.height);
      const ox = a.offsetLeft + (bw - vb.width * s) / 2, oy = a.offsetTop;
      geo = { s, w: el.clientWidth, h: el.clientHeight, spotTop: spot.offsetTop,
        items: sets[0].map((g, i) => { const b = g.getBBox();
          return { cx: ox + (b.x - vb.x + b.width / 2) * s, cy: oy + (b.y - vb.y + b.height / 2) * s, x: b.x, y: b.y }; }) };
    };
    const items = sets[0].map((g, i) => ({ gs: sets.map(s => s[i]), ax: 0, ay: 0, layer: 0 }));
    if (P.layer) {                      // stacked tiles: same column, a few px apart vertically -> layer index
      const bb = sets[0].map(g => g.getBBox());
      const order = bb.map((_, i) => i).sort((a, b) => bb[a].x - bb[b].x || bb[b].y - bb[a].y);
      let prev = null, n = 0;
      for (const i of order) { const it = bb[i];
        n = (prev && Math.abs(prev.x - it.x) < 1.5 && prev.y - it.y > 0 && prev.y - it.y < 10) ? n + 1 : 0;
        items[i].layer = n; prev = it; }
    }
    const LINK = [[372.045, 190.159, 2], [224.088, 108.94, 1], [94.172, 37.617, 0]];
    let tx = -999, ty = -999, cx = -999, cy = -999, px = 0, py = 0, on = false, raf = 0, fresh = true, en = 0;
    // Save the current hover pose while the card releases its artwork. The
    // motion controller can bring those same offsets to zero in either direction.
    let prevTime=0, held=false, gain=1, hasOffset=false, lastPan='';
    function paint(amount) {
      const pan=`translate(${(px*amount).toFixed(2)}px,${(py*amount).toFixed(2)}px)`;
      if(pan!==lastPan){for(const a of arts)a.style.transform=pan;lastPan=pan;}
      for(const it of items){
        const tr=`translate(${(it.ax*amount).toFixed(2)} ${(it.ay*amount).toFixed(2)})`;
        if(it.last===tr)continue;
        it.last=tr;
        for(const n of it.gs)n.setAttribute('transform',tr);
      }
      if(links.length){
        const d='M'+LINK.map(([x,y,k])=>`${(x+items[k].ax*amount).toFixed(2)} ${(y+items[k].ay*amount).toFixed(2)}`).join('L');
        for(const l of links)l.setAttribute('d',d);
      }
    }
    function clear(){
      if(raf)cancelAnimationFrame(raf);
      raf=prevTime=px=py=en=0;on=false;fresh=true;
      el.classList.remove('on');
      if(!hasOffset)return;
      items.forEach(it=>it.ax=it.ay=0);paint(0);hasOffset=false;
    }
    function tick(now){
      raf=0;if(held)return;
      if(!geo)measure();
      const {s,w,h}=geo;if(!s)return;
      const dt=prevTime?Math.max(1,Math.min(50,now-prevTime)):16.7;prevTime=now;
      const f=1-Math.exp(-dt/68),g=1-Math.exp(-dt/(on?98:84));
      // engage: the lift and lean grow in from nothing over ~.45s when the pointer arrives
      en=on?Math.min(1,en+dt/450):Math.max(0,en-dt/450);const ek=on?ease(en):1;
      const amp=.9/s,reach=P.reach*s*1.3;
      cx+=(tx-cx)*f;cy+=(ty-cy)*f;
      if(on){
        spot.style.setProperty('--mx',cx.toFixed(1)+'px');
        spot.style.setProperty('--my',(cy-geo.spotTop).toFixed(1)+'px');
      }
      let busy=on&&(Math.abs(tx-cx)>.2||Math.abs(ty-cy)>.2);
      const wx=on&&!still.matches?Math.max(-1,Math.min(1,2*cx/w-1))*P.pan*ek:0;
      const wy=on&&!still.matches?Math.max(-1,Math.min(1,2*cy/h-1))*P.pan*ek:0;
      if(on&&en<1)busy=true;
      px+=(wx-px)*g;py+=(wy-py)*g;
      busy ||= Math.abs(wx-px)>.04||Math.abs(wy-py)>.04;
      items.forEach((it,i)=>{
        const m=geo.items[i];let dx=0,dy=0;
        if(on&&!still.matches){
          const vx=m.cx-cx,vy=m.cy-cy,d=Math.hypot(vx,vy)||1,k=ease(1-d/reach);
          dy-=(P.lift||0)*k;
          if(P.push){dx+=vx/d*P.push*k;dy+=vy/d*P.push*k*.6;}
          if(P.rail){const sg=Math.sign(vx*RAIL[0]+vy*RAIL[1])||1;dx+=RAIL[0]*sg*P.rail*k;dy+=RAIL[1]*sg*P.rail*k;}
          if(P.layer)dy-=it.layer*P.layer*k;
          dx*=amp*ek;dy*=amp*ek;
        }
        it.ax+=(dx-it.ax)*g;it.ay+=(dy-it.ay)*g;
        busy ||= Math.abs(dx-it.ax)>.02||Math.abs(dy-it.ay)>.02;
      });
      hasOffset=true;paint(1);
      if(busy)raf=requestAnimationFrame(tick);
      else{prevTime=0;if(!on)clear();}
    }
    const kick=()=>{if(!raf&&!held)raf=requestAnimationFrame(tick);};
    const h={el,
      check(p){
        if(held)return;
        if(!geo&&p)measure();
        const r=p&&el.getBoundingClientRect();
        // Include the artwork above the rule without a second bounding-box read.
        const hit=r&&p.x>=r.left&&p.x<=r.right&&p.y>=r.top-44&&p.y<=r.bottom;
        if(hit){
          tx=p.x-r.left;ty=p.y-r.top;
          if(fresh){cx=tx;cy=ty;fresh=false;}
          if(!on){on=true;el.classList.add('on');}
          kick();
        }else if(on){on=false;fresh=true;el.classList.remove('on');kick();}
      },
      fade(k){
        if(k===1){
          if(!held)return;
          held=false;gain=1;spot.style.opacity='';clear();queue();return;
        }
        if(!held){
          held=true;
          if(raf)cancelAnimationFrame(raf);
          raf=0;
          h.alpha=parseFloat(getComputedStyle(spot).opacity)||0;
        }
        if(gain===k)return;
        gain=k;
        if(hasOffset)paint(k);
        if(h.alpha)spot.style.opacity=(h.alpha*k).toFixed(3);
        if(!k){clear();h.alpha=0;}
      },
      reset(){geo=null;if(!held)clear();}
    };
    HOV.push(h);problemHover.set(el,h);
  }
  let last=null,queued=0;
  function queue(){
    if(!queued&&visible.size)queued=requestAnimationFrame(()=>{
      queued=0;for(const h of visible)h.check(last);
    });
  }
  const io=new IntersectionObserver(entries=>{
    for(const entry of entries){
      const h=problemHover.get(entry.target);
      if(entry.isIntersecting)visible.add(h);
      else{visible.delete(h);h.reset();}
    }
    if(last)queue();
  },{rootMargin:'64px 0px'});
  HOV.forEach(h=>io.observe(h.el));
  addEventListener('pointermove',e=>{if(e.pointerType!=='touch'){last={x:e.clientX,y:e.clientY};queue();}},{passive:true});
  addEventListener('scroll',()=>{if(last)queue();},{passive:true});
  const refresh=()=>{HOV.forEach(h=>h.reset());if(last)queue();};
  addEventListener('resize',refresh);document.fonts.ready.then(refresh);
  still.addEventListener('change',refresh);
  function leave(){last=null;queue();}
  document.documentElement.addEventListener('pointerleave',leave);
  addEventListener('blur',leave);
}

/* ---- problem section: entrance + spawn (prototype) ---- */
(() => {
if (!document.querySelector('[data-dgx="story"]')) return;
'use strict';
const root = document.documentElement;
const narrow = matchMedia('(max-width:991px)');
const still = matchMedia('(prefers-reduced-motion:reduce)');
const clamp = (x, a=0, b=1) => Math.min(b, Math.max(a, x));
const lerp = (a,b,t) => a+(b-a)*t;
const fraction = (a,b,t) => clamp((t-a)/(b-a));
const ease = (a,b,t) => {const k=fraction(a,b,t);return k*k*(3-2*k);};
const query = s => document.querySelector(s);
const head = query('[data-dgx=problem] .st-head');
const cards = [...document.querySelectorAll('[data-dgx=problem] .pcard')];
const groups = card => [...card.querySelectorAll('.pc-art > svg')].map(s=>[...s.querySelectorAll('.el')]);

/* Entrance. Give the copy a short lead-in independent of how many paths were
   exported. If we arrive by anchor, show any already-passed cards at once. */
const ordering = new WeakMap();
for (const card of cards) {
  const sets = groups(card), shapes = sets[0];
  const order = shapes.map((el,i)=>({i,top:el.getBBox().y})).sort((a,b)=>a.top-b.top);
  const rank = new Array(shapes.length);
  order.forEach(({i},k)=>rank[i]=k/Math.max(1,shapes.length-1));
  ordering.set(card, {sets,rank});
}
function delays(){
  cards.forEach((card,i)=>{
    const {sets,rank}=ordering.get(card);
    const stagger=narrow.matches?0:(i%3)*.125, spread=Math.min(.40,.024*rank.length);
    for(const set of sets)set.forEach((e,j)=>e.style.setProperty('--d',(stagger+rank[j]*spread).toFixed(3)+'s'));
    [...card.querySelectorAll('.pc-copy > *')].forEach((e,j)=>e.style.setProperty('--d',(stagger+.15+j*.075).toFixed(3)+'s'));
  });
}
delays();
/* problem-motion spawn: each shape out of its parent */
const EO=(()=>{const n=28,pts=[];for(let i=0;i<=n;i++){const x=i/n;pts.push((1-Math.pow(1-x,3.6)).toFixed(4)+' '+(x*100).toFixed(1)+'%');}return 'linear('+pts.join(',')+')';})();
const SINE='cubic-bezier(.37,0,.63,1)';
const spawnPlan=new WeakMap();
function vivid(el){ // how violet a shape's outline is: 0 pale … 1 full
  const n=el.querySelector('[stroke]');let c=n&&n.getAttribute('stroke')||'';
  if(c.startsWith('url(')){const g=el.ownerSVGElement.querySelector(c.slice(5,-1)+' stop');c=g?g.getAttribute('stop-color'):'';}
  const m=/^#([0-9a-f]{6})$/i.exec(c||'');if(!m)return 0;const v=parseInt(m[1],16),r=v>>16,g=v>>8&255,b=v&255;
  return (Math.max(r,g,b)-Math.min(r,g,b))/255;
}
function planFor(card){
  if(spawnPlan.has(card))return spawnPlan.get(card);
  const {sets}=ordering.get(card), shapes=sets[0], svg=shapes[0].ownerSVGElement;
  const box=shapes.map(e=>{const b=e.getBBox();return {x:b.x+b.width/2,y:b.y+b.height/2,b};});
  const mode=card.dataset.mode;
  // root: the most vivid shape (for the staircase, its front-left ground tile, so it can stack up)
  let root=0;
  if(mode==='stack')root=box.reduce((m,b,i)=>b.b.x<box[m].b.x-1||(Math.abs(b.b.x-box[m].b.x)<1&&b.b.y>box[m].b.y)?i:m,0);
  else{let best=-1;shapes.forEach((e,i)=>{const v=vivid(e)-box[i].x*1e-5;if(v>best){best=v;root=i;}});}
  // grow a tree outward: every shape hangs from the nearest shape already placed
  const parent=new Array(shapes.length).fill(-1),depth=new Array(shapes.length).fill(0),placed=[root],left=new Set(shapes.keys());left.delete(root);
  while(left.size){let bi=-1,bp=-1,bd=1e18;
    for(const i of left)for(const j of placed){const d=(box[i].x-box[j].x)**2+(box[i].y-box[j].y)**2;if(d<bd){bd=d;bi=i;bp=j;}}
    parent[bi]=bp;depth[bi]=depth[bp]+1;placed.push(bi);left.delete(bi);}
  const maxD=Math.max(1,...depth);
  // guide lines and links: everything drawn that isn't a shape
  const isGuide=n=>!n.closest('.el,defs,mask,clipPath')&&n.tagName!=='g';
  const guides=[...card.querySelectorAll('.pc-art > svg path, .pc-art > svg line')].filter(isGuide);
  const r=box[root];
  const plan={sets,parent,depth,maxD,root,box,guides:guides.map(g=>{const b=g.getBBox();
    const fromL=r.x<b.x+b.width/2, fromT=r.y<b.y+b.height/2;   // grow away from the root
    return {g,from:`inset(${fromT?0:100}% ${fromL?100:0}% ${fromT?100:0}% ${fromL?0:100}%)`};})};
  spawnPlan.set(card,plan);return plan;
}
const spawning=new Set();
function spawn(card){
  if(still.matches||card.classList.contains('arrived')||!card.classList.contains('pcard'))return;
  const P=planFor(card), row=card.parentElement, idx=[...row.children].filter(c=>c.classList.contains('pcard')).indexOf(card);
  const t0=(narrow.matches?0:idx*.32)*1000, D=950, step=Math.max(60,Math.min(220,1050/P.maxD));
  const anims=[];
  P.sets.forEach(set=>set.forEach((el,i)=>{
    const d=t0+P.depth[i]*step;
    if(i===P.root){
      anims.push(el.animate([{translate:'0px 7px'},{translate:'0px 0px'}],{duration:D,delay:t0,easing:EO,fill:'backwards'}));
    }else{
      const a=P.box[P.parent[i]],b=P.box[i];
      anims.push(el.animate([{translate:`${(a.x-b.x).toFixed(2)}px ${(a.y-b.y).toFixed(2)}px`},{translate:'0px 0px'}],{duration:D,delay:d,easing:EO,fill:'backwards'}));
    }
    anims.push(el.animate([{opacity:0,offset:0},{opacity:0,offset:.12,easing:SINE},{opacity:1,offset:.5},{opacity:1,offset:1}],{duration:D,delay:i===P.root?t0:d,fill:'backwards'}));
    if(card.dataset.mode==='rise'){el.style.transformBox='fill-box';el.style.transformOrigin='50% 100%';
      anims.push(el.animate([{scale:'1 .42'},{scale:'1 1'}],{duration:D*1.15,delay:i===P.root?t0:d,easing:EO,fill:'backwards'}));}
  }));
  for(const {g,from} of P.guides)anims.push(g.animate([{clipPath:from,opacity:.0},{clipPath:'inset(0% 0% 0% 0%)',opacity:1}],
    {duration:step*P.maxD+D*.7,delay:t0+step*.6,easing:'cubic-bezier(.33,.0,.2,1)',fill:'backwards'}));
  // the card's text follows the drawing, line by line
  [...card.querySelectorAll('.pc-copy > *')].forEach((e,j)=>e.style.setProperty('--d',((t0+step*Math.min(P.maxD,3)+j*110)/1000).toFixed(3)+'s'));
  card.dataset.spawn='1';spawning.add(card);
  Promise.all(anims.map(a=>a.finished.catch(()=>{}))).then(()=>{spawning.delete(card);delete card.dataset.spawn;});
  card._spawn=anims;
}
function settleSpawn(card){(card._spawn||[]).forEach(a=>{try{a.finish();}catch(e){}});card._spawn=null;}
if(!still.matches)root.classList.add('spawn');
const entrance = new IntersectionObserver(entries=>{
  for(const entry of entries){
    if(!entry.isIntersecting)continue;
    const el=entry.target;
    if(entry.boundingClientRect.top<innerHeight*.28)el.classList.add('arrived');
    spawn(el);el.classList.add('in');entrance.unobserve(el);
  }
},{rootMargin:'0px 0px 64px 0px'});
for(const el of [head,...cards]){
  if(still.matches)el.classList.add('in');
  else entrance.observe(el);
}

})();
