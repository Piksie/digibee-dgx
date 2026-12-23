/*! DGX sections for digibee.com (Webflow) — v0.4.1
 * Runs only where a [data-dgx="story"] wrapper exists. In the Webflow Designer custom code does not run,
 * so the sections stay static there; on the published page this adds the motion.
 * Webflow layers keep their own #DGX / … classes; this script adds short internal aliases
 * (pcard, pc-art, …) at runtime so the motion code can stay identical to the approved prototype. */
try{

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

const problemHover=new WeakMap();window.__dgxProblemHover=problemHover;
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
  const hoverOK=matchMedia('(min-width:992px) and (hover:hover)');
  addEventListener('pointermove',e=>{if(e.pointerType!=='touch'&&hoverOK.matches){last={x:e.clientX,y:e.clientY};queue();}},{passive:true});
  hoverOK.addEventListener('change',()=>{last=null;HOV.forEach(h=>h.reset());queue();});
  addEventListener('scroll',()=>{if(last)queue();},{passive:true});
  const refresh=()=>{HOV.forEach(h=>h.reset());if(last)queue();};
  addEventListener('resize',refresh);document.fonts.ready.then(refresh);
  still.addEventListener('change',refresh);
  function leave(){last=null;queue();}
  document.documentElement.addEventListener('pointerleave',leave);
  addEventListener('blur',leave);
}


}catch(e){console.error("[dgx]",e);}
try{

/* ---- dark band: quote reveal + Digital Worker cards (prototype script 2, quote and cards) ---- */
(() => {
'use strict';
const dark = document.querySelector('[data-dgx="dark"]');
if (!dark || dark.dataset.dgxReady) return;
dark.dataset.dgxReady = '1';
const motionPref = matchMedia('(prefers-reduced-motion: reduce)');
let reduce = motionPref.matches;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
let dpr = Math.min(devicePixelRatio || 1, 2);
const BAYER = [0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v => (v + .5) / 16);
function hsh(x,y,s){let h=x*374761393+y*668265263+s*2147483647;h=(h^(h>>>13))*1274126177;return((h^(h>>>16))>>>0)/4294967295;}
const sm = t => t * t * (3 - 2 * t);
function vn(x,y,s){const xi=Math.floor(x),yi=Math.floor(y),xf=sm(x-xi),yf=sm(y-yi);const a=hsh(xi,yi,s),b=hsh(xi+1,yi,s),c=hsh(xi,yi+1,s),d=hsh(xi+1,yi+1,s);return a+(b-a)*xf+(c-a)*yf+(a-b-c+d)*xf*yf;}
const fbm = (x,y,s) => vn(x,y,s)*.62 + vn(x*2.03,y*2.03,s+7)*.28 + vn(x*4.1,y*4.1,s+13)*.1;

const css = document.createElement('style');
css.id = 'dgx-dark-css';
css.textContent = `
.dgx-js-dark [data-dgx="quote"] .dgx-quote-bg{opacity:0;transition:opacity .86s ease .15s}
.dgx-js-dark [data-dgx="quote"] .dgx-quote-line{transform:scaleX(0);transform-origin:0 50%;transition:transform .83s cubic-bezier(.65,0,.25,1) var(--d,0s)}
.dgx-js-dark [data-dgx="quote"] .dgx-quote-vline{transform:scaleY(0);transform-origin:50% 0;transition:transform .68s cubic-bezier(.65,0,.25,1) .21s}
.dgx-js-dark [data-dgx="quote"] .dgx-quote-hline{transform:scaleX(0);transform-origin:0 50%;transition:transform .78s cubic-bezier(.65,0,.25,1) .27s}
.dgx-js-dark [data-dgx="qmarks"] .qo{stroke-dasharray:1;stroke-dashoffset:1;transition:stroke-dashoffset .75s cubic-bezier(.45,0,.2,1) var(--d,0s)}
.dgx-js-dark [data-dgx="qmarks"] .ql{stroke-dasharray:1;stroke-dashoffset:1;transition:stroke-dashoffset .32s cubic-bezier(.4,0,.2,1) var(--d,0s)}
.dgx-js-dark [data-dgx="quote"] .dgx-qf{opacity:0;transform:translateY(12px);transition:opacity .52s ease var(--d,0s),transform .78s cubic-bezier(.16,1,.3,1) var(--d,0s)}
.dgx-js-dark [data-dgx="quote"].on .dgx-quote-bg{opacity:1}
.dgx-js-dark [data-dgx="quote"].on .dgx-quote-line,.dgx-js-dark [data-dgx="quote"].on .dgx-quote-hline,.dgx-js-dark [data-dgx="quote"].on .dgx-quote-vline{transform:none}
.dgx-js-dark [data-dgx="quote"].on .qo,.dgx-js-dark [data-dgx="quote"].on .ql{stroke-dashoffset:0}
.dgx-js-dark [data-dgx="quote"].on .dgx-qf{opacity:1;transform:none}
.dgx-js-dark [data-dgx="quote"].arrived .dgx-qf{transition:none}
@media (prefers-reduced-motion:reduce){.dgx-js-dark [data-dgx="quote"] :is(.dgx-quote-bg,.dgx-quote-line,.dgx-quote-hline,.dgx-quote-vline,.dgx-qf,.qo,.ql){opacity:1;transform:none;stroke-dashoffset:0;transition:none}}
`;
document.head.appendChild(css);

/* quote: hairlines draw, the marks trace their outline then the hatch, the words rise */
const quoteEl = dark.querySelector('[data-dgx="quote"]');
if (quoteEl) {
  quoteEl.querySelectorAll('.dgx-quote-line').forEach((l, i) => l.style.setProperty('--d', (i * .1).toFixed(2) + 's'));
  const qf = [...quoteEl.querySelectorAll('.dgx-quote-text > p, .dgx-quote-by')];
  qf.forEach((el, i) => { el.classList.add('dgx-qf'); el.style.setProperty('--d', ['.25s', '.35s', '.46s'][i] || '.46s'); });
  new IntersectionObserver((es, io) => {
    if (!es.some(e => e.isIntersecting)) return;
    if (quoteEl.getBoundingClientRect().top < innerHeight * .32) quoteEl.classList.add('arrived');
    quoteEl.classList.add('on'); io.disconnect();
  }, { rootMargin: '0px 0px 60px 0px' }).observe(quoteEl);
}
dark.classList.add('dgx-js-dark');

/* Digital Worker cards: a very slow, soft dot dither behind each graphic; the cursors hover along the iso axes */
const cards = [...dark.querySelectorAll('.dgx-people-card')].map((el, i) => {
  const art = el.querySelector('.dgx-people-art');
  const cv = document.createElement('canvas'); cv.setAttribute('aria-hidden', 'true'); art.prepend(cv);
  return { el, cv, g: cv.getContext('2d'), seed: 61 + i * 13,
    curs: [...el.querySelectorAll('.dgx-cur')].map((c, j) => ({ el: c, dir: c.dataset.dir, T: 4.6 + ((i * 3 + j) * 1.37) % 2.2, ph: (i * 3 + j) * 1.9 })) };
});
const DIRS = { ne: [.866, -.5, ''], sw: [-.866, .5, ' rotate(180deg)'], nw: [-.866, -.5, ' scaleX(-1)'], se: [.866, .5, ' scaleY(-1)'] };
let cardPhase = 0, cardAcc = 0;
function drawCard(k) {
  const w = k.cv.clientWidth, h = k.cv.clientHeight, P = 12, S = 5, g = k.g;
  if (k.cv.width !== Math.round(w * dpr) || k.cv.height !== Math.round(h * dpr)) { k.cv.width = Math.round(w * dpr); k.cv.height = Math.round(h * dpr); }
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
  const ox = ((w / 2) % P), cols = Math.ceil(w / P), rows = Math.ceil(h / P);
  for (let r = 0; r < rows; r++) { const y = 6 + r * P, fall = .25 + .75 * (1 - smooth(.15, .95, y / h));
    for (let c = 0; c < cols; c++) { const x = ox + c * P - P / 2;
      const n = fbm(c / 5.5 + cardPhase * .6, r / 4.5 - cardPhase * .25, k.seed), th = BAYER[(r & 3) * 4 + (c & 3)] * .7 + hsh(c, r, k.seed) * .3;
      const v = clamp((n - .38) / .34) * fall, a = smooth(th - .12, th + .12, v);
      if (a < .02) continue;
      g.fillStyle = `rgba(62,32,112,${(.32 * a).toFixed(3)})`; g.fillRect(x, y, S, S);
    } }
}
const activeCards = new Set();
let last = 0, cardFrame = 0;
function wakeCards() { if (!cardFrame && activeCards.size && !document.hidden) cardFrame = requestAnimationFrame(frame); }
function frame(now) {
  cardFrame = 0;
  if (!activeCards.size || document.hidden) return;
  const dt = clamp((now - last) / 1000, 0, .05); last = now;
  cardPhase += dt * (reduce ? 0 : .035); cardAcc += dt;
  for (const k of activeCards) {
    if (cardAcc >= 1 / 15 || reduce) drawCard(k);
    for (const c of k.curs) {
      const D = DIRS[c.dir] || DIRS.ne, a = reduce ? 0 : 8.5 * Math.sin(now * .002 * Math.PI / c.T + c.ph);
      c.el.style.transform = `translate(${(D[0] * a).toFixed(2)}px,${(D[1] * a).toFixed(2)}px)${D[2]}`;
    }
  }
  if (cardAcc >= 1 / 15) cardAcc = 0;
  if (!reduce) wakeCards();
}
const cardObserver = new IntersectionObserver(entries => {
  for (const e of entries) {
    const k = cards.find(k => k.el === e.target);
    if (e.isIntersecting) { activeCards.add(k); cardAcc = 1; } else activeCards.delete(k);
  }
  wakeCards();
});
cards.forEach(k => cardObserver.observe(k.el));
addEventListener('resize', () => { dpr = Math.min(devicePixelRatio || 1, 2); cardAcc = 1; wakeCards(); });
document.addEventListener('visibilitychange', wakeCards);
motionPref.addEventListener('change', () => { reduce = motionPref.matches; wakeCards(); });
})();

}catch(e){console.error("[dgx]",e);}
try{

/* ---- How it works (prototype script 4, unchanged apart from the 991px breakpoint) ---- */
(() => {
'use strict';
const frameEl = document.querySelector('[data-dgx="hiw"]');
if (!frameEl || frameEl.dataset.dgxReady || document.getElementById('hiwx')) return;
frameEl.dataset.dgxReady = '1';
frameEl.id = 'hiwx';
frameEl.classList.add('dframe');
const $$ = s => [...frameEl.querySelectorAll(s)];
const MAP = { 'dgx-hiw': 'hw-hiw', 'dgx-hiw-top': 'hw-top', 'dgx-hiw-crumbs': 'hw-crumbs', 'dgx-hiw-sep': 'hw-sep hw-mono',
  'dgx-hiw-checker': 'hw-checker', 'is-dgx-bottom': 'hw-checker-b', 'dgx-hiw-cols': 'hw-cols', 'dgx-hiw-pane': 'hw-pane',
  'dgx-hiw-grain': 'hw-grain', 'dgx-hiw-texts': 'hw-texts', 'dgx-hiw-copy': 'hw-copy', 'dgx-hiw-head': 'hw-head',
  'dgx-hiw-ctl': 'hw-ctl', 'dgx-hiw-bar': 'hw-bar', 'dgx-hiw-tabs': 'hw-tabs', 'dgx-hiw-tail': 'hw-tail' };
for (const k in MAP) $$('.' + k).forEach(e => e.classList.add(...MAP[k].split(' ')));
// Webflow renders the crumbs and tabs as links; the motion code drives real buttons
$$('.dgx-hiw-crumb, .dgx-hiw-tab').forEach(a => {
  const b = document.createElement('button'); b.type = 'button';
  for (const at of [...a.attributes]) if (at.name !== 'href') b.setAttribute(at.name, at.value);
  b.classList.add('hw-mono'); b.innerHTML = a.innerHTML; a.replaceWith(b);
});
$$('.dgx-hiw-bar-fill').forEach(f => f.replaceWith(document.createElement('i')));
const pane = frameEl.querySelector('.hw-pane');
if (!pane) return;
const poster = pane.querySelector('[data-dgx="hiw-poster"]') || pane.querySelector('img');
const cv = document.createElement('canvas'); cv.setAttribute('role', 'img');
cv.setAttribute('aria-label', (poster && poster.alt) || 'How it works');
pane.prepend(cv);
if (poster) poster.style.display = 'none';
const cap = document.createElement('div'); cap.className = 'hw-cap'; cap.setAttribute('aria-live', 'polite');
cap.append(document.createElement('b'), document.createElement('span')); pane.appendChild(cap);
const st = document.createElement('style'); st.id = 'dgx-hiw-css';
st.textContent = `#hiwx{--page:#090014;--line:#1C1230;--muted:#533D73;--crumb:#735997;--desc:#D6C2F7;--lilac:#D9BEFF;--checker:#0F091B;color:var(--lilac);font:16px/1.69 "Noto Sans",system-ui,sans-serif}
#hiwx button{font:inherit;color:inherit;background:none;border:0;padding:0;cursor:pointer}
#hiwx .hw-hiw{--head:101px;padding:50px 0}
#hiwx .hw-top{position:sticky;top:0;z-index:5;background:var(--page)}
#hiwx .hw-crumbs{height:68px;border-top:1px solid var(--line);border-bottom:1px solid var(--line);padding:0 40px;display:flex;align-items:center;gap:24px; overflow-x:auto;scrollbar-width:none;white-space:nowrap}
#hiwx .hw-crumbs::-webkit-scrollbar{display:none}
#hiwx .hw-crumbs>*{flex:none}
#hiwx .hw-mono{font:400 15.45px/1.69 "DM Mono",ui-monospace,monospace;letter-spacing:.02em;text-transform:uppercase;color:var(--crumb)}
#hiwx .hw-crumbs button,#hiwx .hw-tabs button{transition:color .25s ease}
#hiwx .hw-crumbs button:hover,#hiwx .hw-tabs button:hover{color:#8C6FBA}
#hiwx .hw-crumbs button[aria-current=step],#hiwx .hw-tabs button[aria-selected=true]{color:var(--lilac)}
#hiwx .hw-crumbs button[aria-current=step]::before,#hiwx .hw-tabs button[aria-selected=true]::before{content:"[ "}
#hiwx .hw-crumbs button[aria-current=step]::after,#hiwx .hw-tabs button[aria-selected=true]::after{content:" ]"}
#hiwx .hw-crumbs .hw-sep{color:var(--crumb)}
#hiwx .hw-head p{color:var(--desc)}
#hiwx .hw-crumbs button:focus-visible,#hiwx .hw-tabs button:focus-visible{outline:1px solid var(--lilac);outline-offset:4px}
#hiwx .hw-checker{position:relative;height:32px;border-bottom:1px solid var(--line)}
#hiwx .hw-checker::before{content:"";position:absolute;inset:0;background-color:var(--checker);-webkit-mask:repeating-conic-gradient(#000 0 25%,transparent 0 50%) 1px 0/2px 2px;mask:repeating-conic-gradient(#000 0 25%,transparent 0 50%) 1px 0/2px 2px}
#hiwx .hw-cols{display:grid;grid-template-columns:839fr 530fr}
#hiwx .hw-pane{grid-column:1;grid-row:1;position:sticky;top:var(--head);height:calc(100vh - var(--head));height:calc(100svh - var(--head));min-height:520px;align-self:start;overflow:hidden;background:var(--page)}
#hiwx .hw-pane canvas{position:absolute;inset:0;width:100%;height:100%;display:block}
#hiwx .hw-grain{position:absolute;inset:0;pointer-events:none;background:url(https://cdn.jsdelivr.net/gh/Piksie/digibee-dgx@3130e253f75725cec83d584c902b5ac0aa63a1b0/assets/texture.png) 0 0/300px 300px repeat;mix-blend-mode:difference;opacity:.05}
#hiwx .hw-texts{grid-column:2;grid-row:1;border-left:1px solid var(--line)}
#hiwx .hw-copy{height:calc(100vh - var(--head));height:calc(100svh - var(--head));min-height:520px;padding:63.6px;display:flex;flex-direction:column;justify-content:space-between;gap:32px}
#hiwx .hw-copy+.hw-copy{border-top:1px solid var(--line)}
#hiwx .hw-copy .hw-head{display:flex;flex-direction:column;gap:12.5px;max-width:402px}
#hiwx .hw-copy h2{font:500 30.96px/44.11px "Noto Sans",system-ui,sans-serif;letter-spacing:-.02em;color:#fff}
#hiwx .hw-copy p{font:400 16.35px/1.69 "Noto Sans",system-ui,sans-serif;letter-spacing:.01em;color:var(--lilac)}
#hiwx .hw-ctl{display:flex;flex-direction:column;gap:31px;max-width:402px}
#hiwx .hw-bar{position:relative;height:1px;background:var(--muted);transition:opacity .5s ease}
#hiwx .hw-bar i{position:absolute;left:0;top:0;width:100%;height:1px;background:var(--lilac);box-shadow:0 0 8px var(--lilac),0 0 19px var(--lilac)}
#hiwx .hw-tabs{display:flex;gap:19px;flex-wrap:wrap}
#hiwx .hw-cap{position:absolute;left:32px;bottom:28px;max-width:340px;opacity:0;transform:translateY(6px);transition:opacity .45s ease,transform .45s ease;pointer-events:none}
#hiwx .hw-cap.on{opacity:1;transform:none}
#hiwx .hw-cap b{display:block;font:700 18px/1.3 "JetBrains Mono",monospace;color:#F1E9FF;text-transform:uppercase;letter-spacing:.01em}
#hiwx .hw-cap span{display:block;margin-top:8px;font:400 14px/1.55 "Noto Sans",sans-serif;color:#B3A8C9}
#hiwx .hw-tail{height:30vh}
@media (max-width:991px){#hiwx .hw-hiw{--head:85px;padding:24px 0}}
@media (max-width:991px){#hiwx .hw-crumbs{padding:0 16px;height:52px;gap:16px}}
@media (max-width:991px){#hiwx .hw-mono{font-size:13px}}
@media (max-width:991px){#hiwx .hw-cols{grid-template-columns:minmax(0,1fr)}}
@media (max-width:991px){#hiwx .hw-pane{grid-column:1;height:46vh;height:46svh;min-height:0;z-index:2;border-bottom:1px solid var(--line)}}
@media (max-width:991px){#hiwx .hw-texts{grid-column:1;border-left:0;padding-top:46vh;padding-top:46svh}}
@media (max-width:991px){#hiwx .hw-copy{height:auto;min-height:calc(54svh - var(--head) - 24px);min-height:calc(54vh - var(--head) - 24px);padding:24px 20px 28px;gap:28px;justify-content:flex-start}}
@media (max-width:991px){#hiwx .hw-copy h2{font-size:26px;line-height:1.3}}
@media (max-width:991px){#hiwx .hw-copy p{font-size:15px}}
@media (max-width:991px){#hiwx .hw-cap{left:16px;bottom:14px;max-width:calc(100% - 32px)}}
#hiwx{--sp:clamp(24px,7vw,104px)}
#hiwx .hw-slot{display:none}
@media (max-width:991px){#hiwx .hw-top{display:none}#hiwx .hw-hiw{padding:0}#hiwx .hw-cols{display:block}#hiwx .hw-texts{padding-top:0!important;border:0;border-top:1px solid var(--line)!important}
#hiwx .hw-copy{height:auto!important;min-height:0!important;padding:36px var(--sp) 0!important;gap:20px!important;justify-content:flex-start}
#hiwx .hw-slot{display:block;position:relative;margin:0 calc(-1 * var(--sp));height:clamp(340px,96vw,540px);background:#090014 0 0/100% 100% no-repeat;border-top:1px solid var(--line)}
#hiwx .hw-slot>.hw-pane{align-self:stretch!important;justify-self:stretch!important;position:absolute!important;inset:0!important;top:0!important;height:auto!important;min-height:0!important;border:0!important;z-index:1}}
@media (max-width:767px){#hiwx .hw-copy h2{font-size:22px;line-height:1.3}#hiwx .hw-copy p{font-size:14.5px}}
@media (max-width:991px){#hiwx .hw-cap b{font-size:15px}}
@media (max-width:991px){.hw-cap span{font-size:13px}}
#hiwx .hw-hiw{padding:0}
#hiwx .hw-tail{height:120px}
@media (min-width:992px){#hiwx .hw-crumbs{transition:padding-left .45s cubic-bezier(.42,0,.2,1)}}
#hiwx .hw-cap{display:none!important}
#hiwx .hw-ov{position:absolute;inset:0;pointer-events:none;z-index:2}
#hiwx .hw-ov>*{position:absolute;opacity:0;visibility:hidden;translate:0 8px;transition:opacity .6s ease,translate .7s cubic-bezier(.16,1,.3,1),visibility 0s linear .6s}
#hiwx .hw-ov>.on{opacity:1;visibility:visible;translate:0 0;transition:opacity .6s ease .2s,translate .8s cubic-bezier(.16,1,.3,1) .2s,visibility 0s}
#hiwx .hw-ov .hw-tabs{left:calc(var(--gx) + var(--gw) / 2);top:var(--ty);transform:translateX(-50%);display:flex;gap:19px;flex-wrap:nowrap;white-space:nowrap;pointer-events:auto}
#hiwx .hw-ov .hw-bar{left:var(--gx);top:var(--by);width:var(--gw)}
#hiwx .hw-ov .hw-bar i{box-shadow:0 0 8px var(--lilac),0 0 19px var(--lilac)}
#hiwx .hw-copy{justify-content:center}
#hiwx .hw-checker-b{grid-column:1/-1;grid-row:2;position:sticky;bottom:0;z-index:4;height:32px;border-top:1px solid var(--line);border-bottom:1px solid var(--line);background:var(--page)}
@media (max-width:991px){#hiwx .hw-checker-b{display:none}}
#hiwx .hw-bar i{transform-origin:0 50%}
@media(prefers-reduced-motion:reduce){#hiwx .hw-bar{display:none}}`;
document.head.appendChild(st);
{
const HWROOT=document.getElementById('hiwx');
'use strict';
const GRAPHD = {"nodes":[[32.2,18.8,3.95,"#7a31e3"],[40.9,54.8,3.95,"#7a31e3"],[93.7,43.6,3.95,"#7a31e3"],[52.3,1.2,3.8,"#863cef"],[72.5,36.2,3.8,"#863cef"],[35.1,63.1,3.8,"#863cef"],[82,85.4,3.8,"#863cef"],[23.1,-28.4,2.55,"#863cef"],[25.7,-11.3,2.55,"#863cef"],[58.6,-25.5,2.55,"#8e5ed2"],[36.8,2.8,2.55,"#7a31e3"],[14.7,-7.4,2.55,"#6a22d5"],[-7.3,-10.4,3.1,"#af84ec"],[21.7,9.7,2.95,"#af84ec"],[6.4,8.6,2.55,"#863cef"],[-2,18.8,2.8,"#863cef"],[68.3,5.4,2.95,"#af84ec"],[86.2,-15.1,3.1,"#af84ec"],[81.8,15.5,2.55,"#8e5ed2"],[96.4,19.7,2.8,"#863cef"],[107.3,9.3,2.55,"#863cef"],[119.6,-7,2.55,"#863cef"],[120.6,24.1,2.55,"#863cef"],[111.1,37.1,3.1,"#af84ec"],[138.4,35,2.25,"#af84ec"],[152.4,47.4,2.25,"#af84ec"],[144.8,67.5,3.1,"#af84ec"],[162.6,81.5,2.25,"#af84ec"],[151.5,98.6,2.25,"#af84ec"],[141.5,88.2,2.25,"#af84ec"],[125.9,85.6,3.1,"#af84ec"],[130.1,105.6,2.25,"#af84ec"],[115,73.1,2.95,"#af84ec"],[124.5,50.1,2.55,"#863cef"],[106.6,55.9,2.95,"#af84ec"],[101.5,68.2,2.55,"#6a22d5"],[88.3,61.1,2.55,"#7a31e3"],[76.2,48.7,2.95,"#af84ec"],[60.9,48.7,3.1,"#af84ec"],[56.3,23.9,2.95,"#af84ec"],[47.9,33,2.55,"#863cef"],[34.7,39,2.55,"#6a22d5"],[23.3,32.9,2.55,"#7a31e3"],[9.1,35.5,2.8,"#863cef"],[1,42.3,2.95,"#af84ec"],[-24.1,24.8,3.1,"#af84ec"],[-27.3,48,3.1,"#af84ec"],[0.3,55.5,2.95,"#af84ec"],[18.9,52.7,2.55,"#863cef"],[19.4,66.2,2.95,"#af84ec"],[4,75,2.95,"#af84ec"],[-10.1,65.7,2.55,"#863cef"],[-35.9,68,2.55,"#863cef"],[-24,85.4,3.1,"#af84ec"],[13.8,85.4,2.95,"#af84ec"],[-12,99.6,3.1,"#af84ec"],[6.8,101.7,3.1,"#af84ec"],[-13.1,120,2.25,"#af84ec"],[-3.8,134,2.25,"#af84ec"],[7.8,123,2.25,"#af84ec"],[14.7,140.9,2.25,"#af84ec"],[21.2,120.3,3.1,"#af84ec"],[29.1,92.9,2.55,"#8e5ed2"],[35.8,82,2.55,"#7a31e3"],[45.4,97.3,2.95,"#af84ec"],[54,85.2,2.95,"#af84ec"],[54.6,64.5,2.55,"#af84ec"],[64.2,75,2.95,"#af84ec"],[76.7,72.2,2.55,"#863cef"],[97.2,87.7,2.55,"#863cef"],[104.4,104.7,2.55,"#8e5ed2"],[80.2,102.1,3.1,"#af84ec"],[65.1,100.5,2.95,"#af84ec"],[55.6,113.7,2.25,"#af84ec"],[38.9,117,2.25,"#af84ec"],[60.9,126.3,3.1,"#af84ec"],[48.9,128.4,2.25,"#af84ec"],[37.2,134.9,2.25,"#af84ec"],[54,140.9,2.25,"#af84ec"],[73.4,139.5,3.1,"#af84ec"],[73.4,121,2.25,"#af84ec"],[88.6,120.5,2.25,"#af84ec"],[100.2,129.8,2.25,"#af84ec"],[86.4,137.7,2.25,"#af84ec"]],"edges":[[35.9,15.6,48.7,4.4],[24.5,12.1,28.5,15.6],[1.5,18.8,27.3,18.8],[33.6,14.1,35.9,5.9],[16.4,-4.8,29.6,14.8],[26.4,-7.8,31.2,14.0],[23.4,-25.1,25.2,-14.5],[53.4,-3.4,57.9,-22.4],[56.9,2.5,64.7,4.5],[70.7,2.7,83.7,-12.2],[-4.1,-8.2,18.7,7.5],[9.6,9.4,18.0,8.8],[33.5,23.6,39.8,50.0],[37.1,19.9,52.7,23.1],[32.9,23.7,34.4,35.9],[35.9,22.1,45.6,30.9],[36.7,20.7,68.1,34.3],[45.1,52.4,68.4,38.6],[45.6,53.4,57.2,49.8],[45.7,54.0,72.5,49.2],[43.1,50.4,54.7,27.2],[42.4,50.1,46.9,36.1],[35.9,42.0,39.1,50.2],[25.2,35.4,37.8,51.0],[12.1,37.3,36.7,52.2],[4.5,43.4,36.1,53.4],[-20.9,27.0,-2.1,40.2],[3.9,55.5,35.9,54.9],[-23.6,49.0,-3.2,54.6],[22.1,53.1,36.0,54.4],[7.2,73.2,36.5,57.2],[-20.3,84.0,0.5,76.4],[-7.0,55.8,36.0,65.0],[-32.8,67.6,-13.2,66.0],[16.2,58.5,37.5,82.6],[-8.6,97.8,10.6,87.2],[8.3,98.2,12.3,88.8],[-10.9,118.1,4.0,104.3],[7.0,105.6,7.6,120.2],[-11.5,122.3,-5.3,131.7],[8.8,125.6,13.6,138.2],[15.6,138.2,20.1,124.0],[24.0,117.7,42.8,99.9],[36.3,79.0,39.9,59.6],[29.7,89.8,34.1,67.8],[36.4,67.6,44.4,93.8],[42.8,59.3,52.6,81.8],[44.9,57.7,51.9,62.7],[44.5,58.0,61.5,72.6],[45.3,56.9,73.9,70.8],[43.2,97.2,63.4,59.2],[45.6,53.8,88.9,44.6],[74.5,31.9,80.5,18.4],[76.4,33.5,93.5,21.7],[77.0,37.8,89.0,42.0],[59.3,26.1,68.7,33.3],[63.6,45.9,69.2,39.7],[65.0,71.4,71.5,40.8],[94.2,38.6,95.9,23.1],[95.5,39.0,106.1,12.3],[109.2,6.9,117.7,-4.5],[97.8,40.7,118.1,25.9],[98.3,41.8,107.5,38.4],[115.0,36.8,135.6,35.2],[140.5,36.9,150.3,45.6],[146.2,63.9,151.4,50.1],[147.8,69.8,160.3,79.8],[153.1,96.2,161.1,83.8],[143.4,90.2,149.6,96.6],[141.9,85.3,144.2,71.2],[96.7,47.5,123.5,82.5],[126.7,89.3,129.5,102.8],[129.6,86.2,138.8,87.8],[96.6,47.5,112.8,70.0],[118.6,72.4,141.0,68.2],[98.6,44.6,121.4,49.4],[97.3,47.0,103.9,53.2],[108.2,59.2,113.4,69.8],[95.2,48.2,100.6,65.2],[79.8,47.6,89.1,44.9],[83.2,80.8,92.4,48.3],[77.8,75.2,80.2,81.0],[86.7,86.0,94.2,87.1],[85.5,88.5,102.0,102.7],[49.0,96.2,77.5,86.8],[67.3,76.9,77.8,83.0],[61.5,122.5,64.5,104.1],[65.9,104.1,72.5,135.7],[41.5,118.2,57.3,124.8],[41.7,116.4,52.9,114.2],[40.8,119.1,47.0,126.3],[37.4,132.2,38.6,119.8],[40.5,119.4,52.5,138.5],[73.4,123.8,73.4,135.6],[76.2,121.0,85.8,120.6],[90.8,122.3,98.0,128.1],[88.8,136.4,97.8,131.2],[56.9,140.6,83.5,138.0]],"tips":[[25.6,-19.8,1.4],[53.7,-12.6,1.8],[75.7,-5.7,2.29],[-10.5,31.8,-2.53],[-13,49.7,-2.93],[-10.8,78.3,2.79],[-23.2,64.7,3.06],[-4.6,110.2,2.39],[8.9,112.5,-1.61],[-6.9,126.8,0.99],[12.4,130.7,-1.93],[16.9,129.2,-1.26],[32.7,107.7,2.95],[76,25,1.99],[83.2,38.6,-2.8],[93.6,31.4,1.68],[99.1,26.6,-1.46],[111.6,-0.1,2.21],[108.1,31,-0.35],[103.9,41.4,-0.35],[125.1,34.5,3.06],[146.5,40.1,0.73],[147.3,56.2,-1.21],[155.3,73.9,0.67],[155.9,89,-1.0],[147.5,92.4,-2.34],[141.7,77.6,-1.41],[108.7,66.9,0.95],[129.5,96.1,1.37],[134.2,85.8,-2.97],[99.8,54.3,0.75],[129.8,68.9,-0.19],[109.4,45.5,-0.35],[101.9,49.6,0.75],[112.2,64.4,1.11],[98.8,60.4,1.26],[89.7,52.9,-1.29],[84.4,47.5,2.86],[84.3,72.2,-1.96],[90.6,85.1,-3.0],[95.4,95.2,0.15],[61.6,114,1.73],[50.3,120.4,-0.19],[46.6,114.1,2.95],[45,122.2,0.86],[36.6,126.7,1.67],[48.6,134.5,1.01],[63.2,138.6,3.04],[74.6,129.8,1.57],[81,119.5,-0.04],[95.2,124.2,-2.46],[92.4,132.7,2.62]]};
/* palette — straight from the BFX storyboards */
const HL = { top0:'#5a20ab', top1:'#3f127f', l0:'#40167b', l1:'#381669', r0:'#341660', r1:'#381669', stroke:'#8145cd',
  ink:'#a060fa', docF:'rgba(139,62,247,0.17)', docS:'#a060fa', hexF:'rgba(196,153,255,0.2)', mark:'#8b46ff', dash:'#8145cd',
  edge:'rgba(208,185,241,0.5)', tip:'#9a8fb5', n1:'#8f4bff', n2:'#a060fa', n3:'#9145ff' };            // highlighted panel
const FD = { top0:'#19092f', top1:'#0c0417', l0:'#1b0b32', l1:'#150728', r0:'#0e051b', r1:'#0e051b', stroke:'#341762',
  ink:'#371f5d', docF:'rgba(50,21,91,0.17)', docS:'#281546', hexF:'rgba(52,23,98,0.2)', mark:'#341762', dash:'#341762',
  edge:'rgba(55,31,93,1)', tip:'#371f5d', n1:'#371f5d', n2:'#371f5d', n3:'#371f5d' };                 // faded panel
const HEXC = { top0:'#2e1355', top1:'#270e4b', side0:'#210b42', side1:'#18082f', stroke:'#461f83' };
const TAGC = { body:'#2f115a', stroke:'#6b3bb0', text:'#c297ff' };
const NET = { line:'#3E1973', pulse:'#6B10EB', label:'#d5b8ff' };
const DOC_HOVER = '#B18AF7';

/* =========================================================================
   MATH
   ========================================================================= */
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x));
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;
const easeOut=t=>1-Math.pow(1-t,3);
const lin=t=>t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const seg=(T,a,b,fn=ease)=>fn(clamp((T-a)/(b-a)));
const lerp=(a,b,t)=>a+(b-a)*t;
const lerp2=(p,q,t)=>[lerp(p[0],q[0],t),lerp(p[1],q[1],t)];
const add=(p,...q)=>q.reduce((s,v)=>[s[0]+v[0],s[1]+v[1]],p);
const pc=c=>{if(c[0]==='#')return [parseInt(c.slice(1,3),16),parseInt(c.slice(3,5),16),parseInt(c.slice(5,7),16),1];const m=c.match(/[\d.]+/g).map(Number);return [m[0],m[1],m[2],m[3]??1];};
const mixCol=(a,b,t)=>{if(t<=0)return a;if(t>=1)return b;const A=pc(a),B=pc(b);const v=A.map((x,i)=>x+(B[i]-x)*t);return `rgba(${Math.round(v[0])},${Math.round(v[1])},${Math.round(v[2])},${v[3].toFixed(3)})`;};
const style=f=>{const o={};for(const k in HL)o[k]=mixCol(HL[k],FD[k],clamp(f));o.topA=lerp(0.7,1,clamp(f));return o;};
function keyAt(T,v0,keys){let v=v0;for(const [a,b,to] of keys){if(T<=a)break;v=lerp(v,to,seg(T,a,b));}return v;}
const pingpong=(u,dur)=>0.5-0.5*Math.cos(Math.PI*u/dur);          // eased back and forth, 0 → 1 → 0
/* =========================================================================
   GEOMETRY — storyboard px. Panel content still comes from the earlier
   storyboards in their own units ("old" units), scaled onto the new panels.
   ========================================================================= */
const GX=1.386, GY=1.334;                       // old units → storyboard px (fitted to the panel edges)
const PX0=232.09, PY_REST=621.81;               // panel's left top-face corner when it sits on the hex
const toOld=L=>[74.6+(L[0]-PX0)/GX,149.3+(L[1]-PY_REST)/GY];
const oldToF=p=>[PX0+(p[0]-74.6)*GX,PY_REST+(p[1]-149.3)*GY];
const PT=[111.52,-57.81], PR=[287.35,32.92], PB=[175.11,90.87], PH=14.8;   // panel: top, right, bottom corners; thickness
const HEX_TOP=[[211.5,738.6],[435.9,769.4],[599.9,684.2],[539.7,568.6],[315.2,538],[151.2,622.9]], HEX_H=14.8;
const E1=[80.1,-43.2], E2=[126.8,68.3];         // old panel edges (for the content helpers)
const U1=[0.8800,-0.4746], U2=[0.8802,0.4741];
const FC=[375,640];                             // storyboard point that sits at the panel's centre

/* =========================================================================
   CANVAS — a stack of scale+offset spaces (storyboard → screen, old units →
   storyboard, network → storyboard). Points snap to the pixel grid so 1px
   lines stay crisp.
   ========================================================================= */
let pane=null,cv=null,ctx=null;
let W=0,Hh=0,dpr=1,s=1,OX=0,OY=0,SNAP=true,bb=null;
let SP={kx:1,ky:1,ex:0,ey:0};const SPS=[];
function pushSp(sx,sy,tx,ty){SPS.push(SP);SP={kx:SP.kx*sx,ky:SP.ky*sy,ex:SP.ex+SP.kx*tx,ey:SP.ey+SP.ky*ty};}
function popSp(){SP=SPS.pop();}
const oldSpace=()=>pushSp(GX,GY,PX0-74.6*GX,PY_REST-149.3*GY);
const MXn=p=>[SP.ex+p[0]*SP.kx,SP.ey+p[1]*SP.ky];
const MX=p=>{const x=SP.ex+p[0]*SP.kx,y=SP.ey+p[1]*SP.ky;
  if(bb){const cx=clamp(x,0,W),cy=clamp(y,0,Hh);if(cx<bb[0])bb[0]=cx;if(cx>bb[1])bb[1]=cx;if(cy<bb[2])bb[2]=cy;if(cy>bb[3])bb[3]=cy;}return [x,y];};
const SN=v=>SNAP?(Math.round(v*dpr-.5)+.5)/dpr:v;
const MS=p=>{const q=MX(p);return [SN(q[0]),SN(q[1])];};
function poly(pts,close=true,snap=true){const f=snap?MS:MX;ctx.beginPath();const a=f(pts[0]);ctx.moveTo(a[0],a[1]);for(let i=1;i<pts.length;i++){const q=f(pts[i]);ctx.lineTo(q[0],q[1]);}if(close)ctx.closePath();}
function fillA(a=1){if(a<=0)return;if(a>=.999){ctx.fill();return;}ctx.save();ctx.globalAlpha*=a;ctx.fill();ctx.restore();}
function strokeIt(col,lw=1){ctx.strokeStyle=col;ctx.lineWidth=lw;ctx.lineJoin='miter';ctx.lineCap='butt';ctx.stroke();}
function fillStroke(pts,fill,stroke,lw=1){poly(pts,true,lw<=1.01);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke)strokeIt(stroke,lw);}
function fillPath(pts,col){poly(pts,true,false);ctx.fillStyle=col;ctx.fill();}
function line(pts,col,close=false){poly(pts,close,true);strokeIt(col);}
function polyLen(p){let L=0;for(let i=1;i<p.length;i++)L+=Math.hypot(p[i][0]-p[i-1][0],p[i][1]-p[i-1][1]);return L;}
function trim(p,a,b,stroke,lw=1){
  if(b<=a+1e-4)return;const f=lw<=1.01?MS:MX;
  const L=polyLen(p),sA=a*L,sB=b*L;let acc=0,started=false;ctx.beginPath();
  for(let i=1;i<p.length;i++){const [x0,y0]=p[i-1],[x1,y1]=p[i];const l=Math.hypot(x1-x0,y1-y0);if(l===0)continue;
    const t0=clamp((sA-acc)/l),t1=clamp((sB-acc)/l);
    if(t1>t0&&acc+l>=sA&&acc<=sB){const P0=f([x0+(x1-x0)*t0,y0+(y1-y0)*t0]),P1=f([x0+(x1-x0)*t1,y0+(y1-y0)*t1]);
      if(!started){ctx.moveTo(P0[0],P0[1]);started=true;}ctx.lineTo(P1[0],P1[1]);}
    acc+=l;}
  strokeIt(stroke,lw);
}
function flatten(d,ox=0,oy=0){
  const t=d.match(/[MLCZ]|-?[\d.]+(?:e-?\d+)?/g);let i=0,cur=[0,0],out=[];const num=()=>+t[i++];
  while(i<t.length){const c=t[i++];
    if(c==='M'||c==='L'){cur=[num()+ox,num()+oy];out.push(cur);}
    else if(c==='C'){const p1=[num()+ox,num()+oy],p2=[num()+ox,num()+oy],p3=[num()+ox,num()+oy],p0=cur;
      for(let k=1;k<=12;k++){const u=k/12,m=1-u;out.push([m*m*m*p0[0]+3*m*m*u*p1[0]+3*m*u*u*p2[0]+u*u*u*p3[0],m*m*m*p0[1]+3*m*m*u*p1[1]+3*m*u*u*p2[1]+u*u*u*p3[1]]);}cur=p3;}
    else if(c==='Z'){out.push(out[0]);}}
  return out;
}
// text in a plane: matrix (a,b,c,d,e,f) in the current space
function txt(m,str,font,color,ls,x,y){
  ctx.save();ctx.setTransform(dpr*SP.kx*m[0],dpr*SP.ky*m[1],dpr*SP.kx*m[2],dpr*SP.ky*m[3],dpr*(SP.ex+SP.kx*m[4]),dpr*(SP.ey+SP.ky*m[5]));
  ctx.fillStyle=color;ctx.font=font;ctx.textBaseline='middle';if('letterSpacing' in ctx)ctx.letterSpacing=ls;
  ctx.fillText(str,x,y);ctx.restore();
}
function lgrad(p0,p1,c0,c1){const a=MXn(p0),b=MXn(p1);const g=ctx.createLinearGradient(a[0],a[1],b[0],b[1]);g.addColorStop(0,c0);g.addColorStop(1,c1);return g;}
function rgrad(c,r,c0,c1){const a=MXn(c);const g=ctx.createRadialGradient(a[0],a[1],0,a[0],a[1],Math.max(1,r*SP.kx));g.addColorStop(0,c0);g.addColorStop(1,c1);return g;}
const down=(p,h)=>[p[0],p[1]+h];
// Figma radial gradient: centre C, handle P1 (first axis), P2 (second axis). Fills the current path.
function egrad(C,P1,P2,stops,alpha=1){if(alpha<=0)return;const c=MXn(C),a=MXn(P1),b=MXn(P2);
  ctx.save();ctx.setTransform(dpr*(a[0]-c[0]),dpr*(a[1]-c[1]),dpr*(b[0]-c[0]),dpr*(b[1]-c[1]),dpr*c[0],dpr*c[1]);
  const g=ctx.createRadialGradient(0,0,0,0,0,1);for(const [p,col] of stops)g.addColorStop(p,col);
  ctx.fillStyle=g;ctx.globalAlpha*=alpha;ctx.fill();ctx.restore();}

/* =========================================================================
   SHAPES IN STORYBOARD PX
   ========================================================================= */
// hex base (BFX 1). o.trace <1 draws only the outline so far; o.fill fades the faces in; o.h extrudes the sides
function hexBase(o={}){
  const V=HEX_TOP,h=HEX_H;
  poly([V[5],V[0],V[1],V[2],down(V[2],h),down(V[1],h),down(V[0],h),down(V[5],h)]);
  egrad([150.63,637.27],[375.46,802.91],[-261.84,1197.11],[[0,HEXC.side0],[1,HEXC.side1]]);
  poly(V);egrad([310.63,547.27],[393.34,761.5],[-104.86,707.67],[[0,HEXC.top0],[1,HEXC.top1]]);
  line(V,HEXC.stroke,true);
  line([V[5],down(V[5],h),down(V[0],h),down(V[1],h),down(V[2],h),V[2]],HEXC.stroke);
  line([V[0],down(V[0],h)],HEXC.stroke);line([V[1],down(V[1],h)],HEXC.stroke);
}
// a panel. L = its left top-face corner; f = 0 highlighted … 1 faded. Gradients placed as in Figma
// (top: radial from the top-right corner down across the face; sides: linear along the face)
const PG={c:[85.91,-51.31],a:[191.91,64.19],b:[-138.45,154.6],l:[[5.13,21.08],[177.38,101.51]],r:[[287.88,49.01],[197.88,98.01]]};
function panel(L,f,o={}){
  const S=o.S||style(f),h=PH;
  const A=L,T=add(L,PT),R=add(L,PR),B=add(L,PB);
  poly([A,B,down(B,h),down(A,h)]);ctx.fillStyle=lgrad(add(L,PG.l[0]),add(L,PG.l[1]),S.l0,S.l1);ctx.fill();
  poly([B,R,down(R,h),down(B,h)]);ctx.fillStyle=lgrad(add(L,PG.r[0]),add(L,PG.r[1]),S.r0,S.r1);ctx.fill();
  poly([A,T,R,B]);ctx.fillStyle='#4b2087';ctx.fill();
  egrad(add(L,PG.c),add(L,PG.a),add(L,PG.b),[[0.02,S.top0],[1,S.top1]],S.topA);
  line([A,T,R,B],S.stroke,true);
  line([A,down(A,h),down(B,h),down(R,h),R],S.stroke);line([B,down(B,h)],S.stroke);
}
// labels that rise out of a panel's title slot (BFX 3, 7, 10)
const TAGS={brief:{off:[32.91,1.31],Lv:[60.99,-33.0],tx:[10.81,-38.53],s:'BRIEF'},
            details:{off:[36.91,-0.69],Lv:[81.36,-42.92],tx:[12,-39.3],s:'DETAILS'},
            graph:{off:[32.91,1.31],Lv:[60.99,-33.0],tx:[10.81,-38.53],s:'GRAPH'}};
function tag(L,kind,rise){
  if(rise<=0.001)return;const t=TAGS[kind],F0=add(L,t.off),Lv=t.Lv,H=29.21,Dv=[2.85,1.6],COVER=4.5;
  ctx.save();ctx.globalAlpha*=Math.min(1,rise*3);
  const a=add(F0,[-Lv[0]*.7,-Lv[1]*.7+COVER]),b=add(F0,[Lv[0]*1.9,Lv[1]*1.9+COVER]);
  poly([a,b,[b[0],b[1]-260],[a[0],a[1]-260]],true,false);ctx.clip();          // only what's above the slot shows
  const F=[F0[0],F0[1]+(1-rise)*38];
  const TL=add(F,[0.14,-H]),TR=add(TL,Lv),TRd=add(TR,Dv),RB=add(TRd,[0.02,28.58+COVER]),BLd=add(F,[2.82,1.66+COVER]),Fb=add(F,[0,COVER]);
  fillStroke([Fb,TL,TR,TRd,RB,BLd],TAGC.body,TAGC.stroke);
  fillStroke([add(TL,[0.67,-0.21]),TR,add(TR,[2.12,1.17]),add(TL,[2.79,0.95])],TAGC.body,TAGC.stroke);
  line([add(TL,[2.79,0.94]),add(F,[2.8,1.65+COVER])],TAGC.stroke);
  const o=add(F,t.tx);txt([0.88,-0.47,0,1,o[0],o[1]],t.s,'700 17.63px "Geist Mono", monospace',TAGC.text,'-0.39px',0,20.74);
  ctx.restore();
}

/* cursors — shapes and name labels from BFX 4, 4b, 8b, 10b (positions are the arrow's box corner) */
const SHAPES={
  up:{O:[247.4,640],tip:[281.7,640.3],   // points up-right, label lower-left
    a:'M 281.6 641.5 C 281 642.5 265.9 668.6 265.5 669.3 C 265 670.1 263.9 670.3 263.5 669 C 263.2 667.9 261.2 660.7 260.9 659.4 C 260.5 658.1 260.4 657.5 258.6 656.4 C 256.8 655.4 248.6 650.3 248.1 650 C 247.5 649.6 247 648.5 248.5 648.1 C 249.8 647.8 279.1 640.4 280.3 640.1 C 281.6 639.7 282.2 640.5 281.6 641.5 Z',
    b:'M 281.6 641.5 C 281 642.5 265.9 668.6 265.5 669.3 C 265 670.1 263.9 670.3 263.6 669 C 263.3 668 261.2 660.8 260.9 659.5 C 260.6 658.6 260.5 658.1 260 657.5 L 281.7 640.3 C 281.9 640.6 281.9 641 281.6 641.5 Z'},
  dl:{O:[372.5,557],tip:[373.2,586.8],   // points down-left, label upper-right
    a:'M 373.3 585.5 C 373.9 584.5 389 558.4 389.4 557.7 C 389.8 556.9 391 556.7 391.3 558 C 391.6 559 393.6 566.3 394 567.6 C 394.4 568.9 394.4 569.5 396.2 570.6 C 398 571.6 406.2 576.6 406.8 577 C 407.4 577.4 407.9 578.4 406.4 578.9 C 405.1 579.2 375.8 586.6 374.6 586.9 C 373.3 587.3 372.7 586.5 373.3 585.5 Z',
    b:'M 373.3 585.4 C 373.9 584.4 389 558.3 389.4 557.6 C 389.8 556.8 391 556.6 391.3 557.9 C 391.6 559 393.6 566.2 394 567.5 C 394.2 568.3 394.4 568.9 394.8 569.5 L 373.2 586.6 C 373 586.4 373 585.9 373.3 585.4 Z'},
  ul:{O:[470,675],tip:[470.6,675.3],     // points up-left, label lower-right
    a:'M 470.8 676.5 C 471.4 677.5 486.5 703.6 486.9 704.3 C 487.3 705.1 488.4 705.3 488.8 704 C 489.1 702.9 491.1 695.7 491.5 694.4 C 491.9 693.1 491.9 692.5 493.7 691.4 C 495.5 690.4 503.7 685.3 504.3 685 C 504.9 684.6 505.4 683.5 503.8 683.1 C 502.6 682.8 473.3 675.4 472 675.1 C 470.8 674.7 470.1 675.5 470.8 676.5 Z',
    b:'M 470.7 676.5 C 471.3 677.5 486.5 703.6 486.9 704.3 C 487.3 705.1 488.4 705.3 488.8 704 C 489.1 703 491.1 695.8 491.5 694.5 C 491.7 693.6 491.8 693.1 492.3 692.5 L 470.7 675.3 C 470.4 675.6 470.4 676 470.7 676.5 Z'},
};
for(const k in SHAPES){SHAPES[k].pa=flatten(SHAPES[k].a);SHAPES[k].pb=flatten(SHAPES[k].b);}
{const d=SHAPES.dl,cx=d.O[0],m=p=>[2*cx-p[0],p[1]];SHAPES.dr={O:d.O.slice(),tip:m(d.tip),pa:d.pa.map(m),pb:d.pb.map(m)};}
const CURS={
  dw:{sh:'up',col:['#9d58ff','#863cef'],box:[-181,21,181.9,34.5],bg:'#863cef',fg:'#ffffff',lines:['DIGITAL WORKER'],tx:10.8},
  ba:{sh:'ul',col:['#aa8ed1','#8e70b8'],box:[35.5,25,205.1,37],bg:'#aa8ed1',fg:'#13012c',lines:['BUSINESS ANALYST'],tx:11.5},
  ia:{sh:'dl',col:['#aa8ed1','#8e70b8'],box:[35,-56,149.7,62],bg:'#aa8ed1',fg:'#13012c',lines:['ENTERPRISE','ARCHITECT'],tx:10.9},
  ie:{sh:'ul',col:['#aa8ed1','#8e70b8'],box:[35.5,25,149.7,62],bg:'#aa8ed1',fg:'#13012c',lines:['INTEGRATION','ENGINEER'],tx:10.8},
};
const FONT_LBL='700 19.5px "Geist Mono", monospace';
const LBL_PAD=9.5, LBL_LH=22.8, LBL_MC=document.createElement('canvas').getContext('2d');let LBL_GEN=0;
if(document.fonts)document.fonts.ready.then(()=>{LBL_GEN++;});
function fitLabel(c){if(c._gen===LBL_GEN)return;LBL_MC.font=FONT_LBL;if('letterSpacing' in LBL_MC)LBL_MC.letterSpacing='-0.33px';
  const cap=LBL_MC.measureText('H').actualBoundingBoxAscent||13.9;
  const w=Math.max(...c.lines.map(s=>LBL_MC.measureText(s).width))+0.33;
  const bw=Math.round((w+2*LBL_PAD)*10)/10, bh=Math.round((cap+(c.lines.length-1)*LBL_LH+2*LBL_PAD)*10)/10;
  const b0=c.box0||(c.box0=c.box.slice());
  c.box=[b0[0]<0?b0[0]+b0[2]-bw:b0[0], b0[1]<0?b0[1]+b0[3]-bh:b0[1], bw, bh];   // the edge beside the arrow stays put
  c.cap=cap;c._gen=LBL_GEN;}
function txtA(m,str,font,color,ls,x,y){
  ctx.save();ctx.setTransform(dpr*SP.kx*m[0],dpr*SP.ky*m[1],dpr*SP.kx*m[2],dpr*SP.ky*m[3],dpr*(SP.ex+SP.kx*m[4]),dpr*(SP.ey+SP.ky*m[5]));
  ctx.fillStyle=color;ctx.font=font;ctx.textBaseline='alphabetic';if('letterSpacing' in ctx)ctx.letterSpacing=ls;
  ctx.fillText(str,x,y);ctx.restore();
}
// keep a cursor (arrow and label) inside the pane: on a narrow screen it slides in rather than being cut off
function keepIn(c,sh,pos){if(!W)return pos;const ck=CURSOR_K,m=8;
  let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;const P=[];
  for(const q of sh.pa)P.push(q);const [bx,by,bw,bh]=c.box;P.push([sh.O[0]+bx,sh.O[1]+by],[sh.O[0]+bx+bw,sh.O[1]+by+bh]);
  for(const q of P){const lx=sh.tip[0]+(q[0]-sh.tip[0])*ck+pos[0]-sh.O[0],ly=sh.tip[1]+(q[1]-sh.tip[1])*ck+pos[1]-sh.O[1];
    const X=SP.ex+SP.kx*lx,Y=SP.ey+SP.ky*ly;x0=Math.min(x0,X);x1=Math.max(x1,X);y0=Math.min(y0,Y);y1=Math.max(y1,Y);}
  let dx=0,dy=0;if(x0<m)dx=m-x0;else if(x1>W-m)dx=W-m-x1;if(y0<m)dy=m-y0;else if(y1>Hh-m)dy=Hh-m-y1;
  return dx||dy?[pos[0]+dx/SP.kx,pos[1]+dy/SP.ky]:pos;}
function rectF(x,y,w,h,col){poly([[x,y],[x+w,y],[x+w,y+h],[x,y+h]],true,false);ctx.fillStyle=col;ctx.fill();}
function drawCursor(k,pos,alpha,press=0){
  if(alpha<=0)return;const c=CURS[k],sh=SHAPES[c.sh];fitLabel(c);pos=keepIn(c,sh,pos);
  ctx.save();ctx.globalAlpha*=alpha;
  pushSp(1,1,pos[0]-sh.O[0],pos[1]-sh.O[1]+(1-easeOut(alpha))*9);
  const ck=CURSOR_K;if(ck!==1)pushSp(ck,ck,sh.tip[0]*(1-ck),sh.tip[1]*(1-ck));
  if(press>0){const q=1-0.14*press;pushSp(q,q,sh.tip[0]*(1-q),sh.tip[1]*(1-q));}
  fillPath(sh.pa,c.col[0]);fillPath(sh.pb,c.col[1]);
  if(press>0)popSp();
  const [bx,by,bw,bh]=c.box,X=sh.O[0]+bx,Y=sh.O[1]+by;
  rectF(X,Y,bw,bh,c.bg);
  c.lines.forEach((str,i)=>txtA([1,0,0,1,X+LBL_PAD,Y],str,FONT_LBL,c.fg,'-0.33px',0,LBL_PAD+c.cap+LBL_LH*i));
  if(ck!==1)popSp();
  popSp();ctx.restore();
}
// each cursor keeps its own clock from the moment it appears, so its loop always starts at the spawn point
const CUR={};let clockNow=0;
function age(id,alpha){if(alpha<=0){CUR[id]=null;return 0;}if(CUR[id]==null)CUR[id]=clockNow;return clockNow-CUR[id];}
function stopsPath(u,stops,move,hold){       // S0 → S1 → … → Sn → … → S0, holding at each stop
  const seq=[...stops,...stops.slice(0,-1).reverse()];const per=(seq.length-1)*(move+hold);let t=u%per;
  for(let i=0;i<seq.length-1;i++){if(t<hold)return seq[i];t-=hold;if(t<move)return lerp2(seq[i],seq[i+1],ease(t/move));t-=move;}
  return seq[0];
}
const O13=[308.6,646];
function dashRect(x,y,w,h,fill,stroke){
  rectF(x,y,w,h,fill);const a=MS([x,y]),b=MS([x+w,y+h]);
  ctx.save();ctx.setLineDash([2.11*SP.kx,2.11*SP.kx]);ctx.beginPath();ctx.rect(a[0],a[1],b[0]-a[0],b[1]-a[1]);strokeIt(stroke);ctx.restore();
}
/* =========================================================================
   PANEL CONTENT (old units, relative to each panel's top-face left corner)
   ========================================================================= */
const A0=[74.6,149.3];
const SLOT=[[143.3,125],[-43.7,23.9],[2.6,1.5]];
const SLOT_DOTS=[[152.4,121.8],[157.3,119.3]];
const BRIEF_LINES=[
  {g:1,b:[171.3,127,[-56.4,31.9],[1.1,0.6]]},
  {g:1,b:[160.4,138,[-39.9,23],[1.1,0.6]]},
  {g:2,b:[191.3,137,[-56.4,31.9],[1.1,0.6]]},
  {g:2,b:[195.9,140,[-56.4,31.9],[1.1,0.6]]},
  {g:2,b:[201.9,143,[-56.4,31.9],[1.1,0.6]]},
  {g:2,b:[206.9,146,[-56.4,31.9],[1.1,0.6]]},
  {g:2,b:[212.5,148,[-56.4,31.9],[1.1,0.6]]},
  {g:2,b:[217.5,151,[-56.4,31.9],[1.1,0.6]]},
  {g:2,b:[206.9,163,[-40,23],[1.1,0.6]]},
];
const DOCS=[[183,196.1],[205,184.1],[226,172.1]];
const B0=[74.6,172.2];
const B_DIVS=['M 194.5 150 L 114 193.5 L 114 205','M 238.5 174 L 158 217.5 L 158 229','M 242.5 229.5 L 242.5 218.5 L 155.7 171.5'];
const B_BIGLINES=[[154.4,156,[-39.9,23],[1.1,0.6]],[165.3,145,[-56.4,31.9],[1.1,0.6]]];
const MINI=[[197.5,206],[153.6,181.9],[193.2,159.5],[238.8,183.6]];
const G_ORIGIN=[33.4,9.7], G_W=72.7, G_H=104.5;
const P40=[72.6,146.3];
const P4_MARK=[[86.5,146.3],[153.5,110.3],[199.5,206.3],[266.5,170.3]];
const P4_HEX=[[136.6,130],[166.2,145],[195.7,159.9],[208.4,184.6],[241.5,165.5]];
const P4_LINKS=['M 135.6 138.5 L 150.8 146.1','M 165.1 153.3 C 169.7 155.7 175.7 158.7 180.3 161','M 190.7 170.4 C 193.5 176.1 194.3 177.9 197.1 183.6','M 198.4 165.7 L 222.7 168.8'];
const P50=[72.6,232.2];
const P5_MARK=[[86.5,232.3],[153.5,196.3],[199.5,292.3],[266.5,256.3]];
const faceOf=(L,e1=E1,e2=E2)=>[L,add(L,e1),add(L,e1,e2),add(L,e2)];
function edgeY(L,x,h=0){const [TL,,TR,TB]=faceOf(L);
  if(x<=TB[0])return TL[1]+(x-TL[0])*(TB[1]-TL[1])/(TB[0]-TL[0])+h;
  return TB[1]+(x-TB[0])*(TR[1]-TB[1])/(TR[0]-TB[0])+h;}
function bar(x,y,long,short){
  const w=Math.abs(-short[0]*long[1]+short[1]*long[0])/Math.hypot(...long);
  return {a:[x+long[0]+short[0]/2,y+long[1]+short[1]/2],b:[x+short[0]/2,y+short[1]/2],w:w<1.6?1:Math.round(w*2)/2};
}
function drawBar(b,col,t=1){if(t<=0)return;trim([b.a,b.b],0,t,col,b.w);}
function diamond(cx,cy,w,h,fill,stroke){fillStroke([[cx-w/2,cy],[cx,cy-h/2],[cx+w/2,cy],[cx,cy+h/2]],fill,stroke,1);}
const hv={1:0,2:0,3:0};
function glow(a){ctx.shadowColor=`rgba(187,142,250,${(0.9*a).toFixed(3)})`;ctx.shadowBlur=9*a*dpr;}
function slot(L,ink,alpha=1,t=1){if(alpha<=0)return;ctx.save();ctx.globalAlpha*=alpha;
  const o=[L[0]-A0[0],L[1]-A0[1]];drawBar(bar(SLOT[0][0]+o[0],SLOT[0][1]+o[1],SLOT[1],SLOT[2]),ink,t);ctx.restore();}
function slotDots(L,ink,alpha=1){if(alpha<=0)return;ctx.save();ctx.globalAlpha*=alpha;const o=[L[0]-A0[0],L[1]-A0[1]];
  for(const [x,y] of SLOT_DOTS)diamond(x+o[0],y+o[1],5.1,2.6,ink);ctx.restore();}
function bTicks(L,ink,alpha){if(alpha<=0)return;ctx.save();ctx.globalAlpha*=alpha;const o=[L[0]-B0[0],L[1]-B0[1]];
  for(const d of B_DIVS){const p=flatten(d,o[0],o[1]);const v=p[0][0]===p[1][0]?[p[0],p[1]]:[p[1],p[2]];trim(v,0,1,ink);}ctx.restore();}
function markers(L,L0,list,col,a){if(a<=0)return;const o=[L[0]-L0[0],L[1]-L0[1]];
  for(const [x,y] of list)diamond(x+o[0],y+o[1],5.1*a,2.6*a,col);}
function dashes(points,topFn,col,t){if(t<=0)return;ctx.save();ctx.setLineDash([2,2]);
  for(const [x,y] of points){const yt=topFn(x);if(yt>=y-0.5)continue;trim([[x,y],[x,yt]],0,t,col);}ctx.restore();}

/* =========================================================================
   THE NETWORK (BFX 20–21), in BFX 21's storyboard px
   ========================================================================= */
const UK=0.4515;                                 // a node = the BFX 19 hex + panel at this scale
const UNITS={pat:[272.43,469.06],gov:[416.13,304.46],data:[-18.67,536.56]};
const HUB_BASE=[[-19.5,612.8],[145.8,635.5],[266.7,572.7],[222.3,487.6],[56.8,465],[-64,527.6]],HUB_BH=16.6;
const HUB_TOP=[[12.8,531.6],[133.2,548.1],[221.2,502.4],[188.9,440.4],[68.4,424],[-19.5,469.6]],HUB_H=61;
const HUB_BEV=[[[18.9,593.7],[18.7,532.8]],[[8.4,584.4],[8.2,523.4]],[[141.6,604.4],[141.4,543.4]],[[126.4,607.9],[126.2,547]]];
const LOGO=['M 59.4 475.2 L 89.5 480.7 L 81.7 462 Z','M 86.5 487.5 L 56.4 482 L 64.3 500.8 Z','M 129.3 467.1 L 92.7 460.3 L 103.7 487 L 72.2 505.9 L 108.7 512.6 L 140.4 493.8 Z'].map(d=>flatten(d));
// links run node → hub as drawn in Figma; the highlight runs the other way
const LINKS=[
  {id:'gov',lab:'GOVERNANCE',m:[0.89,-0.46,0.82,0.58,298.55,611.02],d:'M 574.2 586.3 C 574.2 586.3 520.8 562.2 509.5 555.7 C 498.1 549.1 487.3 548.6 475.2 555.7 C 463 562.7 332.2 628.2 322.8 633.7 C 313.3 639.1 298.5 640.9 289 635.4 C 279.6 630 199 578.1 199 578.1'},
  {id:'pat',lab:'PATTERNS',m:[0.84,0.54,-0.89,0.46,340.72,667.73],d:'M 381.6 730.1 L 206.3 617.5'},
  {id:'data',lab:'DATA',m:[0.89,-0.46,0.82,0.58,146.23,688.99],d:'M 131.4 814.6 C 131.4 814.6 85.5 788 76 782.4 C 66.6 776.8 67.9 764.7 76 756.9 C 84.1 749.1 210.1 692.6 219.6 686.1 C 229 679.7 227.6 668.6 219.6 663.7 C 211.5 658.8 141.2 615.6 141.2 615.6'},
];
for(const l of LINKS){l.pts=flatten(l.d);l.rev=[...l.pts].reverse();}
// camera: BFX 19 (the node fills the frame) → BFX 20 (slightly out) → BFX 21 (the whole network)
const CAM=[{z:1/UK,t:[-UNITS.pat[0]/UK,-UNITS.pat[1]/UK]},{z:2.1314,t:[-564.38,-971.71]},{z:1,t:[0,0]}]
  .map(c=>({z:c.z,c:[(FC[0]-c.t[0])/c.z,(FC[1]-c.t[1])/c.z]}));
let CURSOR_K=1;
// one continuous pull-back from the single node to the whole network (slow start, faster, slow settle)
function camAt(T){const u=FLY_U(T);
  return {z:Math.exp(lerp(Math.log(CAM[0].z),Math.log(CAM[2].z),u)),c:lerp2(CAM[0].c,CAM[2].c,u)};}
function node(t,alpha,rise=0){if(alpha<=0)return;ctx.save();ctx.globalAlpha*=alpha;pushSp(UK,UK,t[0],t[1]+rise);
  hexBase();panel([PX0,PY_REST],0);popSp();ctx.restore();}
function hub(){ctx.save();pushSp(1,1,0,0);
  const V=HUB_BASE,h=HUB_BH,P=HUB_TOP,H=HUB_H;
  fillStroke([V[5],V[0],V[1],V[2],down(V[2],h),down(V[1],h),down(V[0],h),down(V[5],h)],'#2b0e54','#683eaa');
  poly(V);ctx.fillStyle=lgrad([48.31,476.13],[101.36,635.53],'#492180','#3f1b71');ctx.fill();line(V,'#683eaa',true);
  line([V[0],down(V[0],h)],'#683eaa');line([V[1],down(V[1],h)],'#683eaa');
  poly([P[5],P[0],P[1],P[2],down(P[2],H),down(P[1],H),down(P[0],H),down(P[5],H)]);ctx.fillStyle=lgrad([-7.33,524.74],[100.92,609.07],'#481c88','#3d1478');ctx.fill();
  line([P[5],down(P[5],H),down(P[0],H),down(P[1],H),down(P[2],H),P[2]],'#8945e9');
  poly(P);egrad([48.89,424],[125.03,548.17],[-191.92,571.67],[[0,'#804dc7'],[1,'#5520a0']]);line(P,'#8945e9',true);
  for(const [a,b] of HUB_BEV)line([b,a],'#8945e9');
  for(const p of LOGO)fillPath(p,'#d5b8ff');
  popSp();ctx.restore();}
/* =========================================================================
   DITHER — the same engine as the Problems section (17.09px pitch, 6.41px dots):
   shimmers on its own, scrolls with the page at 30%, drifts faster while a step
   plays, and keeps clear of the graphic. Colour #863CEF at 11%.
   ========================================================================= */
const DOT={pitch:17.086,size:6.41,ox:13.86,oy:1.9,color:'rgba(134,60,239,0.11)',
  scrollRate:.3,drift:.05,playDrift:.275,density:.74,hole:{pad:34,inner:1.0,outer:1.85,stray:.05}};
const BAYER=[0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5].map(v=>(v+.5)/16);
function hsh(x,y,sd){let h=x*374761393+y*668265263+sd*2147483647;h=(h^(h>>>13))*1274126177;return((h^(h>>>16))>>>0)/4294967295;}
const sm=t=>t*t*(3-2*t);
function vn(x,y,sd){const xi=Math.floor(x),yi=Math.floor(y),xf=sm(x-xi),yf=sm(y-yi);const a=hsh(xi,yi,sd),b=hsh(xi+1,yi,sd),c=hsh(xi,yi+1,sd),d=hsh(xi+1,yi+1,sd);return a+(b-a)*xf+(c-a)*yf+(a-b-c+d)*xf*yf;}
const fbm=(x,y,sd)=>vn(x,y,sd)*.62+vn(x*2.03,y*2.03,sd+7)*.28+vn(x*4.1,y*4.1,sd+13)*.1;
let hole={cx:0,cy:0,rx:1,ry:1,ready:false};
function drawDither(scroll,phase){
  const P=DOT.pitch,sz=DOT.size,rowShift=Math.floor(scroll/P),fy=scroll-rowShift*P;
  const cols=Math.ceil(W/P)+2,rows=Math.ceil(Hh/P)+2;
  ctx.fillStyle=DOT.color;
  for(let rr=-1;rr<rows;rr++){
    const rw=rr+rowShift,y=DOT.oy+rr*P-fy;
    for(let cc=-1;cc<cols;cc++){
      const c=cc,x=DOT.ox+cc*P;
      const n1=fbm(c/6.2+phase*.87,rw/6.2+phase*.5,11),n2=fbm(c/3.2-phase*.4,rw/3.2+phase*.3,47);
      let v=Math.max(clamp((n1-.40)/.38),.7*clamp((n2-.46)/.36))*DOT.density;
      const ex=Math.abs(x+sz/2-W/2)/(W/2),ey=Math.abs(y+sz/2-Hh/2)/(Hh/2);
      v*=.8+.35*Math.max(ex,ey)**2;
      if(hole.ready){
        const dx=(x+sz/2-hole.cx)/hole.rx,dy=(y+sz/2-hole.cy)/hole.ry,d=Math.sqrt(dx*dx+dy*dy);
        v*=DOT.hole.stray+(1-DOT.hole.stray)*smooth(DOT.hole.inner,DOT.hole.outer,d);
        if(d<DOT.hole.inner&&hsh(c,rw,91)>.035)v=0;
      }
      const th=BAYER[(rw&3)*4+(c&3)]*.8+hsh(c,rw,3)*.2;
      if(x<sz||x+sz>W-sz||y<sz||y+sz>Hh-sz)continue;
      if(OVR.some(r=>x+sz>r[0]&&x<r[2]&&y+sz>r[1]&&y<r[3]))continue;   // nothing behind the tabs or the bar
      if(v>th)ctx.fillRect(x,y,sz,sz);
    }
  }
}
/* =========================================================================
   NEW — every step is described as a STATE (panels, their content, cursors,
   prompt, network, camera). A scene function returns the state at time t; the
   renderer draws a state. Moving between steps or sections morphs from what's
   on screen into the next state, so nothing cuts or cross-fades.
   ========================================================================= */
const PULSE_LEN = 0.72;
const TIP = {up:[34.3,0.3], dl:[0.7,29.8], ul:[0.6,0.3], dr:[-0.7,29.8]};   // arrow tip, relative to the cursor's box corner
const tipTo = (sh,p)=>[p[0]-TIP[sh][0], p[1]-TIP[sh][1]];
CURS.ea  = {sh:'ul',col:['#aa8ed1','#8e70b8'],box:[35.5,25,149.7,62],bg:'#aa8ed1',fg:'#13012c',lines:['ENTERPRISE','ARCHITECT'],tx:10.9};
CURS.dwd = {sh:'dl',col:['#9d58ff','#863cef'],box:[35,-28.5,181.9,34.5],bg:'#863cef',fg:'#ffffff',lines:['DIGITAL WORKER'],tx:10.8};   // digital worker drawn like the architect: pointing down, label on top
const dist = (a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);
function cubicBezier(x1,y1,x2,y2){return u=>{if(u<=0)return 0;if(u>=1)return 1;let t=u;
  for(let i=0;i<8;i++){const x=((1-3*x2+3*x1)*t+(3*x2-6*x1))*t*t+3*x1*t-u,dx=(3*(1-3*x2+3*x1)*t+2*(3*x2-6*x1))*t+3*x1;if(Math.abs(dx)<1e-6)break;t=clamp(t-x/dx);}
  return ((1-3*y2+3*y1)*t+(3*y2-6*y1))*t*t+3*y1*t;};}
const EASE_OUT=cubicBezier(0.25,0.85,0.3,1);       // every move: goes quickly, then eases slowly into place
const EASE_INOUT=cubicBezier(0.62,0,0.18,1);      // the flywheel pull-back: starts slowly, speeds up, settles slowly
const FLY_U=T=>EASE_INOUT(clamp((T-18.9)/(21.25-18.9)));
const sine = u=>EASE_OUT(clamp(u));
const EASE_GLIDE=cubicBezier(0.42,0,0.22,1);const glide=u=>EASE_GLIDE(clamp(u));
let LIVE_T=0;                                      // wall clock for looping details, so they never speed up or rewind
const VIEW = {cx:375,cy:618,k:1};

/* ---------- a "writer": a cursor that travels to each item and draws it ---------- */
function plan(items, from, t0, o={}){
  let cur=from, time=t0; const out=[];
  for(const it of items){
    const tr = it.travel ?? clamp(dist(cur,it.a)/(o.speed||240), o.min??0.3, o.max??0.7);
    const ts=time+tr, te=ts+it.dur; out.push({...it, from:cur, ts, te, tr}); cur=it.b; time=te+(it.after||0);
  }
  return {items:out, end:time, last:cur, from};
}
function playPlan(P,t){
  const prog=P.items.map(it=>it.dur>0?sine((t-it.ts)/it.dur):(t>=it.ts?1:0));
  let head=P.from;
  for(const it of P.items){
    if(t<it.ts){ head=lerp2(it.from,it.a,glide((t-(it.ts-it.tr))/it.tr)); return {prog,head}; }
    if(t<=it.te){ head=lerp2(it.a,it.b,it.dur>0?sine((t-it.ts)/it.dur):1); return {prog,head}; }
    head=it.b;
  }
  return {prog,head:P.last};
}
const wdur=(a,b,sp)=>0.12+dist(a,b)/sp;
const SPEED_BRIEF=100, SPEED_DETAIL=108, SPEED_ERASE=160;   // storyboard px per second (was 165 / 215)

/* ---------- brief panel content ---------- */
const G8={short:[206.9,163,-40,23], long:[222.2,154,-56.4,31.9], half:[194.0,169.95,-28.2,15.95]};   // the last goals line
function briefBar(Lo,i,g8){const o=[Lo[0]-A0[0],Lo[1]-A0[1]];let [x,y,lv,sv]=BRIEF_LINES[i].b;if(i===8&&g8){x=g8[0];y=g8[1];lv=[g8[2],g8[3]];}return bar(x+o[0],y+o[1],lv,sv);}
function briefLineF(Lo,i,g8){const b=briefBar(Lo,i,g8);return {a:oldToF(b.a),b:oldToF(b.b)};}
function docCenterF(Lo,i){const o=[Lo[0]-A0[0],Lo[1]-A0[1]];const [x,y]=DOCS[i];return oldToF([x+o[0]+16.5,y+o[1]]);}
function briefDraw(Lo,S,p){
  const o=[Lo[0]-A0[0],Lo[1]-A0[1]];
  BRIEF_LINES.forEach((ln,i)=>{const t=p.lines[i];if(t<=0.002)return;
    const b=briefBar(Lo,i,p.g8);const ck=i>=7?p.click:0, fr=i>=7?p.fresh:0;
    ctx.save();if(hv[ln.g]>0.01)glow(hv[ln.g]);
    if(ck>0.001){ctx.shadowColor=`rgba(255,255,255,${(0.55*ck).toFixed(3)})`;ctx.shadowBlur=7*ck*dpr;}
    else if(fr>0.001){ctx.shadowColor=`rgba(217,190,255,${(0.8*fr).toFixed(3)})`;ctx.shadowBlur=8*fr*dpr;}
    const col=ck>0.001?mixCol(S.ink,'#ffffff',ck):fr>0.001?mixCol(S.ink,'#e6d5ff',fr):S.ink;
    const ew=i===RW.line?(p.rw4||0):i===RW.next?(p.rw5||0)*RW.half:0;
    if(ew>0.002){const wht=(1-clamp(p.f||0))*Math.pow(p.ewh||0,4);
      if(t>ew+GAP_B)trim([b.a,b.b],ew+GAP_B,t,col,b.w+ck);                       // the old line, after a gap
      if(wht>0.01){ctx.shadowColor=`rgba(255,255,255,${(0.35*wht).toFixed(3)})`;ctx.shadowBlur=4*dpr;}
      trim([b.a,b.b],0,Math.min(ew,Math.max(t,ew)),editCol(S,p.f,p.ehl,p.ewh),b.w+0.4*wht);    // the rewrite
      ctx.restore();return;}
    drawBar({...b,w:b.w+ck},col,t);ctx.restore();});
  DOCS.forEach(([x,y],i)=>{const t=p.docs[i];if(t<=0.002)return;ctx.save();ctx.globalAlpha*=clamp(t*1.4);
    const X=x+o[0],Y=y+o[1]+(1-sine(t))*5;const q=[[X,Y],[X+16.5,Y-9.05],[X+33,Y-0.15],[X+16.5,Y+8.95]];
    if(hv[3]>0.01)glow(hv[3]*0.8);
    fillStroke(q,mixCol(S.docF,DOC_HOVER,hv[3]),S.docS);ctx.shadowBlur=0;
    diamond(X+8.5,Y,5.1,2.6,S.ink);
    for(const [dx,dy] of [[22.6,-3.1],[26,-1.5]])drawBar(bar(X+dx,Y+dy,[-11.2,6.2],[1.2,0.6]),S.ink);
    ctx.restore();});
}

/* ---------- details panel: structure (header bars, dots, dividers) + 18 text lines ---------- */
const TILE_ORDER=[1,2,0,3];                                   // MINI indexes in reading order
const TILE_RANGE={1:[0,.514,.311,.658],2:[.514,1,.311,.658],0:[0,.514,.658,1],3:[.514,1,.658,1]};
// text lines, in the panel's own (B0) coordinates — always offset by where the panel is now (4 per tile)
const D_TEXT=(()=>{const out=[];
  for(const m of TILE_ORDER){const [X,Y]=MINI[m];
    for(const [dx,dy] of [[14.9,3.9],[18.8,6.4],[24,9],[28.3,11.6]])out.push({m,x:X+dx,y:Y+dy,lv:[-27.4,14.9],sv:[1,0.5]});}
  return out;})();
const dBar=(Lo,d)=>{const o=[Lo[0]-B0[0],Lo[1]-B0[1]];return bar(d.x+o[0],d.y+o[1],d.lv,d.sv);};
// p: {struct (dividers), hdr[4], dots[4] (by tile, reading order), lines[16]}
function detailsDraw(Lo,S,p,hvT){
  const o=[Lo[0]-B0[0],Lo[1]-B0[1]],ink=S.ink;
  if(p.struct>0.002){ctx.save();ctx.globalAlpha*=p.struct;for(const d of B_DIVS)trim(flatten(d,o[0],o[1]),0,1,ink);ctx.restore();}
  [1,0].forEach((k,j)=>{const t=p.big?p.big[j]:1;if(t<=0.002)return;const [x,y,lv,sv]=B_BIGLINES[k];drawBar(bar(x+o[0],y+o[1],lv,sv),ink,t);});   // the two header lines
  TILE_ORDER.forEach((m,j)=>{const [x,y]=MINI[m];const X=x+o[0],Y=y+o[1],h=hvT[m],hd=p.hdr[j],dt=p.dots[j];
    if(hd<=0.002&&dt<=0.002)return;
    ctx.save();if(h>0.01)glow(h);const col=h>0?mixCol(ink,'#e6d5ff',h*0.7):ink;
    if(hd>0.002)drawBar(bar(X-5.9,Y+3,[-18,9.8],[2.2,1.3]),col,hd);
    if(dt>0.002){const k=lerp(0.4,1,dt);ctx.globalAlpha*=dt;diamond(X,Y+1.1,4.4*k,2.2*k,col);diamond(X+4.2,Y-1.1,4.4*k,2.2*k,col);}
    ctx.restore();});
  D_TEXT.forEach((d,i)=>{const t=p.lines[i];if(t<=0.002)return;const h=hvT[d.m];
    ctx.save();if(h>0.01)glow(h);const col=h>0?mixCol(ink,'#e6d5ff',h*0.7):ink,bb=dBar(Lo,d);
    const j=SPEC.ed.findIndex(e=>e.k===i),e=j<0?0:(p.ed?p.ed[j]:0);
    if(e>0.002){const E=SPEC.ed[j],m=E.s0+(E.s1-E.s0)*e,wht=(1-clamp(p.f||0))*Math.pow(p.ewh||0,4);
      trim([bb.a,bb.b],0,Math.min(t,E.s0-GAP_D),col,bb.w);if(t>m+GAP_D)trim([bb.a,bb.b],m+GAP_D,t,col,bb.w);   // old text, a gap, the rewrite, a gap, old text
      if(wht>0.01){ctx.shadowColor=`rgba(255,255,255,${(0.35*wht).toFixed(3)})`;ctx.shadowBlur=4*dpr;}
      trim([bb.a,bb.b],E.s0,m,editCol(S,p.f,p.ehl,p.ewh),bb.w+0.4*wht);}
    else drawBar(bb,col,t);
    ctx.restore();});
}
function tileQuads(Lo){const P=(a,b)=>oldToF([Lo[0]+a*E1[0]+b*E2[0],Lo[1]+a*E1[1]+b*E2[1]]);
  return TILE_ORDER.map(m=>{const [a0,a1,b0,b1]=TILE_RANGE[m];const q=[P(a0,b0),P(a1,b0),P(a1,b1),P(a0,b1)];
    return {m,q,c:[(q[0][0]+q[1][0]+q[2][0]+q[3][0])/4,(q[0][1]+q[1][1]+q[2][1]+q[3][1])/4]};});}

/* ---------- graph panel, with a zoom ---------- */
function graphDraw(L,S,alpha,zoom=1){if(alpha<=0.002)return;ctx.save();ctx.globalAlpha*=alpha;
  const O=MX(add(L,G_ORIGIN));MX(add(L,[G_ORIGIN[0]+G_W*U1[0]+G_H*U2[0],G_ORIGIN[1]+G_W*U1[1]+G_H*U2[1]]));
  ctx.setTransform(dpr*SP.kx*U1[0],dpr*SP.ky*U1[1],dpr*SP.kx*U2[0],dpr*SP.ky*U2[1],dpr*O[0],dpr*O[1]);
  const lw=1/SP.kx;
  ctx.beginPath();ctx.rect(0,0,G_W,G_H);ctx.fillStyle='rgba(255,255,255,0.03)';ctx.fill();ctx.lineWidth=lw;ctx.strokeStyle=S.ink;ctx.stroke();ctx.clip();
  ctx.translate(G_W/2,G_H/2);ctx.scale(zoom,zoom);ctx.translate(-G_W/2,-G_H/2);
  ctx.lineWidth=lw/zoom;ctx.strokeStyle=S.edge;ctx.lineCap='round';
  for(const [x0,y0,x1,y1] of GRAPHD.edges){ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke();}
  ctx.fillStyle=S.tip;
  for(const [x,y,a] of GRAPHD.tips){ctx.save();ctx.translate(x,y);ctx.rotate(a);ctx.beginPath();ctx.moveTo(1.6,0);ctx.lineTo(-1.4,1.1);ctx.lineTo(-1.4,-1.1);ctx.closePath();ctx.fill();ctx.restore();}
  GRAPHD.nodes.forEach(([x,y,r,c],i)=>{const k=c.toLowerCase(),h=hvN[i];let col=k==='#af84ec'?S.n1:k==='#863cef'?S.n2:S.n3;
    if(h>0.01){col=mixCol(col,'#efe4ff',0.55*h);ctx.save();ctx.globalAlpha*=0.5*h;ctx.beginPath();ctx.arc(x,y,r+2.6,0,7);ctx.lineWidth=lw/zoom;ctx.strokeStyle='#d9beff';ctx.stroke();ctx.restore();}
    ctx.beginPath();ctx.arc(x,y,r*(1+0.18*h),0,7);ctx.fillStyle=col;ctx.fill();});
  ctx.restore();}
const hvN=GRAPHD.nodes.map(()=>0);                 // hover highlight per graph node
// where each graph node sits in storyboard px, for a panel at Lo (old units) and a zoom
function graphNodeZones(Lo,zoom){const out=[];
  GRAPHD.nodes.forEach(([x,y,r],i)=>{const X=G_W/2+(x-G_W/2)*zoom,Y=G_H/2+(y-G_H/2)*zoom;if(X<0||X>G_W||Y<0||Y>G_H)return;
    out.push({g:100+i,c:oldToF([Lo[0]+G_ORIGIN[0]+X*U1[0]+Y*U2[0],Lo[1]+G_ORIGIN[1]+X*U1[1]+Y*U2[1]]),r:Math.max(5,r*zoom*1.5)});});
  return out;}

/* ---------- the polling prompt, BFX 13 NEW ---------- */
function pollBox2(pos,open,inner,sel){
  if(open<=0.002)return;
  ctx.save();pushSp(1,1,pos[0]-O13[0],pos[1]-O13[1]+(1-sine(open))*8);
  ctx.globalAlpha*=Math.min(1,open*1.4);
  const X=127.2,Y=716,Wd=260.7,Hd=64.9,h=Hd*(0.35+0.65*sine(open));
  rectF(X,Y,Wd,h,'#863cef');
  if(inner>0.002){ctx.save();poly([[X,Y],[X+Wd,Y],[X+Wd,Y+h],[X,Y+h]],true,false);ctx.clip();ctx.globalAlpha*=inner;
    const dy=(1-inner)*4;
    txt([1,0,0,1,140.4,725.5+dy],'POLLING FREQUENCY?','600 12.68px "Geist Mono", monospace','#ffffff','0px',0,9.5);
    [140,222,304].forEach((x,i)=>{
      let fa=i===0?1:0.4, ga=0.4;
      if(i===1){fa=lerp(0.4,1,sel);ga=lerp(0.4,1,sel);} else if(i===0){fa=lerp(1,0.4,sel);}
      ctx.save();ctx.globalAlpha*=ga;
      if(i===1&&sel>0.01){ctx.shadowColor=`rgba(252,250,255,${(0.6*sel).toFixed(3)})`;ctx.shadowBlur=10*sel*dpr;}
      dashRect(x,749+dy,72,21,`rgba(185,135,255,${fa.toFixed(3)})`,'#fcfaff');ctx.restore();});
    ctx.restore();}
  popSp();ctx.restore();
}

/* ---------- workflow panel, built node by node ---------- */
const HEXD='M 0 0 L -11.4 -1.3 L -19.6 3.4 L -16.4 9.5 L -5 10.8 L 3.2 6.1 Z';
const P4_PAIRS=[[0,1],[1,2],[2,3],[2,4]];
function p4Center(Lo,i){const o=[Lo[0]-P40[0],Lo[1]-P40[1]];const [x,y]=P4_HEX[i];return [x+o[0]-8.2,y+o[1]+4.75];}
function p4Draw(Lo,S,p){const o=[Lo[0]-P40[0],Lo[1]-P40[1]];
  P4_LINKS.forEach((d,j)=>{const k=p.links[j];if(k>0.002)trim(flatten(d,o[0],o[1]),0,k,S.ink);});
  P4_HEX.forEach(([x,y],i)=>{const k=p.nodes[i];if(k<=0.002)return;const c=p4Center(Lo,i),sc=lerp(0.55,1,sine(k));
    const q=flatten(HEXD,x+o[0],y+o[1]).map(pt=>[c[0]+(pt[0]-c[0])*sc,c[1]+(pt[1]-c[1])*sc]);
    ctx.save();ctx.globalAlpha*=sine(k);fillStroke(q,S.hexF,S.ink);ctx.restore();});
}

/* ---------- monitoring panel, alive (slow) ---------- */
function ellPts(c,w,h,n=56){const p=[];for(let i=0;i<=n;i++){const a=-Math.PI/2+i/n*Math.PI*2;p.push([c[0]+w*Math.cos(a),c[1]+h*Math.sin(a)]);}return p;}
function trimLoop(p,a,len,col,lw=1){a=((a%1)+1)%1;const b=a+len;if(b<=1)trim(p,a,b,col,lw);else{trim(p,a,1,col,lw);trim(p,0,b-1,col,lw);}}
function p5Live(Lo,S,live,p){const tt=LIVE_T;const o=[Lo[0]-P50[0],Lo[1]-P50[1]];const at=(x,y)=>[x+o[0],y+o[1]];const ink=S.ink;
  const fr=p.frame??1,ti=p.title??1,h1=p.h1??1,h2=p.h2??1;
  if(fr>0.002){for(const [x,y] of [[192.5,210],[236.5,234]])trim(flatten('M 0 0 L -80.5 43.5 L -80.5 55',...at(x,y)),0,fr,ink);
    trim(flatten('M 0 0 L 0 -11 L -86.8 -58',...at(240.5,289.5)),0,fr,ink);}
  drawBar(bar(...at(148,204.5),[-50.4,27.4],[2.5,1.5]),ink,ti);          // the title line
  ctx.save();ctx.globalAlpha*=live;
  // the two header lines stay put
  [[152.4,216,[-39.9,23],h2],[163.3,205,[-56.4,31.9],h1]].forEach(([x,y,lv,v])=>drawBar(bar(...at(x,y),lv,[1.1,0.6]),ink,v));
  // the bar chart breathes
  [[199.5,224,-10.8,-5.7],[199,231.5,-17.3,-9.2],[198.5,239,-23.8,-12.7],[197.8,246.8,-30.1,-16.5]].forEach(([x,y,dx,dy],i)=>{const p=at(x,y);
    const k=0.62+0.38*(0.5+0.5*Math.sin(tt*0.8+i*1.3))*(0.75+0.25*Math.sin(tt*0.45+i*2.1));
    fillStroke([p,[p[0]+dx*k,p[1]+dy*k],[p[0]+dx*k+2.1,p[1]+dy*k-1.3],[p[0]+2.2,p[1]-1.3]],ink,null);});
  // the big ring: faint track with an arc running round it
  const big=ellPts(at(153.9,254.1),15.4,8.3);ctx.save();ctx.globalAlpha*=0.3;trim(big,0,1,ink);ctx.restore();
  trimLoop(big,tt*0.22,0.3+0.1*Math.sin(tt*0.7),ink,1.6);
  // the small rings fill one after another
  [[222.2,256.1],[238.2,248.1],[239.2,264.1]].forEach(([x,y],i)=>{const pts=ellPts(at(x,y),6.6,3.6,28);
    const u=((tt*0.26-i*0.22)%1+1)%1, f=u<0.2?sine(u/0.2):u<0.45?1:u<0.7?1-sine((u-0.45)/0.25):0;
    if(f>0){poly(pts,true,false);ctx.save();ctx.globalAlpha*=f*0.9;ctx.fillStyle=ink;ctx.fill();ctx.restore();}
    trim(pts,0,1,ink);});
  // the squares light up and go dark
  [[175.9,274],[187.9,268],[198.9,262],[211.9,281],[222.9,275],[187.9,280],[199.9,274],[210.9,268]].forEach(([x,y],i)=>{const p=at(x,y);
    const rate=0.7,k=Math.floor(tt*rate),fr=tt*rate-k,on=n=>hsh(n,i,77)>0.58?1:0,a=lerp(on(k),on(k+1),smooth(0.3,1,fr));
    const q=[p,[p[0]-6.9,p[1]+3.5],[p[0],p[1]+7.2],[p[0]+6.9,p[1]+3.7]];
    if(a>0.01){ctx.save();glow(a*0.6);fillStroke(q,`rgba(160,96,250,${(0.85*a).toFixed(3)})`,null);ctx.restore();}
    fillStroke(q,null,ink);});
  ctx.restore();}

/* ---------- the network, with staggered pulses out and back ---------- */
const LAB={gov:'CUSTOMER 360',pat:'FRAUD',data:'PAYMENTS'};
// placement straight from Figma frame BFX 21 NEW (715:223719): matrix a,b,c,d,e,f in the frame's px
const LABM={data:[0.886,-0.463,0.816,0.579,132,694.039],pat:[0.84,0.542,-0.889,0.457,361.125,685],gov:[0.886,-0.463,0.816,0.579,290,612.328]};
const PULSE={travel:3.0, out:[['data',0],['pat',1.0],['gov',2.0]], back:[['data',4.5],['pat',5.5],['gov',6.5]], cycle:9.6};
// per link: the synced first round, then pulses at their own uneven pace (seeded, so it's the same every visit)
const PULSE_EVENTS=(()=>{const ev={};let seed=7;const rnd=()=>(seed=seed*16807%2147483647)/2147483647;
  for(const [id] of PULSE.out){const list=[];
    list.push({s:PULSE.out.find(o=>o[0]===id)[1],d:PULSE.travel,back:false});
    let at=PULSE.back.find(o=>o[0]===id)[1];list.push({s:at,d:PULSE.travel,back:true});
    at+=PULSE.travel;let back=false;
    while(at<900){at+=0.4+rnd()*2.6;                      // an uneven pause
      const d=2.4+rnd()*1.4;list.push({s:at,d,back});at+=d;
      back=rnd()<0.72?!back:back;}                       // usually out then back, sometimes twice the same way
    ev[id]=list;}
  return ev;})();
function network2(T,pt,labA,cover){
  const cam=camAt(T);pushSp(cam.z,cam.z,FC[0]-cam.z*cam.c[0],FC[1]-cam.z*cam.c[1]);
  const draw={data:seg(T,19.35,19.85,lin),pat:seg(T,19.75,20.25,lin),gov:seg(T,20.3,20.8,lin)};   // node first, then its line: payments, fraud, customer 360
  for(const l of LINKS)if(draw[l.id]>0)trim(l.pts,0,easeOut(draw[l.id]),NET.line);
  if(pt>0){
    ctx.save();ctx.globalAlpha*=clamp(pt/0.6);ctx.shadowColor='rgba(107,16,235,0.85)';ctx.shadowBlur=5*dpr;
    for(const l of LINKS)for(const ev of PULSE_EVENTS[l.id]){
      const v=(pt-ev.s)/ev.d;if(v<=0||v>=1)continue;
      const head=sine(v)*(1+PULSE_LEN);trim(ev.back?l.pts:l.rev,clamp(head-PULSE_LEN),clamp(head),NET.pulse);}
    ctx.restore();}
  ['data','pat','gov'].forEach((id,i)=>{const a=labA?labA[i]:0;if(a<=0.002)return;ctx.save();ctx.globalAlpha*=a;
    txt(LABM[id],LAB[id],'700 14.13px "Geist Mono", monospace',NET.label,'-0.24px',0,12.6+(1-a)*5);ctx.restore();});
  const da=seg(T,19.0,19.45),ga=seg(T,19.95,20.4);
  node(UNITS.data,da,(1-easeOut(da))*10);node(UNITS.gov,ga,(1-easeOut(ga))*10);
  if(cover&&cover.c>0.002){                          // the spec's own panel: its colour turns and its text clears as we pull away
    ctx.save();pushSp(UK,UK,UNITS.pat[0],UNITS.pat[1]);hexBase();const f=cover.f,S=style(f);panel([PX0,PY_REST],f,{S});
    oldSpace();const Lo=toOld([PX0,PY_REST]),c=cover.c;
    slot(Lo,S.ink,1,c);slotDots(Lo,S.ink,c);briefDraw(Lo,S,{lines:BRIEF_LINES.map(()=>c),docs:[c,c,c],g8:G8.half,click:0,fresh:0,rw4:c,rw5:c,f:f});
    popSp();popSp();ctx.restore();}
  else node(UNITS.pat,1);
  const ha=seg(T,18.95,19.9);                      // the central node rises in as the camera pulls back
  if(ha>0){ctx.save();ctx.globalAlpha*=ha;pushSp(1,1,0,(1-easeOut(ha))*16);hub();popSp();ctx.restore();}
  popSp();
}

/* =========================================================================
   STATE → PICTURE
   ========================================================================= */
const ORDER=['P5','P4','C','B','A'];                  // bottom panel first: each panel above covers the ones below
const ZERO_BRIEF=()=>({lines:BRIEF_LINES.map(()=>0),docs:[0,0,0],g8:G8.short.slice(),click:0,fresh:0,slot:0,dots:0,tag:0,rw4:0,rw5:0,ehl:0,ewh:0});
const FULL_BRIEF=(g8=G8.short)=>({lines:BRIEF_LINES.map(()=>1),docs:[1,1,1],g8:g8.slice(),click:0,fresh:0,slot:1,dots:1,tag:0,rw4:1,rw5:1,ehl:0,ewh:0});
const FULL_DET=()=>({struct:1,big:[1,1],hdr:[1,1,1,1],dots:[1,1,1,1],lines:D_TEXT.map(()=>1),ed:[1,1,1,1],tag:0,ehl:0,ewh:0});
const ZERO_DET=()=>({struct:0,big:[0,0],hdr:[0,0,0,0],dots:[0,0,0,0],lines:D_TEXT.map(()=>0),ed:[0,0,0,0],tag:0,ehl:0,ewh:0});
const FULL_P4=()=>({nodes:[1,1,1,1,1],links:[1,1,1,1],mk:1,ds:1});
function drawState(M,hvT){
  if(M.net){network2(M.net.T,M.net.pt,M.net.lab,M.net.cover);return;}
  hexBase();
  for(const id of ORDER){const p=M.panels[id];if(!p||p.a<=0.002)continue;
    const L=[PX0,p.y],S=style(p.f);ctx.save();ctx.globalAlpha*=clamp(p.a);panel(L,p.f,{S});
    oldSpace();const Lo=toOld(L);
    if(id==='A'){slot(Lo,S.ink,1,p.slot);slotDots(Lo,S.ink,p.dots);briefDraw(Lo,S,p);}
    else if(id==='B'){bTicks(Lo,S.stroke,1);detailsDraw(Lo,S,p,hvT);}
    else if(id==='C'){graphDraw(Lo,S,p.g,p.zoom);slot(Lo,S.ink,p.g);slotDots(Lo,S.ink,p.g);}
    else if(id==='P4'){p4Draw(Lo,S,p);markers(Lo,P40,P4_MARK,S.mark,p.mk);
      const C=M.panels.C;if(C&&p.ds>0){const LC=toOld([PX0,C.y]);dashes(P4_MARK.filter((_,i)=>i!==1).map(([x,y])=>[x+(Lo[0]-P40[0]),y+(Lo[1]-P40[1])]),x=>edgeY(LC,x,11),S.dash,p.ds);}}
    else if(id==='P5'){p5Live(Lo,S,p.live,p);markers(Lo,P50,P5_MARK,S.mark,p.mk);
      const P4=M.panels.P4;if(P4&&p.ds>0){const L4=toOld([PX0,P4.y]);dashes(P5_MARK.filter((_,i)=>i!==1).map(([x,y])=>[x+(Lo[0]-P50[0]),y+(Lo[1]-P50[1])]),x=>edgeY(L4,x,11),S.dash,p.ds);}}
    popSp();
    if(p.tag>0.002)tag(L,id==='A'?'brief':id==='B'?'details':'graph',p.tag);
    ctx.restore();}
  if(M.poll)pollBox2(M.poll.pos,M.poll.open,M.poll.inner,M.poll.sel);
  CURSOR_K=Math.min(1,1.02/sBase)/((M.view||VIEW).k||1);   // cursors stay the size they were, however large the graphic
  for(const id in M.cur){const c=M.cur[id];if(c.a>0.002)drawCursor(c.k,c.pos,c.a,c.press||0);}
  if(window.__hiwDbg){const R=[];for(const id in M.cur){const c=M.cur[id];if(c.a<0.3)continue;const C=CURS[c.k],sh=SHAPES[C.sh];
      let x0=1e9,y0=1e9,x1=-1e9,y1=-1e9;for(const q of sh.pa){x0=Math.min(x0,q[0]);x1=Math.max(x1,q[0]);y0=Math.min(y0,q[1]);y1=Math.max(y1,q[1]);}
      const dx=c.pos[0]-sh.O[0],dy=c.pos[1]-sh.O[1],tx=sh.tip[0]+dx,ty=sh.tip[1]+dy,k=CURSOR_K,sc=r=>[tx+(r[0]-tx)*k,ty+(r[1]-ty)*k,tx+(r[2]-tx)*k,ty+(r[3]-ty)*k];
      R.push([id,sc([x0+dx,y0+dy,x1+dx,y1+dy]),sc([c.pos[0]+C.box[0],c.pos[1]+C.box[1],c.pos[0]+C.box[0]+C.box[2],c.pos[1]+C.box[1]+C.box[3]])]);}
    for(let i=0;i<R.length;i++)for(let j=i+1;j<R.length;j++)for(const a of R[i].slice(1))for(const b of R[j].slice(1)){
      const w=Math.min(a[2],b[2])-Math.max(a[0],b[0]),h=Math.min(a[3],b[3])-Math.max(a[1],b[1]);
      if(w>-4&&h>-4)window.__hiwDbg.push([SEC[curSec].i,SEC[curSec].step,+(SEC[curSec].clock-SEC[curSec].dwell).toFixed(2),R[i][0],R[j][0],Math.round(w),Math.round(h)]);}}
  CURSOR_K=1;
}
/* morph two states: shared things glide, new panels rise in from just below, leaving ones sink away */
function mixV(a,b,k){if(Array.isArray(a))return a.map((v,i)=>mixV(v,b[i]??v,k));if(typeof a==='number'&&typeof b==='number')return lerp(a,b,k);return k<0.5?a:b;}
function mixObj(a,b,k){const o={};for(const key of new Set([...Object.keys(a),...Object.keys(b)])){o[key]=a[key]===undefined?b[key]:b[key]===undefined?a[key]:mixV(a[key],b[key],k);}return o;}
function mixObjStaged(a,b,ky,kc){const o={};for(const key of new Set([...Object.keys(a),...Object.keys(b)])){
  o[key]=a[key]===undefined?b[key]:b[key]===undefined?a[key]:mixV(a[key],b[key],key==='y'?ky:kc);}return o;}
function mixState(A,B,kRaw){
  if(kRaw>=1)return B;
  const k=sine(kRaw);
  // into the flywheel: the panels gather down first; the colour and the text follow once they're together
  const ky=B.condense?sine(kRaw/0.55):k, kc=B.condense?sine((kRaw-0.45)/0.55):k;
  const M={panels:{},cur:{},view:mixObj(A.view||VIEW,B.view||VIEW,k),zones:null,poll:null,net:null};
  for(const id of ORDER){const a=A.panels[id],b=B.panels[id];
    if(a&&b)M.panels[id]=mixObjStaged(a,b,ky,kc);
    else if(b)M.panels[id]={...b,a:b.a*clamp(k/0.12),y:lerp(REST_Y,b.y,ky)};
    else if(a)M.panels[id]={...a,a:a.a*(1-clamp((k-0.88)/0.12)),y:lerp(a.y,REST_Y,ky),tag:(a.tag||0)*(1-k)};}
  for(const id of new Set([...Object.keys(A.cur),...Object.keys(B.cur)])){const a=A.cur[id],b=B.cur[id];
    if(a&&b)M.cur[id]={k:b.k,pos:lerp2(a.pos,b.pos,k),a:lerp(a.a,b.a,k),press:b.press};
    else if(b)M.cur[id]={...b,a:b.a*k};
    else M.cur[id]={...a,a:a.a*(1-k),pos:add(a.pos,[0,-10*k])};}
  if(A.poll&&B.poll)M.poll=mixObj(A.poll,B.poll,k);
  else if(A.poll||B.poll){const p=A.poll||B.poll,w=A.poll?1-k:k;M.poll={...p,open:p.open*w,inner:p.inner*w};}
  return M;
}

/* =========================================================================
   THE FOUR SECTIONS — scene(step,t) returns the state; len = seconds a
   sub-step plays (animation + a hold) before its countdown runs out.
   ========================================================================= */
const REST_Y=PY_REST, LoAt=y=>toOld([PX0,y]);
const spawn=(t,a,b)=>sine((t-a)/(b-a));                           // a cursor fading and gliding in
const cur=(k,pos,a,press=0)=>({k,pos,a,press});

/* ---- 01 Start with the Spec ---- */
const SPEC={};
// the integration engineer's edit: the whole third goals line, start to end, then the first half of the next one
const RW={line:4,next:5,half:0.5};
// the edit colour: white while its panel is worked on; once it steps back, the panel's own muted violet, a little more saturated
// h: how much the edits still stand out (1 through the Spec step; 0 from Stay in control on: the same colour as every line)
// w: how white they still are (only while their panel is being worked on); both fade, never switch
const editCol=(S,f,h,w)=>{h=h||0;return mixCol(mixCol(S.ink,'#5a22b5',0.45*h),'#ffffff',(1-clamp(f||0))*Math.pow(w||0,4));};
const GAP_B=0.045, GAP_D=0.08;                       // the gap between old text and a rewrite (fraction of a line)
// where each person floats once their part is done (arrow-tip positions): just off the panel, clear of each other
const PARK={ia:[548,632],dw:[258,700],ie:[468,728],ba:[352,806]};
// beside the details panel (the brief has moved up above it)
const PARKD={dw:[258,700],ie:[468,728]};
const bob=(t,ph)=>[1.6*Math.sin(t*1.05+ph),2.6*Math.sin(t*0.8+ph*1.7)];
const MOVE=1.8;                                     // every glide to or from a resting spot
const OPT={speed:112,min:0.65,max:1.2};             // slower, softer travel between items
// follow a writing plan, then glide to a resting spot and float there
function handOff(P,t,sh,park,ph,leaveAt){const r=playPlan(P,t);const w=tipTo(sh,add(r.head,sh==='dl'?[1.5,-2]:[0,0]));
  const o=glide((t-leaveAt)/MOVE);return lerp2(w,tipTo(sh,add(park,bob(t,ph))),o);}
// the same, in arrow-tip terms (the digital worker is drawn from its tip)
function handOffTip(P,t,park,ph,leaveAt){const r=playPlan(P,t);const w=add(r.head,[1.5,-2]);
  return lerp2(w,add(park,bob(t,ph)),glide((t-leaveAt)/MOVE));}
const ZOOM={cx:373.5,cy:638,k:1.29};
const zoomView=u=>({cx:lerp(VIEW.cx,ZOOM.cx,u),cy:lerp(VIEW.cy,ZOOM.cy,u),k:lerp(1,ZOOM.k,u)});
const DW_TIP=p=>tipTo('up',p);                       // digital worker: arrow at the top-right corner of its label, as everywhere
// the details edits: in each tile, part of its second line (reading order), done by the integration engineer
// tile 1: its second line; tile 2: its last line; tile 3: its first line; tile 4: its third line
const ED=[{k:1,s0:0.22,s1:0.68},{k:7,s0:0.30,s1:0.78},{k:8,s0:0.16,s1:0.58},{k:14,s0:0.36,s1:0.84}];
{
  const Lo=LoAt(REST_Y);
  const mk=i=>{const f=briefLineF(Lo,i);return {kind:'line',i,a:f.a,b:f.b,dur:wdur(f.a,f.b,SPEED_BRIEF)};};
  // 1. the integration architect: the two name lines; a beat; then off to its spot
  const iaItems=[mk(0),mk(1)];iaItems[0].travel=2.1;
  SPEC.iaFrom=add(iaItems[0].a,[95,-95]);
  SPEC.ia=plan(iaItems,SPEC.iaFrom,1.3,OPT);
  SPEC.iaOut=SPEC.ia.end+0.4;
  // 2. the digital worker writes the first two goals lines, then steps away to the lower left of the hex;
  //    while it goes, the rest of the goals write themselves, quicker and quicker
  const dwItems=[mk(2),mk(3)];dwItems[0].travel=2.0;
  SPEC.dwbFrom=add(dwItems[0].a,[-105,-92]);
  SPEC.dwb=plan(dwItems,SPEC.dwbFrom,SPEC.iaOut+0.55,OPT);
  SPEC.dwOut=SPEC.dwb.end+0.2;
  SPEC.autoB=[];{let s=SPEC.dwOut+0.15;for(let i=4,k=0;i<BRIEF_LINES.length;i++,k++){const f=mk(i),d=f.dur*Math.max(0.3,0.82*Math.pow(0.74,k));
    SPEC.autoB.push({i,s,d});s+=d+0.05;}SPEC.autoEnd=s;}
  // 3. the business analyst, half a second after: rewrites the third goals line from its start to its end,
  //    snaps down to the next line and rewrites its first half; a beat; then off to its spot
  const L4=briefLineF(Lo,RW.line),L5=briefLineF(Lo,RW.next);
  SPEC.L4=L4;SPEC.L5=L5;SPEC.L5h=lerp2(L5.a,L5.b,RW.half);
  SPEC.baIn=Math.max(SPEC.autoEnd+0.45,SPEC.dwOut+MOVE*0.6);
  SPEC.baFrom=add(L4.a,[118,132]);
  SPEC.baAt=SPEC.baIn+2.0;
  SPEC.e4a=SPEC.baAt+0.3;SPEC.e4b=SPEC.e4a+wdur(L4.a,L4.b,SPEED_BRIEF*0.72);
  SPEC.e5a=SPEC.e4b+0.75;SPEC.e5b=SPEC.e5a+wdur(L5.a,SPEC.L5h,SPEED_BRIEF*0.72);
  SPEC.baOut=SPEC.e5b+0.4;
  // 4. the integration engineer, a beat after the analyst has left: brings the context — the three documents
  const docItems=DOCS.map((_,i)=>{const c=docCenterF(Lo,i);return {kind:'doc',i,a:c,b:c,dur:0.5,after:0.18,travel:i===0?1.8:0.95};});
  SPEC.ieFrom=add(docItems[0].a,[205,78]);
  SPEC.ie=plan(docItems,SPEC.ieFrom,SPEC.baOut+0.55,OPT);
  SPEC.ieOut=SPEC.ie.end+0.35;
  SPEC.bE=SPEC.ieOut+MOVE;
  // DETAILS: the digital worker writes the first tile and steps away to the lower left of the hex; while it goes,
  // the other three tiles write themselves, quicker and quicker. The integration engineer reworks part of each tile
  // the moment it is written: the first, then straight on to the second, the third and the fourth.
  SPEC.tiles=tileQuads(Lo);
  SPEC.lineEnds=D_TEXT.map(d=>{const b=bar(d.x+(Lo[0]-B0[0]),d.y+(Lo[1]-B0[1]),d.lv,d.sv);return {a:oldToF(b.a),b:oldToF(b.b)};});
  const t0Items=[0,1,2,3].map(r=>{const L=SPEC.lineEnds[r];const it={i:r,j:0,a:L.a,b:L.b,dur:wdur(L.a,L.b,SPEED_DETAIL),after:r===3?0.2:0};if(r===0)it.travel=2.0;return it;});
  SPEC.details=plan(t0Items,PARK.dw,1.5,{speed:105,min:0.55,max:1.0});
  SPEC.dE=SPEC.details.end;SPEC.dOut=SPEC.dE+0.1;
  SPEC.autoD=[];{let s=SPEC.dOut+0.2,k=0;for(let j=1;j<4;j++)for(let r=0;r<4;r++){const i=j*4+r,L=SPEC.lineEnds[i];
    const d=wdur(L.a,L.b,SPEED_DETAIL)*Math.max(0.34,0.8*Math.pow(0.88,k));SPEC.autoD.push({i,j,s,d});s+=d+(r===3?0.2:0.04);k++;}}
  const lastOf=j=>{const x=SPEC.autoD.filter(a=>a.j===j);return x[x.length-1];};
  SPEC.tileDone=[SPEC.details.items[3].te,...[1,2,3].map(j=>{const x=lastOf(j);return x.s+x.d;})];
  SPEC.tileIn=[SPEC.details.items[0].ts-Math.min(SPEC.details.items[0].tr,0.95)*0.55,...[1,2,3].map(j=>SPEC.autoD.find(a=>a.j===j).s-0.4)];
  {const RULE=[1,3,0,2],WIN=[[0.22,0.68],[0.30,0.78],[0.16,0.58],[0.36,0.84]];let prev=PARK.ie,free=0;SPEC.ed=[];
   for(let n=0;n<4;n++){const k=n*4+RULE[n],L=SPEC.lineEnds[k],[s0,s1]=WIN[n];
     const A=lerp2(L.a,L.b,s0),B=lerp2(L.a,L.b,s1),dur=wdur(A,B,SPEED_DETAIL*0.7),tr=n===0?1.6:0.95;
     const t0=Math.max(free,SPEC.tileDone[n]+(n===0?0.05:0.1-tr*0.7)),ts=Math.max(t0+tr,SPEC.tileDone[n]+(n===0?0.7:0.12)),te=ts+dur,tA=te+0.2,last=n===3;
     const side=last?PARKD.ie:B,tB=last?tA+0.9:tA+0.01;
     SPEC.ed.push({k,s0,s1,from:prev,a:A,b:B,t0,ts,te,side,tA,tB});prev=side;free=tA;}}
  SPEC.order=[0,1,2,3];
  SPEC.edOf=new Array(16).fill(-1);SPEC.ed.forEach((e,n)=>SPEC.edOf[e.k]=n);   // which edit (if any) each line carries
  SPEC.ieDone=SPEC.ed[3].te;SPEC.ieOutD=SPEC.ed[3].tB+0.2;
}
if(window.__hiwDbg)window.__SPEC=SPEC;
SPEC.len=[SPEC.bE+1.0+3.0, SPEC.ieOutD+MOVE+0.6+3.0, 10.2];
function specScene(step,t){
  const M={panels:{},cur:{},view:VIEW,zones:null};
  if(step===0){
    const A=ZERO_BRIEF();
    for(const a of SPEC.autoB)A.lines[a.i]=clamp((t-a.s)/a.d);
    for(const P of [SPEC.ia,SPEC.dwb,SPEC.ie]){const r=playPlan(P,t);P.items.forEach((it,k)=>{if(it.kind==='line')A.lines[it.i]=r.prog[k];else A.docs[it.i]=r.prog[k];});}
    A.rw4=sine((t-SPEC.e4a)/(SPEC.e4b-SPEC.e4a));A.rw5=sine((t-SPEC.e5a)/(SPEC.e5b-SPEC.e5a));
    A.slot=sine(t/0.8);A.dots=sine((t-0.35)/0.6);A.tag=sine((t-0.45)/0.9);
    M.panels.A={y:REST_Y,f:0,a:1,...A,ehl:1,ewh:1};
    M.cur.ia=cur('ia',handOff(SPEC.ia,t,'dl',PARK.ia,0,SPEC.iaOut),spawn(t,1.3,2.3));
    const dwT0=SPEC.dwb.items[0].ts-SPEC.dwb.items[0].tr;
    if(t>dwT0-0.05){const c=cur('dw',DW_TIP(handOffTip(SPEC.dwb,t,PARK.dw,2.1,SPEC.dwOut)),spawn(t,dwT0,dwT0+0.9));c.dr=1;M.cur.dw=c;}
    if(t>SPEC.baIn-0.05){const tip=q=>tipTo('ul',q);let p;
      if(t<SPEC.baAt)p=lerp2(tip(SPEC.baFrom),tip(SPEC.L4.a),glide((t-SPEC.baIn)/(SPEC.baAt-SPEC.baIn)));
      else if(t<SPEC.e4b)p=tip(lerp2(SPEC.L4.a,SPEC.L4.b,A.rw4));
      else if(t<SPEC.e5a)p=tip(lerp2(SPEC.L4.b,SPEC.L5.a,glide((t-SPEC.e4b-0.08)/(SPEC.e5a-SPEC.e4b-0.12))));
      else if(t<SPEC.baOut)p=tip(lerp2(SPEC.L5.a,SPEC.L5h,A.rw5));
      else p=lerp2(tip(SPEC.L5h),tip(add(PARK.ba,bob(t,5.3))),glide((t-SPEC.baOut)/MOVE));
      M.cur.ba=cur('ba',p,spawn(t,SPEC.baIn,SPEC.baIn+0.9));}
    const ieT0=SPEC.ie.items[0].ts-SPEC.ie.items[0].tr;
    if(t>ieT0-0.05)M.cur.ie=cur('ie',handOff(SPEC.ie,t,'ul',PARK.ie,3.7,SPEC.ieOut),spawn(t,ieT0,ieT0+0.9));
    const doneG={1:A.lines[0]>0.999&&A.lines[1]>0.999,2:A.lines.slice(2).every(v=>v>0.999)&&A.rw5>0.999,3:A.docs.every(v=>v>0.999)};
    M.zones=makeZones(LoAt(REST_Y)).filter(z=>doneG[z.g]);
  }
  if(step===1){
    const k=sine(t/1.4);
    M.panels.A={y:lerp(REST_Y,494.8,k),f:sine((t-0.2)/1.2),a:1,...FULL_BRIEF(),tag:1-sine(t/0.5),ehl:1,ewh:1};
    const r=playPlan(SPEC.details,t),B=ZERO_DET();SPEC.details.items.forEach((it,k)=>{if(it.i>=0)B.lines[it.i]=r.prog[k];});
    for(const a of SPEC.autoD)B.lines[a.i]=clamp((t-a.s)/a.d);B.struct=sine((t-0.5)/0.7);
    B.hdr=SPEC.tileIn.map(s=>sine((t-s)/0.7));B.dots=SPEC.tileIn.map(s=>sine((t-s-0.45)/0.5));
    B.tag=sine((t-1.0)/0.9);B.big=[sine((t-1.3)/0.7),sine((t-1.7)/0.7)];
    B.ed=SPEC.ed.map(e=>sine((t-e.ts)/(e.te-e.ts)));
    M.panels.B={y:REST_Y+(1-sine((t-0.1)/1.0))*16,f:0,a:1,...B,ehl:1,ewh:1};
    // the worker never leaves: from its spot to tile after tile, then to its spot beside this panel
    {const w=add(r.head,[1.5,-2]);const c=cur('dw',DW_TIP(lerp2(w,add(PARKD.dw,bob(t,2.1)),glide((t-SPEC.dOut)/MOVE))),1);c.dr=1;M.cur.dw=c;}
    // the engineer: from its spot, one tile behind the worker, reworking part of each; then beside this panel
    {const tip=q=>tipTo('ul',q);let p=tip(add(PARK.ie,bob(t,3.7)));
     for(const [j,e] of SPEC.ed.entries()){if(t<e.t0)break;
       const from=j===0?add(PARK.ie,bob(e.t0,3.7)):e.from;
       if(t<e.ts)p=lerp2(tip(from),tip(e.a),glide((t-e.t0)/(e.ts-e.t0)));
       else if(t<e.te)p=tip(lerp2(e.a,e.b,sine((t-e.ts)/(e.te-e.ts))));
       else if(t<e.tA)p=tip(e.b);
       else p=tip(lerp2(e.b,e.side,glide((t-e.tA)/(e.tB-e.tA))));}
     if(t>SPEC.ieOutD)p=lerp2(tip(SPEC.ed[3].side),tip(add(PARKD.ie,bob(t,3.7))),glide((t-SPEC.ieOutD)/MOVE));
     M.cur.ie=cur('ie',p,1);}
    M.zones=SPEC.tiles.filter((z,j)=>B.lines.slice(j*4,j*4+4).every(v=>v>0.999)).map(z=>({g:10+z.m,q:z.q}));
  }
  if(step===2){
    const k=sine(t/1.4);
    M.panels.A={y:lerp(494.8,474.8,k),f:1,a:1,...FULL_BRIEF(),ehl:1};
    M.panels.B={y:lerp(REST_Y,498.8,k),f:sine((t-0.2)/1.2),a:1,...FULL_DET(),tag:1-sine(t/0.5),ehl:1};
    const Cy=REST_Y+(1-sine((t-0.1)/1.0))*16;
    M.panels.C={y:Cy,f:0,a:1,g:sine((t-0.6)/0.9),zoom:lerp(3.0,1,sine((t-0.6)/4.6)),tag:sine((t-0.6)/1.0)};
    if(t>1.6)M.zones=graphNodeZones(LoAt(M.panels.C.y),M.panels.C.zoom);
    // the worker and the enterprise architect float on the hex either side of the graph, labels hanging outward
    M.cur.ea=cur('ea',tipTo('ul',add(PARK.ia,bob(t,0.7))),spawn(t,1.4,2.3));
    {const c=cur('dw',DW_TIP(add(PARKD.dw,bob(t,2.1))),1);c.dr=1;M.cur.dw=c;}
  }
  return M;
}

/* ---- 02 Stay in control ---- */
// the worker picks out the last two lines, asks; the engineer chooses; the two lines clear themselves,
// the worker writes the new ones (white from the start, the last one shorter) and returns beside the panel
const CTRL={dw0:[247.4,613],dw3:[308.6,646],clear:6.6};
{
  const Lo=LoAt(594.8);
  const l7=briefLineF(Lo,7), n8=briefLineF(Lo,8,G8.half), o8=briefLineF(Lo,8,G8.long);
  CTRL.hit=lerp2(lerp2(l7.a,l7.b,0.55),lerp2(o8.a,o8.b,0.55),0.5);       // the click lands on the two lines
  CTRL.dw3=tipTo('up',CTRL.hit);
  {const d0=[o8.a[0]-o8.b[0],o8.a[1]-o8.b[1]],n=Math.hypot(...d0),d=[d0[0]/n,d0[1]/n];   // along the lines, toward their start
   const A=[PX0,594.8],B=add(A,PB);                                   // the panel's lower-left edge
   const ex=B[0]-A[0],ey=B[1]-A[1],h=CTRL.hit;                         // where the line through the click meets that edge
   const u=((A[0]-h[0])*ey-(A[1]-h[1])*ex)/(d[0]*ey-d[1]*ex);
   CTRL.parkTip=[h[0]+d[0]*(u+20),h[1]+d[1]*(u+20)];                  // just outside it, 20px on
   CTRL.park=tipTo('up',CTRL.parkTip);}
  CTRL.opt=add([262,761],[CTRL.park[0]-O13[0],CTRL.park[1]-O13[1]]);  // the second option of the prompt under it
  CTRL.items=[{kind:'w7',a:l7.a,b:l7.b,dur:wdur(l7.a,l7.b,SPEED_BRIEF),travel:1.1},{kind:'w8',a:n8.a,b:n8.b,dur:wdur(n8.a,n8.b,SPEED_BRIEF)}];
  CTRL.items[0].travel=1.3;
  CTRL.plan=plan(CTRL.items,CTRL.parkTip,CTRL.clear+0.8,{speed:150,min:0.45,max:0.8});
  CTRL.end=CTRL.plan.end;
}
CTRL.len=[CTRL.end+1.6+3.0];
function ctrlScene(step,t){
  const M={panels:{},cur:{},view:VIEW,zones:null};
  const r=playPlan(CTRL.plan,t);
  const A=FULL_BRIEF(G8.long);
  const gone=sine((t-CTRL.clear)/0.8);                             // the old two lines retract on their own
  if(t<CTRL.clear+0.8){A.lines[7]=1-gone;A.lines[8]=1-gone;}
  else{A.g8=G8.half.slice();A.lines[7]=r.prog[0];A.lines[8]=r.prog[1];}
  A.click=sine((t-1.45)/0.3);                                       // picked: white, and the new lines are white too
  M.panels.C={y:REST_Y,f:1,a:1,g:1,zoom:1,tag:0};
  M.panels.B={y:608.8,f:1,a:1,...FULL_DET()};
  M.panels.A={y:594.8,f:0,a:1,...A};
  const at3=lerp2(CTRL.dw0,CTRL.dw3,easeOut(clamp(t/1.45)));       // glides in and lands on the lines as it clicks — one motion
  const parked=lerp2(at3,CTRL.park,glide((t-1.62)/1.15));        // and leaves straight away
  let dw=parked;                                                   // after the click it steps back a little and waits there
  if(t>CTRL.plan.items[0].ts-CTRL.plan.items[0].tr)dw=tipTo('up',add(r.head,[0,-2.5]));
  if(t>CTRL.end+0.2)dw=lerp2(tipTo('up',add(CTRL.plan.last,[0,-2.5])),CTRL.dw0,sine(clamp((t-CTRL.end-0.2)/1.4)));
  M.cur.dw=cur('dw',dw,spawn(t,0,0.7),Math.sin(Math.PI*clamp((t-1.3)/0.32)));
  M.poll={pos:parked,open:sine((t-2.4)/0.6)*(1-sine((t-5.9)/0.5)),inner:sine((t-2.7)/0.5)*(1-sine((t-5.8)/0.3)),sel:sine((t-5.0)/0.4)};   // the prompt sits under the worker
  const tgt=tipTo('ul',CTRL.opt);let p=lerp2([440,800],tgt,sine(clamp((t-3.2)/1.6)));p=lerp2(p,[470,820],sine(clamp((t-6.1)/1.1)));
  M.cur.ie=cur('ie',p,spawn(t,3.2,4.0)*(1-spawn(t,6.4,7.2)),Math.sin(Math.PI*clamp((t-4.95)/0.3)));
  return M;
}

/* ---- 03 Delegate the lifecycle ---- */
const DEL={slideA:[257.4,620],slideB:[345.4,665.7],monA:[275.4,669],monB:[365.4,715.7]};
{
  const Lo4=LoAt(REST_Y);
  DEL.items=P4_HEX.map((_,i)=>{const c=oldToF(p4Center(Lo4,i));return {i,a:c,b:c,dur:0.55,after:0.15};});
  DEL.items[0].travel=1.5;
  DEL.from=add(DEL.items[0].a,[-38,26]);
  DEL.plan=plan(DEL.items,DEL.from,0.0,{speed:120,min:0.7,max:1.1});
  DEL.end=DEL.plan.end;
}
DEL.len=[DEL.end+1.4+4.5, 11.0];
const DEL_STACK=()=>({A:{y:474.8,f:1,a:1,...FULL_BRIEF(G8.half)},B:{y:487.8,f:1,a:1,...FULL_DET()},C:{y:500.8,f:1,a:1,g:1,zoom:1,tag:0}});
function delScene(step,t){
  const M={panels:{},cur:{},view:VIEW,zones:null};
  const S0=DEL_STACK();
  if(step===0){
    Object.assign(M.panels,S0);
    const r=playPlan(DEL.plan,t),P4={nodes:[0,0,0,0,0],links:[0,0,0,0],mk:1,ds:1};
    const ct=it=>it.ts-0.22*it.tr;                                 // click as it arrives (the glide settles slowly, so don't wait for it)
    DEL.plan.items.forEach(it=>{P4.nodes[it.i]=clamp((t-ct(it)-0.08)/0.8);});
    P4_PAIRS.forEach(([,b],j)=>{const it=DEL.plan.items[b];P4.links[j]=sine((t-ct(it)-0.05)/0.9);});
    M.panels.P4={y:REST_Y,f:0,a:1,...P4};
    let pos=tipTo('up',add(r.head,[0,-1]));
    const e=DEL.end+0.2;
    if(t>e){const s0=tipTo('up',add(DEL.plan.last,[0,-1])),u=t-e;pos=u<1.4?lerp2(s0,DEL.slideA,sine(u/1.4)):lerp2(DEL.slideA,DEL.slideB,pingpong(u-1.4,4.6));}
    let press=0;for(const it of DEL.plan.items){const u=(t-ct(it))/0.32;if(u>0&&u<1)press=Math.sin(Math.PI*u);}
    M.cur.dw=cur('dw',pos,spawn(t,0,0.9),press);
  }
  if(step===1){
    const k=sine(t/1.6);
    M.panels.A={...S0.A,y:lerp(474.8,449.8,k)};M.panels.B={...S0.B,y:lerp(487.8,462.8,k)};M.panels.C={...S0.C,y:lerp(500.8,475.8,k)};
    M.panels.P4={y:lerp(REST_Y,513.8,k),f:sine((t-0.2)/1.4),a:1,...FULL_P4()};
    M.panels.P5={y:REST_Y+(1-sine((t-0.2)/1.2))*16,f:0,a:sine((t-0.2)/1.0),frame:sine((t-0.9)/0.8),title:sine((t-1.2)/0.7),h1:sine((t-1.6)/0.7),h2:sine((t-1.9)/0.7),
      live:sine((t-2.4)/1.0),mk:sine((t-1.2)/0.4),ds:clamp((t-1.5)/0.8)};
    // the same digital worker carries on: it glides down to the new panel's edge and runs along it
    M.cur.dw=cur('dw',lerp2(DEL.monA,DEL.monB,pingpong(Math.max(0,t-1.6),3.8)),1);
  }
  return M;
}

/* ---- 04 See the AI expertise flywheel build ---- */
// first frame: only the spec. Every panel sinks down into the one on the hex; then the camera pulls back.
const FLY={slow:1.9};
FLY.pstart=(21.25-18.8)*FLY.slow+1.4;              // pulses start once the labels are in
FLY.len=[FLY.pstart+PULSE.cycle+0.8];
// the first frame: every panel gathered down onto the hex, the brief still on top with its text
const FLY_GATHER=()=>({panels:{
  P5:{y:REST_Y,f:1,a:1,live:0,mk:0,ds:0,frame:1,title:1,h1:1,h2:1},P4:{y:REST_Y,f:1,a:1,...FULL_P4(),mk:0,ds:0},
  C:{y:REST_Y,f:1,a:1,g:1,zoom:1,tag:0},B:{y:REST_Y,f:1,a:1,...FULL_DET()},A:{y:REST_Y,f:1,a:1,...FULL_BRIEF(G8.half)}},cur:{},view:VIEW,zones:null});
const FLY_COVER=t=>({f:1-sine(t/1.2),c:1-sine((t-0.15)/1.2)});   // colour turns, text clears — while the camera already starts out
const FLY_BASE=()=>({condense:true,panels:{
  P5:{y:REST_Y,f:0,a:1,live:0,mk:0,ds:0,frame:0,title:0,h1:0,h2:0},P4:{y:REST_Y,f:0,a:1,nodes:[0,0,0,0,0],links:[0,0,0,0],mk:0,ds:0},
  C:{y:REST_Y,f:0,a:1,g:0,zoom:1,tag:0},B:{y:REST_Y,f:0,a:1,...ZERO_DET()},A:{y:REST_Y,f:0,a:1,...ZERO_BRIEF()}},cur:{},view:VIEW,zones:null});
const flyT=t=>Math.min(21.5,18.8+Math.max(0,t)/FLY.slow);
function flyView(T,netK){const b=FLY_U(T);return {cx:lerp(VIEW.cx,311,b),cy:lerp(VIEW.cy,662,b),k:lerp(1,netK,b)};}
function flyScene(step,t,env){
  if(t<=0)return FLY_GATHER();
  const T=flyT(t),z=(21.25-18.8)*FLY.slow;   // labels only once the camera has fully pulled back
  return {panels:{},cur:{},view:flyView(T,env.netK),zones:null,net:{T,pt:t-FLY.pstart,cover:FLY_COVER(t),lab:[0,1,2].map(i=>sine((t-z-0.2-i*0.3)/0.8))}};
}

// one digital worker everywhere (arrow at the top right of its label); scenes that placed it with the down arrow are converted
function normDW(M){for(const id of ['dw','dwd']){const c=M.cur&&M.cur[id];if(!c)continue;
  if(!c.dr&&id==='dwd'){const tip=add(c.pos,TIP.dl);c.pos=tipTo('up',tip);}c.dr=1;
  c.k='dw';if(id==='dwd'){delete M.cur.dwd;M.cur.dw=c;}}return M;}
const SECTIONS=[
  {key:'spec',scene:(s,t,e)=>normDW(specScene(s,t,e)),len:SPEC.len},
  {key:'ctrl',scene:(s,t,e)=>normDW(ctrlScene(s,t,e)),len:CTRL.len},
  {key:'del', scene:(s,t,e)=>normDW(delScene(s,t,e)),len:DEL.len},
  {key:'fly', scene:flyScene, len:FLY.len},
];

/* =========================================================================
   HOVER CAPTIONS
   ========================================================================= */
const CAPS={1:['Name','Name of the Digital Worker.'],2:['Goals','Details about integration so the Digital Worker can structure the integration.'],3:['Sources','Context about the goals, like files and documentation.'],
  11:['Trigger','When the integration runs: an event, a schedule or an API call.'],
  12:['Systems','The source and target systems, with their endpoints and auth.'],
  10:['Mapping','How each field moves and transforms between the systems.'],
  13:['Error handling','Retries, alerts and fallbacks for when something fails.']};
{const SYS=['Salesforce','SAP S/4HANA','Stripe','Snowflake','Kafka','HubSpot','Postgres','Workday','NetSuite','Shopify','Zendesk','Amazon S3','BigQuery','Jira'];
 const KIND=['Source','Target','Transform','Event','Endpoint','Dataset'];
 GRAPHD.nodes.forEach((_,i)=>{CAPS[100+i]=[`${SYS[(i*5)%SYS.length]} · ${KIND[(i*7)%KIND.length]}`,'Placeholder: what this node does in the integration and how it connects to its neighbours.'];});}
function segDist(p,a,b){const dx=b[0]-a[0],dy=b[1]-a[1];const t=clamp(((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);}
function inQuad(p,q){let sg=0;for(let i=0;i<4;i++){const a=q[i],b=q[(i+1)%4];const c=(b[0]-a[0])*(p[1]-a[1])-(b[1]-a[1])*(p[0]-a[0]);if(c!==0){if(sg===0)sg=Math.sign(c);else if(Math.sign(c)!==sg)return false;}}return true;}
function makeZones(L){const o=[L[0]-A0[0],L[1]-A0[1]];const z=[];
  BRIEF_LINES.forEach(ln=>{const [x,y,lv,sv]=ln.b;const b=bar(x+o[0],y+o[1],lv,sv);z.push({g:ln.g,a:oldToF(b.a),b:oldToF(b.b)});});
  DOCS.forEach(([x,y])=>z.push({g:3,q:[[x+o[0],y+o[1]],[x+o[0]+16.5,y+o[1]-9.05],[x+o[0]+33,y+o[1]-0.15],[x+o[0]+16.5,y+o[1]+8.95]].map(oldToF)}));
  return z;}
function pickZone(zones,p){if(!zones||!p)return 0;let best=0,bd=6;
  for(const z of zones){if(z.q){if(inQuad(p,z.q))return z.g;}
    else if(z.c){const d=Math.hypot(p[0]-z.c[0],p[1]-z.c[1])-z.r+6;if(d<bd){bd=d;best=z.g;}}
    else{const d=segDist(p,z.a,z.b);if(d<bd){bd=d;best=z.g;}}}return best;}

/* =========================================================================
   FINAL SMOOTHING — whatever the state does (a morph interrupted by a fast
   scroll, a tab click, a step change), what's drawn follows it through two
   chained easing filters, so every value glides and nothing jumps.
   ========================================================================= */
const GLIDE=15;                                   // per second; ~0.13 s of softening
function glideV(p,t,k){
  if(typeof t==='number')return typeof p==='number'?p+(t-p)*k:t;
  if(Array.isArray(t))return t.map((v,i)=>glideV(Array.isArray(p)?p[i]:undefined,v,k));
  if(t&&typeof t==='object'){const o={};for(const key in t)o[key]=glideV(p&&typeof p==='object'?p[key]:undefined,t[key],k);return o;}
  return t;
}
function glideMap(prev,tgt,k,gone,born){       // panels / cursors: things that leave fade out, things that arrive fade in
  const out={};
  for(const id of new Set([...Object.keys(prev||{}),...Object.keys(tgt)])){
    const p=prev&&prev[id],t=tgt[id];
    if(t)out[id]=glideV(p||born(t),t,k);
    else{const g=glideV(p,gone(p),k);if(g.a>0.004)out[id]=g;}
  }
  return out;
}
function glideState(P,T,k){
  if(!P||T.net||P.net)return T;                   // the network keeps its own scripted camera
  return {...T,
    view:glideV(P.view,T.view||VIEW,k),
    panels:glideMap(P.panels,T.panels,k,p=>({...p,a:0,y:REST_Y}),t=>({...t,a:0,y:REST_Y})),
    cur:glideMap(P.cur,T.cur,k,c=>({...c,a:0}),c=>({...c,a:0})),
    poll:T.poll?glideV(P.poll||{...T.poll,open:0,inner:0},T.poll,k):(P.poll&&P.poll.open>0.004?glideV(P.poll,{...P.poll,open:0,inner:0},k):null)};
}
function stateSignature(M){if(M.net)return 'n'+M.net.T.toFixed(3);let s='';const v=M.view||VIEW;s+=v.cx.toFixed(2)+v.cy.toFixed(2)+v.k.toFixed(4);
  for(const id in M.panels)s+=id+M.panels[id].y.toFixed(2);return s;}


/* =========================================================================
   PLAYBACK — normal scrolling, no locking. The graphic is pinned; whichever
   copy block sits beside it is the current step. A step shows its first frame
   for DWELL seconds, then plays. The bar under its copy counts the current
   sub-step down (paused while the pointer is on the graphic); when it runs out
   the next sub-step plays. Moving to another step resets the one you left.
   ========================================================================= */
const DWELL=1.5;                                   // first frame, then it plays
const motionPref=matchMedia('(prefers-reduced-motion: reduce)');
let reduce=motionPref.matches;
const mobile=()=>matchMedia('(max-width:991px)').matches;
pane=HWROOT.querySelector('.hw-pane');cv=pane.querySelector('canvas');ctx=cv.getContext('2d');
const hiw=HWROOT.querySelector('.hw-hiw'),cap=pane.querySelector('.hw-cap'),capT=cap.querySelector('b'),capD=cap.querySelector('span');
const copies=[...HWROOT.querySelectorAll('.hw-copy')],crumbs=[...HWROOT.querySelectorAll('.hw-crumbs button')],crumbRow=HWROOT.querySelector('.hw-crumbs');
const SEC=copies.map((el,i)=>({i,el,def:SECTIONS[i],step:0,clock:0,cd:0,dwell:DWELL,hold:null,played:new Set(),
  bar:el.querySelector('.hw-bar i'),tabs:[...el.querySelectorAll('.hw-tabs button')]}));
const ovEl=document.createElement('div');ovEl.className='hw-ov';pane.appendChild(ovEl);
SEC.forEach(sec=>{const ctl=sec.el.querySelector('.hw-ctl');if(!ctl)return;
  const b=ctl.querySelector('.hw-bar'),tb=ctl.querySelector('.hw-tabs');
  if(tb){tb.dataset.sec=sec.i;ovEl.appendChild(tb);}if(b){b.dataset.sec=sec.i;ovEl.appendChild(b);}ctl.remove();});
function syncOv(){ovEl.querySelectorAll('[data-sec]').forEach(e=>e.classList.toggle('on',+e.dataset.sec===curSec));}
copies.forEach(el=>{const sl=document.createElement('div');sl.className='hw-slot';el.appendChild(sl);});
const paneHome={parent:pane.parentNode,next:pane.nextSibling};
function placePane(){
  if(mobile()){const slot=copies[curSec].querySelector('.hw-slot');if(pane.parentNode===slot)return false;
    const was=pane.parentNode;if(was&&was.classList&&was.classList.contains('hw-slot')&&W){try{was.style.backgroundImage='url('+cv.toDataURL('image/jpeg',0.82)+')';}catch(e){}}
    slot.appendChild(pane);slot.style.backgroundImage='';return true;}
  if(pane.parentNode!==paneHome.parent){paneHome.parent.insertBefore(pane,paneHome.next);return true;}
  return false;}
let posterT=0;function posterSoon(){clearTimeout(posterT);posterT=setTimeout(makePosters,260);}
function makePosters(){if(!mobile()||!W||!Hh)return;
  const keep={c:curSec,g1:glide1,g2:glide2,ls:lastState,m:morph,ca:carry,sh:shown};
  SEC.forEach((sec,i)=>{if(i===keep.c)return;const slot=copies[i].querySelector('.hw-slot');if(!slot||slot.style.backgroundImage)return;
    curSec=i;morph=null;glide1=glide2=lastState=null;carry=new Set();render(0);
    try{slot.style.backgroundImage='url('+cv.toDataURL('image/jpeg',0.82)+')';}catch(e){}});
  curSec=keep.c;glide1=keep.g1;glide2=keep.g2;lastState=keep.ls;morph=keep.m;carry=keep.ca;render(0);}
let LAY={tabsB:60,barT:800,gx:0,gw:0},OVR=[];
function ovRects(){const pr=pane.getBoundingClientRect();OVR=[];
  [...ovEl.children].filter(e=>parseFloat(getComputedStyle(e).opacity)>.02).forEach(e=>{const r=e.getBoundingClientRect();const p=18;
    OVR.push([r.left-pr.left-p,r.top-pr.top-p,r.right-pr.left+p,r.bottom-pr.top+p]);});}
const HEXW=[151.2,599.9],HEXB=784.2,HEX_TOPY=537.6,SPAN=784.2-385;
// the camera keeps the graphic halfway between the tabs and the bar: equal space above and below, whatever is stacked
function cyFor(top){return (top+HEXB)/2+(Hh/2-(LAY.tabsB+LAY.barT)/2)/sBase;}
function autoView(M){let top=HEX_TOPY;for(const id in M.panels){const p=M.panels[id];if(!p)continue;top=Math.min(top,lerp(HEX_TOPY,p.y-59.8,clamp(p.a)));}
  return {cx:(HEXW[0]+HEXW[1])/2,cy:cyFor(top),k:1};}
let curSec=0,frozen=false,inPane=false,ptr=null,zones=null,shown=0,netK=1,sBase=1,phase=0,scrollSm=0;
const hvT=[0,0,0,0];
let morph=null,lastState=null,glide1=null,glide2=null,lastSig='',barW=SECTIONS.map(()=>1);                     // every change glides from what's on screen into the new state
let carry=new Set();                              // cursors already on screen keep going into the next step instead of fading out and in
function startMorph(dur=1.22){if(reduce||!lastState)return;morph={from:lastState,s:0,dur:lastState.net?dur+0.8:dur};
  carry=new Set(Object.keys(lastState.cur||{}).filter(id=>lastState.cur[id].a>0.4));}
function setTabs(sec){sec.tabs.forEach((b,k)=>{b.setAttribute('aria-selected',k===sec.step?'true':'false');b.tabIndex=k===sec.step?0:-1;});}
// a step you have already seen comes back finished (no rewriting); one you haven't plays from the start
const HOLD=4.0;
function show(sec,k,dwell){sec.step=k;sec.cd=0;
  if(sec.def.key==='fly'){sec.dwell=Math.max(dwell,1.5);sec.clock=0;sec.hold=null;}
  else if(sec.played.has(k)){sec.dwell=0;sec.clock=sec.def.len[k];sec.hold=HOLD;}
  else{sec.dwell=dwell;sec.clock=0;sec.hold=null;}
  setTabs(sec);}
function reset(sec){if(!sec.played.has(sec.step))show(sec,sec.step,DWELL);}
function go(sec,k){show(sec,k,0);startMorph();wake();}
function setCurrent(i){
  if(i===curSec)return;
  reset(SEC[curSec]);curSec=i;show(SEC[i],SEC[i].step,DWELL);
  startMorph(SECTIONS[i].key==='fly'?1.2:.88);
  crumbs.forEach((b,k)=>{if(k===i)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');});syncOv();
  if(placePane()){resize();}
  if(mobile()){const b=crumbs[i];crumbRow.scrollTo({left:Math.max(0,b.offsetLeft-crumbRow.clientWidth/2+b.offsetWidth/2),behavior:reduce?'auto':'smooth'});}
}
syncOv();
SEC.forEach(sec=>{sec.tabs.forEach((b,k)=>b.addEventListener('click',()=>{if(sec.i!==curSec)scrollToCopy(sec.i);else go(sec,k);}));setTabs(sec);});
pane.addEventListener('pointerenter',()=>{inPane=true;});
pane.addEventListener('pointerleave',()=>{inPane=false;ptr=null;});
pane.addEventListener('pointermove',e=>{const r=cv.getBoundingClientRect();ptr=[(e.clientX-r.left-OX)/s,(e.clientY-r.top-OY)/s];});
// breadcrumbs: scroll so that step's copy sits beside the graphic
const headH=()=>parseFloat(getComputedStyle(hiw).getPropertyValue('--head'))||100;
function scrollToCopy(i){
  const el=copies[i],top=el.getBoundingClientRect().top+scrollY-(mobile()?headH()+pane.offsetHeight:headH());
  scrollTo({top:i===0?Math.min(top,hiw.getBoundingClientRect().top+scrollY):top,behavior:reduce?'auto':'smooth'});
}
crumbs.forEach((b,i)=>b.addEventListener('click',()=>scrollToCopy(i)));
HWROOT.querySelectorAll('.hw-tabs').forEach(tl=>tl.addEventListener('keydown',e=>{
  const bs=[...tl.querySelectorAll('button')],i=bs.indexOf(document.activeElement);if(i<0)return;
  const n=e.key==='ArrowRight'?(i+1)%bs.length:e.key==='ArrowLeft'?(i-1+bs.length)%bs.length:-1;
  if(n>=0){e.preventDefault();bs[n].focus();bs[n].click();}}));

// the current step = the copy block across the middle of the graphic
function currentFromScroll(){
  if(mobile()){let best=0,bd=1e9;copies.forEach((el,i)=>{const b=el.querySelector('.hw-slot').getBoundingClientRect();const d=Math.abs((b.top+b.bottom)/2-innerHeight*0.52);if(d<bd){bd=d;best=i;}});return best;}
  const r=pane.getBoundingClientRect(),mid=r.top+r.height/2;
  let best=0,bd=1e9;copies.forEach((el,i)=>{const b=el.getBoundingClientRect();const d=mid<b.top?b.top-mid:mid>b.bottom?mid-b.bottom:0;if(d<bd){bd=d;best=i;}});
  return best;
}
// steps only run while the graphic is (almost) all on screen
function paneOnScreen(){const r=pane.getBoundingClientRect();const vis=Math.min(r.bottom,innerHeight)-Math.max(r.top,0);return vis>0;}

function resize(){
  dpr=Math.min(devicePixelRatio||1,2);W=pane.clientWidth;Hh=pane.clientHeight;
  cv.width=Math.round(W*dpr);cv.height=Math.round(Hh*dpr);
  {const mob=mobile(),padX=mob?20:64,tY=mob?12:36,tH=26,bB=mob?18:56,gMin=mob?12:36,hw=HEXW[1]-HEXW[0];
   sBase=mob?Math.min(W/640,Hh/600):Math.min(W/820,Hh/600,1.3);        // the size every step had before (no zoom)
   const edge=mob?12:64,top=edge;                                             // two divider-heights in from the top and the bottom
   LAY={tabsB:top+tH,barT:Hh-edge,gx:W/2+(HEXW[0]-(HEXW[0]+HEXW[1])/2)*sBase,gw:hw*sBase};
   pane.style.setProperty('--gx',LAY.gx.toFixed(1)+'px');pane.style.setProperty('--gw',LAY.gw.toFixed(1)+'px');
   pane.style.setProperty('--ty',top+'px');pane.style.setProperty('--by',LAY.barT+'px');
   VIEW.cx=(HEXW[0]+HEXW[1])/2;VIEW.cy=cyFor(HEX_TOPY);}
  netK=(mobile()?Math.min(W/940,Hh/560):Math.min(W/880,Hh/570,1.25))/sBase;
}

/* =========================================================================
   RENDER
   ========================================================================= */
function stateNow(dt){
  const sec=SEC[curSec],t=sec.clock-sec.dwell;
  const target=sec.def.scene(sec.step,t,{netK});
  if(!target.net)target.view=autoView(target);
  for(const id of [...carry]){const c=target.cur&&target.cur[id];if(!c||c.a>=0.98){carry.delete(id);continue;}c.a=1;}
  if(!morph)return target;
  morph.s+=dt;const k=clamp(morph.s/morph.dur);let st;
  if(morph.from.net&&!target.net){                  // leaving the network: pull the camera back in first, then morph
    const k1=clamp(k*2),k2=clamp(k*2-1);
    if(k2<=0){const T=lerp(morph.from.net.T,18.8,sine(k1));st={panels:{},cur:{},view:flyView(T,netK),net:{T,pt:-1}};}
    else st=mixState(FLY_BASE(),target,k2);
  }else if(target.net&&!morph.from.net){            // arriving at an already-seen flywheel: gather, then pull the camera back
    const k1=clamp(k/0.5),k2=clamp((k-0.5)/0.5);
    if(k2<=0)st=mixState(morph.from,FLY_GATHER(),k1);
    else{const T=lerp(18.8,target.net.T,k2);/* the camera applies its own slow-fast-slow ease */st={...target,view:flyView(T,netK),net:{...target.net,T,cover:FLY_COVER(k2*2.2),lab:target.net.lab.map(v=>v*k2*k2)}};}
  }else if(target.net)st=target;
  else st=mixState(morph.from,target,k);
  if(k>=1)morph=null;
  return st;
}
function render(dt){
  const tgt=stateNow(dt);
  // two chained filters: positions, fades, line lengths, cursors and camera all glide
  const gk=reduce?1:1-Math.exp(-dt*GLIDE);
  glide1=glideState(glide1,tgt,gk);glide2=glideState(glide2,glide1,gk);
  const st=glide2;
  if(window.__probe&&lastState){let j=0;const P=lastState,Q=st;
    if(!!P.net!==!!Q.net)j=0;else if(Q.net)j=Math.abs(Q.net.T-P.net.T)*60;
    else{for(const id in Q.panels){const a=P.panels[id],b=Q.panels[id];if(a)j=Math.max(j,Math.abs(a.y-b.y),Math.abs(a.a-b.a)*40,Math.abs(a.f-b.f)*40);}
      for(const id in Q.cur){const a=P.cur[id],b=Q.cur[id];if(a)j=Math.max(j,Math.hypot(a.pos[0]-b.pos[0],a.pos[1]-b.pos[1]),Math.abs(a.a-b.a)*40);}
      const v1=P.view||VIEW,v2=Q.view||VIEW;j=Math.max(j,Math.abs(v1.cy-v2.cy),Math.abs(v1.k-v2.k)*200);}
    window.__probe.push([+(performance.now()/1000).toFixed(2),+(j*(1/60)/Math.max(dt,1/240)).toFixed(2),curSec,SEC[curSec].step]);}
  lastState=st;
  // 1px outlines snap to the pixel grid only when nothing is moving (snapping while moving makes edges step)
  const sig=stateSignature(st);SNAP=dpr<1.5&&sig===lastSig;lastSig=sig;
  const v=st.view||VIEW;
  s=sBase*v.k;OX=W/2-v.cx*s;OY=Hh/2-v.cy*s;
  ctx.setTransform(dpr,0,0,dpr,0,0);
  ctx.fillStyle='#090014';ctx.fillRect(0,0,W,Hh);
  const sheen=ctx.createLinearGradient(0,0,0,Hh);sheen.addColorStop(0,'rgba(187,142,250,0.04)');sheen.addColorStop(1,'rgba(187,142,250,0)');
  ctx.fillStyle=sheen;ctx.fillRect(0,0,W,Hh);
  ovRects();drawDither(scrollSm,phase);                     // the dots travel with the page as it scrolls
  SPS.length=0;SP={kx:s,ky:s,ex:OX,ey:OY};
  bb=[1e9,-1e9,1e9,-1e9];
  drawState(st,hvT);zones=morph?null:st.zones;
  const b=bb;bb=null;
  if(b[1]>b[0]){const pad=DOT.hole.pad,tx=(b[0]+b[1])/2,ty=(b[2]+b[3])/2,trx=(b[1]-b[0])/2+pad,try_=(b[3]-b[2])/2+pad;
    const k=hole.ready?1-Math.exp(-dt*3):1;
    hole.cx+=(tx-hole.cx)*k;hole.cy+=(ty-hole.cy)*k;hole.rx+=(trx-hole.rx)*k;hole.ry+=(try_-hole.ry)*k;hole.ready=true;}
  // hover: brief lines / documents, detail tiles
  const g=inPane&&!mobile()?pickZone(zones,ptr):0;
  cv.style.cursor=g?'pointer':'';
  const k=1-Math.exp(-dt*7);
  for(const q of [1,2,3])hv[q]+=((g===q?1:0)-hv[q])*k;
  for(let m=0;m<4;m++)hvT[m]+=((g===10+m?1:0)-hvT[m])*k;
  for(let i=0;i<hvN.length;i++){const tg=g===100+i?1:0;if(tg||hvN[i]>0.001)hvN[i]+=(tg-hvN[i])*k;}
  if(g!==shown){shown=g;if(g&&CAPS[g]){capT.textContent=CAPS[g][0];capD.textContent=CAPS[g][1];cap.classList.add('on');}else cap.classList.remove('on');}
}

/* =========================================================================
   LOOP
   ========================================================================= */
let last=performance.now(),visible=false,pending=0,dirty=true,onScreen=false,sc=0,hiddenAt=0;
function wake(){
  if(!pending&&(visible||frozen)&&!document.hidden)pending=requestAnimationFrame(frame);
}
function invalidate(){dirty=true;wake();}
new IntersectionObserver(es=>{
  visible=es[es.length-1].isIntersecting;
  if(!visible&&!frozen){const s=SEC[curSec];if(s.clock-s.dwell<=0)reset(s);hiddenAt=performance.now();morph=null;lastState=glide1=glide2=null;hole.ready=false;}
  if(visible){const s=SEC[curSec];
    if(hiddenAt&&s.clock-s.dwell>0){const el=(performance.now()-hiddenAt)/1000,D=s.hold??(s.dwell+s.def.len[s.step]);s.clock+=el;s.cd=Math.min(D,s.cd+el);}
    hiddenAt=0;last=performance.now();invalidate();}
}).observe(pane);
function frame(now){
  pending=0;
  if((!visible&&!frozen)||document.hidden)return;
  const dt=clamp((now-last)/1000,0,.05);last=now;
  if(dirty){
    dirty=false;
    const i=currentFromScroll();
    onScreen=paneOnScreen();sc=-hiw.getBoundingClientRect().top*DOT.scrollRate;
    if(!frozen)setCurrent(i);
  }
  const sec=SEC[curSec],len=sec.def.len[sec.step],D=sec.hold??(sec.dwell+len),lastStep=sec.def.len.length-1;
  if(sec.hold==null&&sec.clock-sec.dwell>0.5)sec.played.add(sec.step);
  if(!frozen&&reduce){
    sec.clock=sec.dwell+len-.01;
    glide1=glide2=morph=null;
  }else if(!frozen&&onScreen){
    sec.clock+=dt;sec.cd=Math.min(D,sec.cd+dt);
    if(sec.hold==null&&sec.cd>=D&&sec.step<lastStep&&!inPane)go(sec,sec.step+1);
  }
  if(!reduce){LIVE_T+=dt;phase+=dt*.06;}
  const live=sec.hold==null, show=live?sec.cd<D-.01||sec.step<lastStep:!sec.played.has(sec.step);
  sec.bar.style.transform='scaleX('+(live?1-clamp(sec.cd/D):1).toFixed(4)+')';
  sec.bar.parentNode.style.opacity=show?1:0;
  scrollSm=reduce?sc:scrollSm+(sc-scrollSm)*(1-Math.exp(-dt*12));
  render(dt);
  if(!reduce)wake();
}
function resized(){if(mobile()&&!frozen)curSec=Math.min(curSec,SEC.length-1);placePane();resize();invalidate();if(mobile())posterSoon();}
addEventListener('resize',resized);
addEventListener('scroll',()=>{if(mobile()&&!frozen){const i=currentFromScroll();if(i!==curSec)setCurrent(i);}invalidate();},{passive:true});
document.addEventListener('visibilitychange',invalidate);
motionPref.addEventListener('change',()=>{reduce=motionPref.matches;invalidate();});
document.fonts.ready.then(()=>{invalidate();if(mobile()){copies.forEach(el=>{const s=el.querySelector('.hw-slot');if(s&&s.firstChild!==pane)s.style.backgroundImage='';});posterSoon();}});
resized();
window.__set=(i,step,t,keepMorph)=>{frozen=true;wake();setCurrent(i);const sec=SEC[i];sec.step=step;sec.dwell=0;sec.clock=t;sec.hold=null;sec.cd=Math.min(t,sec.def.len[step]);setTabs(sec);hole.ready=false;if(!keepMorph){morph=null;glide1=glide2=null;}};
window.__morph=(i,step,t,from)=>{frozen=true;wake();const sec=SEC[i];curSec=i;sec.step=step;sec.dwell=0;sec.clock=t;morph={from,s:0,dur:1.7};};
window.__snap=()=>lastState;
window.__free=()=>{frozen=false;wake();};
window.__len=()=>SEC.map(s=>s.def.len.map(v=>+v.toFixed(2)));
window.__spec=()=>SPEC;window.__state=()=>({cur:curSec,step:SEC[curSec].step,t:+(SEC[curSec].clock-SEC[curSec].dwell).toFixed(2),cd:+SEC[curSec].cd.toFixed(2),morph:!!morph,y:Math.round(scrollY)});
window.__toScreen=(x,y)=>[OX+x*s,OY+y*s];
window.__ready=true;
}
})();

}catch(e){console.error("[dgx]",e);}
try{

/* ---- problem → dark hand-over: entrance, spawn, the cost staircase folding into the platform, colour flow (prototype script 5) ---- */
(() => {
'use strict';
const storyEl=document.querySelector('[data-dgx="story"]');
if(!storyEl||!document.querySelector('[data-dgx=problem]'))return;
if(location.hash!=='#static')storyEl.classList.add('dgx-flow');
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
const [c4,c5] = cards.slice(3);
const row = c5.parentElement, art = c5.querySelector('.pc-art');
const svg = art.querySelector('svg'), spot = c5.querySelector('.pc-spot');
const slot = query('[data-dgx=fin-slot]'), heading = query('[data-dgx=dark-title]');
const $stack = query('[data-dgx=problem]'), $dark = query('[data-dgx=dark]'), end = null;
const how = query('#hiwx'), crumbs = how.querySelector('.hw-crumbs');
const howTitle = query('.dgx-how-title');
const problemHover = window.__dgxProblemHover || new WeakMap();

const finCss=document.createElement('style');finCss.id='dgx-flow-css';finCss.textContent=`
.fin-track{display:none}
@media (min-height:520px) and (prefers-reduced-motion:no-preference){
.dgx-flow [data-dgx="dark-top"] .dgx-dark-head{padding-top:30px}
.dgx-flow [data-dgx="fin-run"]{display:block;height:clamp(104px,21vh,228px)}
.dgx-flow [data-dgx="fin-slot"]{display:block;height:270px}
.fin-track{display:block;position:absolute;left:0;right:0;pointer-events:none;z-index:3;visibility:hidden}
.fin-stage{position:sticky;pointer-events:none}
.fin-cv{position:absolute;left:50%;top:0;display:block;pointer-events:none}
.dgx-story .r2.fin-x,.dgx-story .r2.fin-x .pcard{border-color:transparent!important}
.dgx-story .r2.fin-x .pcard::before{opacity:var(--card-wash,1)}
.dgx-story .r2.fin-x .pc-copy>*,.dgx-story .r2.fin-x .pc-art>svg .el{transition:none}
.dgx-story .r2.fin-x .pcard{pointer-events:none}
.dgx-story .r2.fin-x .pcard .pc-spot{transition:none}
.dgx-story .r2.fin-gone .pcard{opacity:0}
}
.fin-trims{position:absolute;inset:0;pointer-events:none;visibility:hidden}
.fin-x .fin-trims{visibility:visible}
.fin-trims i{position:absolute;display:block;background:#e6e2dd}
.fin-trims .h{height:1px;left:0;right:0}
.fin-trims .v{width:1px;top:0;bottom:0}
@media (max-width:991px){.fin-trims{display:none}}
@media (max-width:991px) and (min-height:520px) and (prefers-reduced-motion:no-preference){.dgx-flow [data-dgx="fin-run"]{height:clamp(60px,12vh,140px)}.dgx-flow [data-dgx="fin-slot"]{height:220px}}
`;document.head.appendChild(finCss);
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

/* The cost drawing is a five-step staircase. Each tile has a side, a top
   and one vertical edge. Keep its actual SVG coordinates until it folds. */
const C30=Math.sqrt(3)/2, IS=.4635;
const OUT={tile:44.8,S:134.4,th:6.85,rHex:.571,rTop:.415,hTop:33.4,fig:1.627/(134.4/128.6)};
const track=document.createElement('div'), stage=document.createElement('div');
const cv=document.createElement('canvas'), ctx=cv.getContext('2d');
track.setAttribute('aria-hidden','true');
track.className='fin-track';stage.className='fin-stage';cv.className='fin-cv';
stage.append(cv);track.append(stage);document.body.append(track);
let K=1, OX=0, OY=0;
const toS=([x,y,z])=>[OX+C30*(x-z)*K, OY+(IS*(x+z)-y)*K];
const hex = h => [1,3,5].map(i=>parseInt(h.slice(i,i+2),16));
function color(a,b,q) {
  return `rgb(${Math.round(lerp(a[0],b[0],q))},${Math.round(lerp(a[1],b[1],q))},${Math.round(lerp(a[2],b[2],q))})`;
}
const vb=svg.viewBox.baseVal;
const tiles=ordering.get(c5).sets[0].map((el,i)=>{
  const paths=[...el.querySelectorAll('path')], top=paths[1].getBBox();
  const points=paths.map(el=>el.getAttribute('d').match(/-?[\d.]+/g).map(Number));
  return {i,u:top.x+top.width/2,v:top.y+top.height/2,w:top.width,points,
          fills:paths.slice(0,2).map(p=>hex(p.getAttribute('fill'))),stroke:hex(paths[1].getAttribute('stroke'))};
});
const scaleSVG=tiles[0].w/(2*C30*OUT.tile);
const halfW=C30*OUT.tile, halfH=IS*OUT.tile;
const sideH=OUT.th;
// The two back wings retract along opposite isometric axes. No nearest-cell
// search, no depth-sort changes midway through a move.
function prepareTiles(){
  const columns = new Map(), bases=[];
  for(const t of tiles){
    t.col=Math.round((t.u-vb.x-vb.width/2)/(t.w/2));
    if(!columns.has(t.col))columns.set(t.col,[]);
    columns.get(t.col).push(t);
    for(const points of t.points)for(let i=0;i<points.length;i+=2){
      points[i]=(points[i]-vb.x-vb.width/2)/scaleSVG;
      points[i+1]=(points[i+1]-vb.y-vb.height/2)/scaleSVG;
    }
  }
  for(const list of columns.values()){
    let prev=null,base;
    for(const tile of list.sort((a,b)=>b.v-a.v)){
      if(!prev||prev.v-tile.v>13){base=tile;bases.push(base);tile.layer=0;}
      else tile.layer=prev.layer+1;
      tile.base=base;base.high=tile.layer;prev=tile;
    }
  }
  const rear=Math.min(...bases.map(b=>b.v));
  for(const t of tiles){
    const rowIndex=Math.round((t.base.v-rear)/(halfH*scaleSVG));
    const a=(rowIndex+t.col)/2,b=(rowIndex-t.col)/2;
    t.row=rowIndex;
    t.x=halfW*t.col;t.y=halfH*(rowIndex-2)-sideH/2;
    t.dx=(Math.max(-a,0)-Math.max(-b,0))*halfW;
    t.dy=(Math.max(-a,0)+Math.max(-b,0))*halfH;
    t.extra=!!t.dy||t.layer<t.base.high;
    t.delay=(t.col+4)*.009;
  }
  tiles.sort((a,b)=>a.row-b.row||a.layer-b.layer||a.i-b.i);
}
prepareTiles();
const targetShapes=[
  [-halfW,sideH,-halfW,0,0,-halfH,halfW,0,halfW,sideH,0,halfH+sideH],
  [-halfW,0,0,-halfH,halfW,0,0,halfH],
  [0,halfH,0,halfH+sideH]
];
const gridColors=[hex('#EEE8FF'),hex('#E8DFFF')], gridEdge=hex('#8B5CF6');
function drawFold(q){
  const align=ease(0,.46,q), tint=ease(.03,.91,q);
  const retract=ease(.13,.96,q), cover=1-ease(.78,.97,q);
  const stroke=1; // the drawing keeps 1px strokes (non-scaling) on the page
  ctx.lineWidth=stroke;ctx.lineJoin='round';
  for(const tile of tiles){
    if(tile.extra&&!cover)continue;
    const settle=ease(tile.delay,.57+tile.delay,q);
    const x=tile.x+tile.dx*retract;
    const y=tile.y+tile.dy*retract-tile.layer*sideH*(1-settle);
    ctx.globalAlpha=tile.extra?cover:1;
    ctx.strokeStyle=color(tile.stroke,gridEdge,tint);
    for(let j=0;j<3;j++){
      const src=tile.points[j], dst=targetShapes[j];
      ctx.beginPath();
      for(let k=0;k<dst.length;k+=2){
        const px=OX+K*lerp(src[k],x+dst[k],align);
        const py=OY+K*lerp(src[k+1],y+dst[k+1],align);
        if(k===0)ctx.moveTo(px,py);else ctx.lineTo(px,py);
      }
      if(j<2){
        ctx.closePath();ctx.fillStyle=color(tile.fills[j],gridColors[j],tint);ctx.fill();
      }
      ctx.stroke();
    }
  }
  ctx.globalAlpha=1;
}
const PAL = { beige: { sq: { top: '#E8DFFF', side: '#EEE8FF', stroke: '#8B5CF6' }, hex: { top: '#EDE2FF', side: '#E2D0FF', stroke: '#863CEF' },
    top: { top: '#E2D0FF', side: '#D8C1FE', side2: '#CFB3FD', stroke: '#863CEF' }, mark: '#863CEF' },
  dark: { sq: { top: '#3F1B71', side: '#2B0E54', stroke: '#6A3EB0' }, hex: { top: '#45207C', side: '#2B0E54', stroke: '#683EAA' },
    top: { top: ['#804DC7', '#5520A0'], side: '#481C88', side2: '#3D1478', stroke: '#8945E9' }, mark: '#D5B8FF' } };
const hx = hex;
const mixHex = (a, b, t) => { const A = hx(a), B = hx(b); return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join(''); };
const mixAny = (a, b, t) => Array.isArray(a) || Array.isArray(b) ? [0, 1].map(i => mixHex(Array.isArray(a) ? a[i] : a, Array.isArray(b) ? b[i] : b, t)) : mixHex(a, b, t);
const mixCol = (a, b, t) => { const o = {}; for (const k in a) o[k] = mixAny(a[k], b[k] || b.side, t); return o; };
const palAt = d => ({ sq: mixCol(PAL.beige.sq, PAL.dark.sq, d), hex: mixCol(PAL.beige.hex, PAL.dark.hex, d), top: mixCol(PAL.beige.top, PAL.dark.top, d), mark: mixHex(PAL.beige.mark, PAL.dark.mark, d) });
function drawPrism(poly, yTop, h, col, alpha = 1, grid = 0) {
  const top = poly.map(([x, z]) => toS([x, yTop, z])), bot = poly.map(([x, z]) => toS([x, yTop - h, z])); let area = 0;
  for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; area += a[0] * b[1] - b[0] * a[1]; }
  ctx.save(); ctx.globalAlpha *= alpha; ctx.lineWidth = 1; ctx.lineJoin = 'round'; ctx.strokeStyle = col.stroke;
  if (h > .05) for (let i = 0; i < poly.length; i++) { const j = (i + 1) % poly.length, ex = poly[j][0] - poly[i][0], ez = poly[j][1] - poly[i][1];
    if (Math.hypot(ex, ez) < .01) continue;
    const nx = area > 0 ? ez : -ez, nz = area > 0 ? -ex : ex; if (nx + nz <= 1e-6) continue;
    ctx.beginPath(); ctx.moveTo(...top[i]); ctx.lineTo(...top[j]); ctx.lineTo(...bot[j]); ctx.lineTo(...bot[i]); ctx.closePath();
    ctx.fillStyle = (col.side2 && nx - nz > 0) ? col.side2 : col.side; ctx.fill(); ctx.stroke(); }
  ctx.beginPath(); top.forEach((p, i) => i ? ctx.lineTo(...p) : ctx.moveTo(...p)); ctx.closePath();
  if (Array.isArray(col.top)) { let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; top.forEach(p => { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
    const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, col.top[0]); g.addColorStop(1, col.top[1]); ctx.fillStyle = g; }
  else ctx.fillStyle = col.top;
  ctx.fill(); ctx.stroke();
  if (grid > .001) { const hs = OUT.S / 2, L = (a, b) => { const A = toS(a), B = toS(b); ctx.moveTo(...A); ctx.lineTo(...B); };
    ctx.globalAlpha = alpha * grid; ctx.beginPath();
    for (const k of [-1, 1]) { const o = k * OUT.S / 6; L([-hs, yTop, o], [hs, yTop, o]); L([o, yTop, hs], [o, yTop, -hs]); }
    ctx.stroke(); }
  ctx.restore();
}
const sqPoly = (c, hs) => [[c[0] - hs, c[1] - hs], [c[0] + hs, c[1] - hs], [c[0] + hs, c[1] + hs], [c[0] - hs, c[1] + hs]];
const hexPoly = r => [30, 90, 150, 210, 270, 330].map(a => [r * Math.cos(a * Math.PI / 180), r * Math.sin(a * Math.PI / 180)]);
const MARK = ['M15.5 21.7L41.1 26.4L34.5 10.4L15.5 21.7Z', 'M38.6 32.1L12.9 27.4L19.6 43.5L38.6 32.1Z', 'M75.1 14.7L43.8 9.0L53.2 31.8L26.3 47.9L57.5 53.6L84.6 37.6L75.1 14.7Z'].map(d => new Path2D(d));
function drawMark(p, k, col, alpha) { ctx.save(); ctx.globalAlpha *= alpha; ctx.translate(p[0], p[1]); ctx.scale(k, k); ctx.translate(-48.75, -31.3); ctx.fillStyle = col; MARK.forEach(m => ctx.fill(m)); ctx.restore(); }

/* These are fractions of the scroll distance between the card and the slot.
   Overlap the last part of each gesture with the beginning of the next. */
const T={
  shift:[.012,.362], clear:[0,.174], borders:[.022,.216], fold:[.157,.517],
  zoom:[.17,.738], join:[.511,.599], hex:[.552,.724], rise:[.670,.824],
  mark:[.745,.855], night:[.445,.808], heading:[.726,.934]
};
const phase=(range,p)=>ease(range[0],range[1],p);
const hs=OUT.S/2;
const square=[[hs,hs],[0,hs],[-hs,hs],[-hs,-hs],[0,-hs],[hs,-hs]];
const base=hexPoly(OUT.rHex*OUT.S);
function drawPlatform(p,night){
  const seams=1-phase(T.join,p), morph=phase(T.hex,p);
  const rise=phase(T.rise,p), logo=phase(T.mark,p);
  // Let the background darken slightly ahead of the top face, so the
  // silhouette stays legible at the midpoint of the colour change.
  const pal=palAt(ease(.485,1,night));
  const top=sideH/2+Math.sin(morph*Math.PI)*3.2;
  OY+=14*K*rise;
  if(!morph){
    drawPrism(sqPoly([0,0],hs),top,sideH,pal.sq,1,seams);
    if(seams>0){
      ctx.save();ctx.globalAlpha=seams;ctx.strokeStyle=pal.sq.stroke;ctx.lineWidth=1;
      ctx.beginPath();
      for(const d of [-OUT.S/6,OUT.S/6])for(const [x,z] of [[hs,d],[d,hs]]){
        ctx.moveTo(...toS([x,top,z]));ctx.lineTo(...toS([x,top-sideH,z]));
      }
      ctx.stroke();ctx.restore();
    }
    return;
  }
  const plate=square.map(([x,z],i)=>[lerp(x,base[i][0],morph),lerp(z,base[i][1],morph)]);
  drawPrism(plate,top,sideH,mixCol(pal.sq,pal.hex,morph));
  if(!rise)return;
  const h=OUT.hTop*rise;
  const cap=hexPoly(OUT.rTop*OUT.S*lerp(.77,1,1-(1-rise)**2));
  drawPrism(cap,top+h,h,pal.top,ease(0,.29,rise));
  if(!logo)return;
  const [x,y]=toS([0,top+h,0]);
  drawMark([x,y-5*K*(1-logo)],K/OUT.fig*(.93+.07*logo),pal.mark,logo);
}

const trims=document.createElement('div');
trims.className='fin-trims';trims.setAttribute('aria-hidden','true');
row.appendChild(trims);
const rules=Array.from({length:6},(_,i)=>{
  const el=document.createElement('i');el.className=i<2?'h':'v';trims.appendChild(el);
  el.style.transformOrigin=i<2?(i?'right':'left'):(i%2?'top':'bottom');
  return el;
});
rules[0].style.top=rules[1].style.bottom='-1px';
const copy=[c4,c5].flatMap(c=>[...c.querySelectorAll('.pc-copy > *')]);
const fourth=ordering.get(c4);
const topSurface=query('[data-dgx=problem]>.dgx-container'), bottomSurface=null;
const gutters=[...document.querySelectorAll('[data-dgx=problem]>.dgx-gutter,[data-dgx=dark-top]>.dgx-gutter')];
const lastGutters=[...document.querySelectorAll('#hiwx>.dgx-gutter')];
const howFill=[...how.querySelectorAll('.hw-top,.hw-pane,.hw-checker-b')];
const howInk=[...how.querySelectorAll('.hw-copy h2,.hw-copy p')];
const howArt=[...how.querySelectorAll('.hw-pane canvas,.hw-grain')];
const adv=null;
const gap=null;
const paper=hex('#F9F6F0'),violet=hex('#6A548E'),nightBlue=hex('#090014');
const ruleLight=hex('#E6E2DD'),ruleDark=hex('#1C1230');
const surface=k=>k<.5?color(paper,violet,k*2):color(violet,nightBlue,k*2-1);

let painted=-1,exiting=-1;
/* Change the background and border of the adjacent surfaces directly. Other
   sections retain their own palette, including their independent transitions. */
function shade(k,leave){
  if(k===painted&&leave===exiting)return;
  const d=k*(1-leave), bg=surface(d);
  document.body.style.backgroundColor=$dark.style.backgroundColor=storyEl.style.backgroundColor=bg;
  if(k!==painted){
    const fill=surface(k),line=color(ruleLight,ruleDark,k);
    topSurface.style.backgroundColor=fill;
    for(const g of gutters){g.style.backgroundColor=fill;g.style.borderColor=line;g.style.setProperty('--line',line);}
    painted=k;
  }
  if(leave!==exiting){
    const dark=1-leave,fill=surface(dark),line=color(ruleLight,ruleDark,dark);
    for(const g of lastGutters){g.style.backgroundColor=fill;g.style.borderColor=line;g.style.setProperty('--line',line);}
    for(const el of howFill)el.style.backgroundColor=fill;
    how.style.setProperty('--line',line);
    how.style.setProperty('--checker',color(hex('#EFEAE2'),hex('#0F091B'),dark));
    const inkK=ease(.22,.78,dark);   // type glides from light-on-dark to dark-on-light with the background, never flips
    how.style.setProperty('--lilac',color(hex('#20192B'),hex('#D9BEFF'),inkK));
    how.style.setProperty('--crumb',color(hex('#392355'),hex('#735997'),inkK));
    for(const el of howInk)el.style.color=el.tagName==='H2'?(inkK>.999?'':color(hex('#20192B'),hex('#FFFFFF'),inkK)):'';
    const fade=ease(.14,1,dark);
    for(const el of howArt)el.style.opacity=(fade*(el.tagName==='CANVAS'?1:.05)).toFixed(3);
    exiting=leave;
  }
}
function clearShade(){
  for(const el of [document.body,$dark,storyEl,topSurface,...gutters,...lastGutters,...howFill])el.style.backgroundColor='';
  for(const el of [...gutters,...lastGutters])el.style.borderColor='';
  for(const el of [...gutters,...lastGutters,how])el.style.removeProperty('--line');
  for(const key of ['--checker','--lilac','--crumb'])how.style.removeProperty(key);
  for(const el of howInk)el.style.color='';
  for(const el of howArt)el.style.opacity='';
  painted=exiting=-1;
}

/* Geometry is read after a real size/font change, never sampled from the
   moving SVG. The unmoving card and its aspect ratio define the source. */
let L=null,scheduled=0,dirty=true,lastTime=0,p=0,mid=0,previous=-1,lastY=scrollY,lv=0,lvInit=false;
let crumbAt=0,crumbPad=40,passed=null,exitAt=0,exitSpan=1;
const flow=location.hash!=='#static';
function measure(){
  dirty=false;
  const y=scrollY, vh=innerHeight, vw=root.clientWidth;
  const title=howTitle.getBoundingClientRect();
  const first=crumbs.firstElementChild, last=crumbs.lastElementChild;
  const textWidth=last.offsetLeft+last.offsetWidth-first.offsetLeft;
  crumbAt=title.bottom+y;
  crumbPad=Math.max(40,(crumbs.clientWidth-textWidth)/2);
  exitAt=how.querySelector('.hw-hiw').getBoundingClientRect().bottom+y-.02*vh;   // once How it works has left the screen
  exitSpan=Math.min(620,vh*.62);
  passed=null;
  if(!flow||still.matches||!ctx||vh<520){
    if(L){restore();clearShade();L=null;}
    return;
  }
  const rect=c5.getBoundingClientRect(), left=c4.getBoundingClientRect();
  const box=row.getBoundingClientRect(), target=slot.getBoundingClientRect();
  const {width,height}=art.getBoundingClientRect();
  const svgScale=Math.min(width/vb.width,height/vb.height);
  if(!svgScale||!target.height)return;
  const fromX=rect.left+rect.width/2;
  const fromY=rect.top+y+art.offsetTop+vb.height*svgScale/2;
  const fit=vh-(box.bottom+y-fromY)-24;
  const pin=narrow.matches?Math.round(vh*.4):Math.round(clamp(fit,Math.max(52,vb.height*svgScale/2+8),vh*.27));
  const land=pin;
  const k0=svgScale*scaleSVG,k1=clamp(1.5*k0,.97,1.34);
  const below=(OUT.rHex*OUT.S*(.5+C30)*IS+sideH/2+14)*k1+44;
  // catch: the page's motion eases to a stop over easeIn px, travelling ease/2 more; release: from rest back to
  // the page's speed over ramp px, travelling ramp/3 — so the stage sticks ease/2 lower, and lets go ramp/3 sooner
  let span=1200,easeIn=108,ramp=.215*vh,start=0,finish=0;
  for(let it=0;it<3;it++){
    easeIn=Math.min(108,.15*span);ramp=Math.min(.235*span,.215*vh);
    start=fromY-(pin+easeIn/2);finish=target.bottom+y-below-(land-ramp/3);
    span=Math.max(1,finish-start);
  }
  const cw=Math.ceil(Math.max(350,width*1.22)/2)*2, ch=248;
  const dpr=Math.min(devicePixelRatio||1,2);
  L={start,span,fromX,pin,land,vw,vh,cw,ch,k0,k1,easeIn,ramp};
  // This layer follows native scrolling before and after the pinned segment.
  track.style.top=(fromY-ch/2)+'px';track.style.height=(span+ch)+'px';
  stage.style.top=(pin+easeIn/2-ch/2)+'px';stage.style.height=ch+'px';
  cv.style.width=cw+'px';cv.style.height=ch+'px';cv.style.marginLeft=(-cw/2)+'px';
  if(cv.width!==Math.round(cw*dpr))cv.width=Math.round(cw*dpr);
  if(cv.height!==Math.round(ch*dpr))cv.height=Math.round(ch*dpr);
  [left.left,left.right-1,rect.left,rect.right-1].forEach((x,i)=>rules[i+2].style.left=(x-box.left)+'px');
  previous=-1;
}
function restore(){
  row.classList.remove('fin-x','fin-gone');
  for(const card of [c4,c5]){
    problemHover.get(card)?.fade(1);
    card.style.removeProperty('--card-wash');
  }
  for(const line of copy){line.style.opacity='';line.style.transform='';}
  for(const set of fourth.sets)for(const e of set){e.style.opacity='';e.style.translate='';}
  heading.style.opacity=heading.style.translate='';
  art.style.translate=spot.style.translate='';
  art.style.visibility=spot.style.visibility='';
  track.style.visibility='hidden';
  previous=-1;
}
function releaseCards(q){
  if(q===0){
    if(row.classList.contains('fin-x'))restore();
    return;
  }
  const gain=1-ease(0,.091,q);
  for(const card of [c4,c5])problemHover.get(card)?.fade(gain);
  if(!row.classList.contains('fin-x')){
    for(const card of [c4,c5]){entrance.unobserve(card);settleSpawn(card);card.classList.add('in','arrived');}
    row.classList.add('fin-x');
  }
  if(q>=T.borders[1]&&previous>=T.borders[1])return;
  row.classList.toggle('fin-gone',q>=T.borders[1]);
  // Clear the words promptly on a fast flick so they never pass through the chart.
  const textProgress=Math.max(q,(scrollY-L.start)/L.span-.025);
  const clear=phase(T.clear,q);
  copy.forEach((el,i)=>{
    const delay=[.026,.018,.009,.021,.012,.002][i];
    const a=ease(delay,delay+.108,textProgress);
    el.style.opacity=(1-a).toFixed(3);el.style.transform=`translateY(${(-7*a).toFixed(2)}px)`;
  });
  for(const card of [c4,c5])card.style.setProperty('--card-wash',(1-clear).toFixed(3));
  for(const set of fourth.sets)set.forEach((e,i)=>{
    const a=ease(0,.62,fraction(...T.clear,q)-(1-fourth.rank[i])*.38);
    e.style.opacity=(1-a).toFixed(3);e.style.translate=`0 ${(-10*a).toFixed(2)}px`;
  });
  const border=phase(T.borders,q);
  rules.forEach((el,i)=>el.style.transform=i<2?`scaleX(${1-border})`:`scaleY(${1-border})`);
}
function draw(q,y,night){
  if(q===previous&&!(q>0&&q<.105))return;
  if(previous<0||previous<T.borders[1]||q<T.borders[1])releaseCards(q);
  const reveal=phase(T.heading,q);
  if(previous<0||reveal!==phase(T.heading,previous)){
    heading.style.opacity=reveal.toFixed(3);
    heading.style.translate='0 '+((1-reveal)*16).toFixed(2)+'px';
  }
  previous=q;
  if(q<=0)return;
  const {pin,land,fromX,start,span,vw,cw,ch,k0,k1}=L;
  const x=lerp(fromX,vw/2,phase(T.shift,q));
  // Match the velocity of the page at both ends of the sticky interval.
  // Match the velocity of the page at both ends of the sticky interval, and never move against it.
  const {easeIn,ramp}=L;
  const catchUp=d=>d<easeIn?d-d*d/(2*easeIn):easeIn/2;
  const qy=clamp((y-start)/span);   // the sticky stage moves with the real scroll, so its offset must too
  const leaving=clamp(1-(1-qy)*span/ramp);
  const dy=-catchUp(qy*span)-ramp*leaving**3/3;
  // Move the real SVG through the first part of the arc so a live spotlight
  // settles on the original drawing before the identical canvas paths take over.
  if(q<.105){
    track.style.visibility='hidden';art.style.visibility=spot.style.visibility='';
    art.style.translate=spot.style.translate=`${x-fromX}px ${Math.max(0,y-start)+dy}px`;
    return;
  }
  art.style.visibility=spot.style.visibility='hidden';
  track.style.visibility='visible';
  cv.style.transform=`translate3d(${x-vw/2}px,${dy}px,0)`;
  K=lerp(k0,k1,phase(T.zoom,q));
  OX=cw/2;OY=ch/2;
  ctx.setTransform(cv.width/cw,0,0,cv.height/ch,0,0);ctx.clearRect(0,0,cw,ch);
  if(q<T.fold[1])drawFold(fraction(...T.fold,q));
  else drawPlatform(q,night);
}
function frame(now){
  scheduled=0;
  const refresh=dirty;
  if(refresh)measure();
  const y=scrollY;
  if((y>crumbAt)!==passed){
    passed=y>crumbAt;
    crumbs.classList.toggle('past',passed);
    crumbs.style.paddingLeft=narrow.matches?'':(passed?40:crumbPad)+'px';
  }
  if(!L)return;
  const goal=clamp((y-L.start)/L.span);
  // A short, time-based response smooths individual wheel ticks. A jump to
  // another section or a restored position resolves immediately.
  const dt=lastTime?clamp(now-lastTime,0,50):16.67;
  const jump=refresh||Math.abs(y-lastY)>innerHeight*1.5;
  lastY=y;
  if(jump){p=mid=goal;}
  else{
    // Bound the distance as well as the time lag on touchpads and Page Down.
    const cap=.23;
    mid=clamp(mid,goal-cap,goal+cap);p=clamp(p,goal-cap,goal+cap);
    const a=1-Math.exp(-dt/31);
    mid=lerp(mid,goal,a);p=lerp(p,mid,a);
    if(Math.abs(goal-p)<.0006&&Math.abs(goal-mid)<.0006)p=mid=goal;
  }
  // not tied to the scroll: once How it works has left the screen the change plays by itself (~1.3 s), and back
  const lvGoal=y>=exitAt?1:0;if(!lvInit||jump){lv=lvGoal;lvInit=true;}lv=lvGoal>lv?Math.min(lvGoal,lv+dt/1300):Math.max(lvGoal,lv-dt/1300);
  const night=phase(T.night,p),leave=lv*lv*(3-2*lv);
  draw(p,y,night);shade(night,leave);
  if(p!==goal||mid!==goal||lv!==lvGoal){lastTime=now;kick();}else lastTime=0;
}
function kick(){if(!scheduled)scheduled=requestAnimationFrame(frame);}
function invalidate(){dirty=true;kick();}
addEventListener('scroll',kick,{passive:true});
addEventListener('resize',invalidate);
addEventListener('pageshow',invalidate);
narrow.addEventListener('change',()=>{delays();invalidate();});
still.addEventListener('change',()=>{
  if(still.matches)for(const el of [head,...cards])el.classList.add('in');
  invalidate();
});
const observer=new ResizeObserver(invalidate);
for(const el of [$stack,row,slot,$dark,document.body])observer.observe(el);
document.fonts.ready.then(invalidate);
frame(performance.now());
})();
}catch(e){console.error("[dgx]",e);}
