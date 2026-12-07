'use strict';

const product = Object.freeze({maxQuantity:10});
const storageKey = 'santacheeks-bag-v2';
const pullsKey = 'santacheeks-pulls-v1';

document.documentElement.classList.add('js');

const $ = selector => document.querySelector(selector);
const $$ = selector => [...document.querySelectorAll(selector)];
const clamp = (value, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const mod = (value, n) => ((value % n) + n) % n;
const conceptLabel = 'Concept';
const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
const wideScreen = window.matchMedia('(min-width: 900px)');
const SPRING = 'cubic-bezier(.34,1.56,.64,1)';
const EASE_OUT = 'cubic-bezier(.16,1,.3,1)';
function readNumber(key){ try { return Number(localStorage.getItem(key)); } catch { return 0; } }
function writeNumber(key, value){ try { localStorage.setItem(key, String(value)); } catch { /* storage unavailable */ } }

/* ---------- Bag state ---------- */
function boundQuantity(value, allowZero = false){
  const n = Math.trunc(Number(value));
  const min = allowZero ? 0 : 1;
  if (!Number.isFinite(n)) return min;
  return Math.min(product.maxQuantity, Math.max(min, n));
}
let bagQuantity = boundQuantity(readNumber(storageKey), true);
function announce(message){ $('#live-status').textContent = message; }

function renderBag(){
  const subtotal = conceptLabel;
  $('#bag-count').textContent = String(bagQuantity);
  $('#open-bag').setAttribute('aria-label', `Open bag, ${bagQuantity} ${bagQuantity === 1 ? 'item' : 'items'}`);
  $('#bag-empty').hidden = bagQuantity > 0;
  $('#bag-filled').hidden = bagQuantity === 0;
  $('#bag-qty').textContent = String(bagQuantity);
  $('#bag-line').textContent = subtotal;
  $('#bag-subtotal').textContent = subtotal;
  $('#bag-minus').disabled = bagQuantity <= 1;
  $('#bag-plus').disabled = bagQuantity >= product.maxQuantity;
  writeNumber(storageKey, bagQuantity);
}

function openDialog(id){
  $$('dialog[open]').forEach(dialog => dialog.close());
  const dialog = document.getElementById(id);
  if (!dialog.open) dialog.showModal();
}

function addToBag(quantity){
  const before = bagQuantity;
  bagQuantity = boundQuantity(bagQuantity + quantity, true);
  renderBag();
  const bagButton = $('#open-bag');
  bagButton.classList.remove('is-bumped');
  void bagButton.offsetWidth;
  bagButton.classList.add('is-bumped');
  announce(bagQuantity === before
    ? `Your bag already holds the maximum of ${product.maxQuantity}.`
    : `Added. ${bagQuantity} ${bagQuantity === 1 ? 'Santa' : 'Santas'} in your bag.`);
  openDialog('bag-dialog');
}

$$('[data-add]').forEach(button => button.addEventListener('click', () => addToBag(1)));
$('#open-bag').addEventListener('click', () => openDialog('bag-dialog'));
$('#bag-minus').addEventListener('click', () => { bagQuantity = boundQuantity(bagQuantity - 1); renderBag(); });
$('#bag-plus').addEventListener('click', () => { bagQuantity = boundQuantity(bagQuantity + 1); renderBag(); });
$('#bag-remove').addEventListener('click', () => { bagQuantity = 0; renderBag(); announce('Santa has left your bag.'); });
$('#checkout').addEventListener('click', () => {
  if (bagQuantity === 0) return;
  const note = $('#checkout-note');
  note.textContent = 'This is a design demo. No orders or payments are accepted.';
  note.animate([{transform:'translateX(-6px)'}, {transform:'translateX(6px)'}, {transform:'none'}], {duration:300, easing:'ease-out'});
  announce(note.textContent);
});

/* ---------- Dialogs, menu, policies ---------- */
$$('[data-close]').forEach(button => button.addEventListener('click', () => button.closest('dialog').close()));
$$('dialog').forEach(dialog => dialog.addEventListener('click', event => {
  if (event.target !== dialog) return;
  const r = dialog.getBoundingClientRect();
  if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
}));
const mobileNav = $('#mobile-nav');
if (mobileNav && typeof mobileNav.hidePopover === 'function') {
  $$('#mobile-nav a').forEach(link => link.addEventListener('click', () => mobileNav.hidePopover()));
}

const policies = {
  shipping:{title:'Delivery & returns', paragraphs:[
    'This is a portfolio design concept. No products are sold or delivered.'
  ]},
  privacy:{title:'Privacy', paragraphs:[
    'This demo does not use analytics or advertising trackers. Your bag and tissue count are stored in your browser.'
  ]},
  contact:{title:'Contact', paragraphs:[
    'SantaCheeks is a fictional storefront created as a design example.'
  ]}
};
$$('[data-policy]').forEach(button => button.addEventListener('click', () => {
  const policy = policies[button.dataset.policy];
  $('#policy-title').textContent = policy.title;
  $('#policy-content').replaceChildren(...policy.paragraphs.map(text => { const p = document.createElement('p'); p.textContent = text; return p; }));
  openDialog('policy-dialog');
}));

/* ---------- Hero: themes, slips, counter ---------- */
const hero = $('[data-hero]');
const stage = $('.hero__stage');
const hang = $('[data-hang]');
const hangBody = $('.hang__body');
const hangImg = $('.hang__img');
const handle = $('#pull-handle');
const canvas = $('#cloth');
const wipe = $('.hero__wipe');
const themeMeta = $('meta[name="theme-color"]');

const THEMES = ['spruce', 'cranberry', 'candy', 'midnight', 'mint', 'gold'];
const FIELDS = {spruce:'#0f4d3a', cranberry:'#be1230', candy:'#ff9dba', midnight:'#1a2156', mint:'#b4ead3', gold:'#f6c445'};
const LINES = [
  'He doesn’t mind.',
  'A little festive cheer.',
  'Bless you.',
  'Hangs on any headrest post.',
  'Refills from underneath.',
  'No batteries. Just cheek.',
  'Door handles work too.',
  'Soft plush, cotton filling.',
  'Guests will ask.',
  'Pull gently. Or don’t.'
];
const MILESTONES = {10:'That’s 10. Save some for the car.', 25:'25 tissues. You need him.', 50:'50. Santa is impressed.', 100:'100. Okay, he minds a little.'};

// The hero image ships without a tissue so the tissue can be drawn live. The older render with a
// tissue baked in is the fallback when WebGL or motion is unavailable.
const IMAGES = {
  empty:{ax:.506, ay:.75, pivot:.04, mouth:.27},
  baked:{src:'assets/santa-back.webp', ratio:'437/758', ax:.56, ay:.735, pivot:.04, mouth:.2}
};
let heroImage = IMAGES.empty;
let themeIndex = 0;
let fieldNow = FIELDS.spruce;
let wipeAnim = null;
let pulls = Math.max(0, Math.trunc(readNumber(pullsKey)) || 0);
const geo = {x:0, y:0, w:0, h:0, pivotX:0, pivotY:0, heroW:0, heroH:0};

function measureHero(){
  geo.w = hang.offsetWidth;
  geo.h = hang.offsetHeight;
  geo.x = stage.offsetLeft + hang.offsetLeft;
  geo.y = stage.offsetTop + hang.offsetTop;
  geo.pivotX = geo.x + geo.w / 2;
  geo.pivotY = geo.y + geo.h * heroImage.pivot;
  geo.heroW = hero.clientWidth;
  geo.heroH = hero.clientHeight;
}

// Santa hangs from his loop: one damped pendulum, angle in degrees, clockwise positive.
const santa = {angle:reduceMotion.matches ? 0 : -13, vel:0, target:0};
const anchor = {x:0, y:0, rx:1, ry:0, dx:0, dy:1};
function updateAnchor(){
  const a = santa.angle * Math.PI / 180;
  const c = Math.cos(a), s = Math.sin(a);
  const ox = (heroImage.ax - .5) * geo.w;
  const oy = (heroImage.ay - heroImage.pivot) * geo.h;
  anchor.x = geo.pivotX + ox * c - oy * s;
  anchor.y = geo.pivotY + ox * s + oy * c;
  anchor.rx = c; anchor.ry = s;
  anchor.dx = -s; anchor.dy = c;
}

function setTheme(name, origin){
  THEMES.forEach(theme => hero.classList.toggle(`theme-${theme}`, theme === name));
  const field = FIELDS[name];
  themeMeta.content = field;
  if (wipeAnim) { wipeAnim.onfinish = null; wipeAnim.cancel(); hero.style.setProperty('--bg-now', fieldNow); }
  fieldNow = field;
  if (reduceMotion.matches || !origin || typeof wipe.animate !== 'function') {
    hero.style.setProperty('--bg-now', field);
    return;
  }
  const radius = Math.hypot(Math.max(origin.x, geo.heroW - origin.x), Math.max(origin.y, geo.heroH - origin.y)) + 24;
  const at = `${origin.x.toFixed(0)}px ${origin.y.toFixed(0)}px`;
  wipe.style.background = field;
  wipe.style.visibility = 'visible';
  wipeAnim = wipe.animate([{clipPath:`circle(0px at ${at})`}, {clipPath:`circle(${radius.toFixed(0)}px at ${at})`}], {duration:950, easing:EASE_OUT});
  wipeAnim.onfinish = () => { hero.style.setProperty('--bg-now', field); wipe.style.visibility = 'hidden'; wipeAnim = null; };
}

const slip = $('#slip');
const slipText = $('#slip-text');
const pullCount = $('#pull-count');
const haloRing = $('.halo__ring');
let ringBoost = 0;

function renderPulls(){ pullCount.textContent = String(pulls); }

function onPulled(){
  pulls += 1;
  writeNumber(pullsKey, pulls);
  renderPulls();
  hero.classList.add('is-played');
  slipText.textContent = MILESTONES[pulls] || LINES[(pulls - 1) % LINES.length];
  themeIndex = (themeIndex + 1) % THEMES.length;
  setTheme(THEMES[themeIndex], {x:anchor.x, y:anchor.y});
  santa.vel += (Math.random() < .5 ? -1 : 1) * 70;
  ringBoost = 1;
  if (!reduceMotion.matches) {
    slip.animate([{transform:'scale(.6) rotate(-14deg)', opacity:0}, {transform:'none', opacity:1}], {duration:650, easing:SPRING});
    pullCount.animate([{transform:'translateY(70%) scale(.6)', opacity:0}, {transform:'none', opacity:1}], {duration:520, easing:SPRING});
  }
  if (typeof navigator.vibrate === 'function' && navigator.userActivation?.isActive) navigator.vibrate(12);
}

/* ---------- Hero: cloth tissue (verlet sheet, drawn with WebGL) ---------- */
const NX = 13;
const NY = 20;
const COUNT = NX * NY;
const REST_FEED = 7.2;
const STEP = 1 / 120;

// Static constraint list: [a, b, restScaleX, restScaleY, stiffness, kind]. kind 1 = spans rows.
const links = [];
for (let r = 0; r < NY; r++) for (let i = 0; i < NX; i++) {
  const k = r * NX + i;
  if (i + 1 < NX) links.push([k, k + 1, 1, 0, 1, 0]);
  if (r + 1 < NY) links.push([k, k + NX, 0, 1, 1, 1]);
  if (i + 1 < NX && r + 1 < NY) { links.push([k, k + NX + 1, 1, 1, .55, 1]); links.push([k + 1, k + NX, 1, 1, .55, 1]); }
  if (i + 2 < NX) links.push([k, k + 2, 2, 0, .22, 0]);
  if (r + 2 < NY) links.push([k, k + 2 * NX, 0, 2, .22, 1]);
}
const indices = new Uint16Array((NX - 1) * (NY - 1) * 6);
for (let r = 0, n = 0; r < NY - 1; r++) for (let i = 0; i < NX - 1; i++) {
  const k = r * NX + i;
  indices[n++] = k; indices[n++] = k + 1; indices[n++] = k + NX;
  indices[n++] = k + 1; indices[n++] = k + NX + 1; indices[n++] = k + NX;
}

class Cloth {
  constructor(){
    this.p = new Float32Array(COUNT * 3);
    this.q = new Float32Array(COUNT * 3);
    this.w = new Uint8Array(COUNT);
    this.dx = geo.h * .2 / (NX - 1);
    this.dy = geo.h * .38 / (NY - 1);
    this.mouth = geo.w * heroImage.mouth;
    this.feed = .4;
    this.feedVel = 0;
    this.rest = REST_FEED;
    this.free = false;
    this.grab = null;
    this.alpha = 1;
    this.age = 0;
    this.seed = Math.random() * 100;
    for (let k = 0; k < COUNT; k++) this.toMouth(k);
    this.q.set(this.p);
  }
  toMouth(k){
    const i = k % NX;
    const u = i / (NX - 1) - .5;
    const o = k * 3;
    this.p[o] = anchor.x + anchor.rx * u * this.mouth;
    this.p[o + 1] = anchor.y + anchor.ry * u * this.mouth;
    this.p[o + 2] = Math.sin(u * 15.7 + this.seed) * this.dx * 1.25 + 3;
  }
  // Lowest and highest released point, for the handle and the hint.
  bounds(){
    const released = this.free ? NY : Math.ceil(this.feed);
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
    if (!this.free) { x0 = x1 = anchor.x; y0 = y1 = anchor.y; }
    for (let k = 0; k < released * NX; k++) {
      const x = this.p[k * 3], y = this.p[k * 3 + 1];
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
    }
    return {x0, x1, y0, y1};
  }
  nearest(x, y){
    const released = Math.max(1, Math.ceil(this.feed));
    let best = 0, bestD = Infinity;
    for (let k = 0; k < released * NX; k++) {
      const d = (this.p[k * 3] - x) ** 2 + (this.p[k * 3 + 1] - y) ** 2;
      if (d < bestD) { bestD = d; best = k; }
    }
    return best;
  }
  hold(k, x, y){
    const row = Math.floor(k / NX), col = clamp(k % NX, 1, NX - 2);
    const points = [-1, 0, 1].map(d => {
      const id = row * NX + col + d;
      return {id, ox:(this.p[id * 3] - this.p[(row * NX + col) * 3]) * .5, oy:0};
    });
    this.grab = {row, points, x, y};
  }
  step(time){
    const {p, q, w} = this;
    const pinnedFrom = this.free ? NY : Math.ceil(this.feed);
    const frac = this.free ? 1 : clamp(this.feed - (pinnedFrom - 1), .02, 1);
    const gravity = (this.free ? 430 : 2600) * STEP * STEP;
    const flutter = (this.free ? 620 : 90) * STEP * STEP;
    const damp = this.free ? .958 : .986;
    for (let k = 0; k < COUNT; k++) {
      const row = (k / NX) | 0;
      const o = k * 3;
      if (row >= pinnedFrom) { w[k] = 0; this.toMouth(k); q[o] = p[o]; q[o + 1] = p[o + 1]; q[o + 2] = p[o + 2]; continue; }
      w[k] = 1;
      const x = p[o], y = p[o + 1], z = p[o + 2];
      const vx = (x - q[o]) * damp, vy = (y - q[o + 1]) * damp, vz = (z - q[o + 2]) * damp;
      q[o] = x; q[o + 1] = y; q[o + 2] = z;
      p[o] = x + vx + Math.sin(time * 2.3 + y * .028 + this.seed) * flutter;
      p[o + 1] = y + vy + gravity;
      p[o + 2] = z + vz + Math.cos(time * 1.9 + x * .035 + this.seed * 1.7) * flutter * 1.4;
    }
    if (this.grab) for (const point of this.grab.points) {
      const o = point.id * 3;
      w[point.id] = 0;
      p[o] = this.grab.x + point.ox; p[o + 1] = this.grab.y + point.oy; p[o + 2] = 16;
      q[o] = p[o]; q[o + 1] = p[o + 1]; q[o + 2] = p[o + 2];
    }
    for (let pass = 0; pass < 6; pass++) for (let n = 0; n < links.length; n++) {
      const link = links[n];
      const a = link[0], b = link[1];
      const wa = w[a], wb = w[b];
      if (!wa && !wb) continue;
      let ry = link[3];
      if (link[5] && !this.free) {
        const rowB = (b / NX) | 0;
        if (rowB >= pinnedFrom) { if (rowB > pinnedFrom || link[3] > 1 || link[2]) continue; ry *= frac; }
      }
      const rest = Math.hypot(link[2] * this.dx, ry * this.dy);
      const oa = a * 3, ob = b * 3;
      const ex = p[ob] - p[oa], ey = p[ob + 1] - p[oa + 1], ez = p[ob + 2] - p[oa + 2];
      const len = Math.hypot(ex, ey, ez) || 1e-6;
      const push = (len - rest) / len * link[4] / (wa + wb);
      if (wa) { p[oa] += ex * push; p[oa + 1] += ey * push; p[oa + 2] += ez * push; }
      if (wb) { p[ob] -= ex * push; p[ob + 1] -= ey * push; p[ob + 2] -= ez * push; }
    }
  }
}

let gl = null;
let glState = null;
let active = null;          // the tissue still attached to Santa
const loose = [];           // tissues that have been pulled free
let heroVisible = true;
let simClock = 0;
let spawnAt = 0;
let pullStretch = 0;
let auto = null;            // scripted pull for taps and the keyboard
const pointer = {id:null, x:0, y:0, startX:0, startY:0, startT:0, moved:false, lastX:0, lastY:0, vx:0, vy:0};

function initGL(){
  let context = null;
  try { context = canvas.getContext('webgl', {alpha:true, premultipliedAlpha:true, antialias:true, depth:true}); } catch { context = null; }
  if (!context) return false;
  const vertex = `
    attribute vec3 aPos; attribute vec3 aNor; attribute vec2 aUv;
    uniform vec2 uRes; varying vec3 vNor; varying vec2 vUv;
    void main(){ vNor = aNor; vUv = aUv;
      gl_Position = vec4(aPos.x / uRes.x * 2. - 1., 1. - aPos.y / uRes.y * 2., -aPos.z / 2400., 1.); }`;
  const fragment = `
    precision mediump float;
    varying vec3 vNor; varying vec2 vUv;
    uniform vec3 uShade; uniform float uAlpha;
    void main(){
      vec3 n = normalize(vNor); if (n.z < 0.) n = -n;
      float crease = sin(vUv.x * 27. + sin(vUv.y * 15.) * 2.2) * sin(vUv.y * 21. + sin(vUv.x * 11.) * 2.4);
      float lit = smoothstep(-.12, .92, dot(n, normalize(vec3(-.42, -.58, .7)))) * (.92 + .08 * crease);
      vec2 cell = fract(vUv * vec2(20., 46.)) - .5;
      float dimple = smoothstep(.24, .06, length(cell));
      vec3 col = mix(uShade, vec3(1., .992, .972), lit) - dimple * .03;
      float tip = .17 * abs(vUv.x - .62) + .016 * sin(vUv.x * 19.) + .016;
      float edge = min(min(vUv.x, 1. - vUv.x), min(vUv.y - tip, 1. - vUv.y));
      float a = uAlpha * smoothstep(0., .014, edge);
      gl_FragColor = vec4(col * a, a);
    }`;
  const compile = (type, source) => { const shader = context.createShader(type); context.shaderSource(shader, source); context.compileShader(shader); return context.getShaderParameter(shader, context.COMPILE_STATUS) ? shader : null; };
  const vs = compile(context.VERTEX_SHADER, vertex), fs = compile(context.FRAGMENT_SHADER, fragment);
  if (!vs || !fs) return false;
  const program = context.createProgram();
  context.attachShader(program, vs); context.attachShader(program, fs); context.linkProgram(program);
  if (!context.getProgramParameter(program, context.LINK_STATUS)) return false;
  context.useProgram(program);
  const data = new Float32Array(COUNT * 8);
  for (let k = 0; k < COUNT; k++) { data[k * 8 + 6] = (k % NX) / (NX - 1); data[k * 8 + 7] = ((k / NX) | 0) / (NY - 1); }
  const vbo = context.createBuffer();
  context.bindBuffer(context.ARRAY_BUFFER, vbo);
  context.bufferData(context.ARRAY_BUFFER, data, context.DYNAMIC_DRAW);
  const ibo = context.createBuffer();
  context.bindBuffer(context.ELEMENT_ARRAY_BUFFER, ibo);
  context.bufferData(context.ELEMENT_ARRAY_BUFFER, indices, context.STATIC_DRAW);
  [['aPos', 3, 0], ['aNor', 3, 12], ['aUv', 2, 24]].forEach(([name, size, offset]) => {
    const location = context.getAttribLocation(program, name);
    context.enableVertexAttribArray(location);
    context.vertexAttribPointer(location, size, context.FLOAT, false, 32, offset);
  });
  context.enable(context.DEPTH_TEST);
  context.enable(context.BLEND);
  context.blendFunc(context.ONE, context.ONE_MINUS_SRC_ALPHA);
  context.clearColor(0, 0, 0, 0);
  gl = context;
  glState = {data, uRes:context.getUniformLocation(program, 'uRes'), uShade:context.getUniformLocation(program, 'uShade'), uAlpha:context.getUniformLocation(program, 'uAlpha')};
  return true;
}

function sizeCanvas(){
  if (!gl) return;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(geo.heroW * ratio);
  canvas.height = Math.round(geo.heroH * ratio);
  gl.viewport(0, 0, canvas.width, canvas.height);
}

function shadeColor(){
  const hex = fieldNow;
  const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
  return rgb.map(channel => channel * .26 + .78 * .74);
}

function drawCloth(cloth, shade){
  const {data} = glState;
  const p = cloth.p;
  for (let r = 0; r < NY; r++) for (let i = 0; i < NX; i++) {
    const k = r * NX + i;
    const left = (r * NX + Math.max(0, i - 1)) * 3, right = (r * NX + Math.min(NX - 1, i + 1)) * 3;
    const up = (Math.max(0, r - 1) * NX + i) * 3, down = (Math.min(NY - 1, r + 1) * NX + i) * 3;
    const ux = p[right] - p[left], uy = p[right + 1] - p[left + 1], uz = p[right + 2] - p[left + 2];
    const vx = p[down] - p[up], vy = p[down + 1] - p[up + 1], vz = p[down + 2] - p[up + 2];
    let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz);
    if (len < 1e-5) { nx = 0; ny = 0; nz = 1; } else { nx /= len; ny /= len; nz /= len; }
    const o = k * 8;
    data[o] = p[k * 3]; data[o + 1] = p[k * 3 + 1]; data[o + 2] = p[k * 3 + 2];
    data[o + 3] = nx; data[o + 4] = ny; data[o + 5] = nz;
  }
  gl.bufferSubData(gl.ARRAY_BUFFER, 0, data);
  gl.uniform3f(glState.uShade, shade[0], shade[1], shade[2]);
  gl.uniform1f(glState.uAlpha, cloth.alpha);
  gl.clear(gl.DEPTH_BUFFER_BIT);
  gl.drawElements(gl.TRIANGLES, indices.length, gl.UNSIGNED_SHORT, 0);
}

function popFree(cloth){
  cloth.free = true;
  cloth.age = 0;
  loose.push(cloth);
  if (loose.length > 5) loose.shift();
  active = null;
  spawnAt = simClock + .16;
  hero.classList.remove('is-pulling');
  onPulled();
}

function releaseGrab(cloth, throwIt){
  if (!cloth || !cloth.grab) return;
  cloth.grab = null;
  if (throwIt) for (let k = 0; k < COUNT; k++) { cloth.q[k * 3] -= pointer.vx * .5; cloth.q[k * 3 + 1] -= pointer.vy * .5; }
}

function startAutoPull(){
  if (!active || active.free || auto) return;
  const cloth = active;
  const tip = Math.floor(NX / 2);
  const x = cloth.p[tip * 3], y = cloth.p[tip * 3 + 1];
  cloth.hold(tip, x, y);
  const side = Math.random() < .5 ? -1 : 1;
  const reach = cloth.dy * (NY - 1) * 1.14;
  auto = {cloth, t:0, after:0, x, y, side, reach};
  hero.classList.add('is-pulling');
}

function stepHero(dt, now){
  // Pendulum
  santa.vel += ((santa.target - santa.angle) * 62 - santa.vel * 4.6) * dt;
  santa.angle += santa.vel * dt;
  hangBody.style.setProperty('--angle', `${santa.angle.toFixed(2)}deg`);
  updateAnchor();

  if (ringBoost > .01) {
    ringBoost *= Math.pow(.12, dt);
    const spin = haloRing.getAnimations ? haloRing.getAnimations()[0] : null;
    if (spin) spin.playbackRate = 1 + ringBoost * 9;
  }

  if (!gl) { placeHandle(null); return; }

  if (!active && simClock >= spawnAt) active = new Cloth();

  if (auto) {
    auto.t = Math.min(1, auto.t + dt / .44);
    const e = auto.t < .5 ? 4 * auto.t ** 3 : 1 - (-2 * auto.t + 2) ** 3 / 2;
    const cloth = auto.cloth;
    const tx = anchor.x + auto.side * .8 * auto.reach, ty = anchor.y + .6 * auto.reach;
    if (cloth.grab) { cloth.grab.x = auto.x + (tx - auto.x) * e; cloth.grab.y = auto.y + (ty - auto.y) * e; }
    pointer.vx = auto.side * 3; pointer.vy = -5;
    if (cloth.free || auto.t >= 1) auto.after += dt;
    if (auto.after > .12) { releaseGrab(cloth, cloth.free); auto = null; }
  }

  const steps = clamp(Math.round(dt / STEP), 1, 4);
  for (let n = 0; n < steps; n++) {
    simClock += STEP;
    if (active) {
      const cloth = active;
      if (cloth.grab) {
        const d = Math.hypot(cloth.grab.x - anchor.x, cloth.grab.y - anchor.y);
        const available = Math.max(1, (cloth.feed - cloth.grab.row) * cloth.dy);
        pullStretch = Math.max(0, d / available - 1);
        if (d > available) cloth.feed += (Math.min(NY - .9, cloth.grab.row + d / cloth.dy) - cloth.feed) * (1 - Math.exp(-STEP * (auto ? 40 : 13)));
        cloth.rest = Math.max(REST_FEED, cloth.feed);
        cloth.feedVel = 0;
      } else {
        pullStretch = 0;
        cloth.feedVel += ((cloth.rest - cloth.feed) * 210 - cloth.feedVel * 15) * STEP;
        cloth.feed = Math.max(.2, cloth.feed + cloth.feedVel * STEP);
      }
      cloth.step(simClock);
      if (cloth.feed > NY - 1.12) popFree(cloth);
    }
    for (const cloth of loose) cloth.step(simClock);
  }

  // Santa leans into the pull.
  const held = active && active.grab ? active.grab : null;
  if (held) {
    const lean = -Math.atan2(held.x - geo.pivotX, Math.max(40, held.y - geo.pivotY)) * 180 / Math.PI;
    santa.target = clamp(lean * clamp(pullStretch * 4 + .25), -15, 15);
  } else santa.target = 0;

  for (let n = loose.length - 1; n >= 0; n--) {
    const cloth = loose[n];
    cloth.age += dt;
    const box = cloth.bounds();
    if (!cloth.grab && (cloth.age > 2.8 || box.y0 > geo.heroH - 110)) cloth.alpha -= dt * 1.6;
    if (cloth.alpha <= 0 || box.y0 > geo.heroH + 40) loose.splice(n, 1);
  }

  gl.uniform2f(glState.uRes, geo.heroW, geo.heroH);
  gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
  const shade = shadeColor();
  if (active) drawCloth(active, shade);
  for (const cloth of loose) drawCloth(cloth, shade);
  placeHandle(active);

  // An occasional twitch so the tissue reads as something to pull.
  if (active && !active.grab && !hero.classList.contains('is-played') && Math.floor(now / 4200) !== Math.floor((now - dt * 1000) / 4200)) active.feedVel += 9;
}

function placeHandle(cloth){
  let cx, cy, size;
  if (cloth) {
    const box = cloth.bounds();
    cx = (box.x0 + box.x1) / 2; cy = (box.y0 + box.y1) / 2;
    size = Math.max(84, box.x1 - box.x0 + 36, box.y1 - box.y0 + 36);
  } else {
    cx = anchor.x + anchor.dx * geo.h * .07; cy = anchor.y + anchor.dy * geo.h * .07;
    size = Math.max(84, geo.h * .24);
  }
  handle.style.width = handle.style.height = `${size.toFixed(0)}px`;
  handle.style.transform = `translate(${(cx - size / 2).toFixed(1)}px, ${(cy - size / 2).toFixed(1)}px)`;
}

function heroPoint(event){
  const r = hero.getBoundingClientRect();
  return {x:event.clientX - r.left, y:event.clientY - r.top};
}

handle.addEventListener('pointerdown', event => {
  if (!gl || !active || auto || pointer.id !== null) return;
  const point = heroPoint(event);
  pointer.id = event.pointerId;
  pointer.x = pointer.startX = pointer.lastX = point.x;
  pointer.y = pointer.startY = pointer.lastY = point.y;
  pointer.startT = performance.now();
  pointer.moved = false;
  pointer.cloth = active;
  active.hold(active.nearest(point.x, point.y), point.x, point.y);
  handle.setPointerCapture(event.pointerId);
  hero.classList.add('is-pulling');
  event.preventDefault();
});
handle.addEventListener('pointermove', event => {
  if (event.pointerId !== pointer.id) return;
  const point = heroPoint(event);
  pointer.vx = point.x - pointer.lastX; pointer.vy = point.y - pointer.lastY;
  pointer.lastX = pointer.x = point.x; pointer.lastY = pointer.y = point.y;
  if (Math.hypot(point.x - pointer.startX, point.y - pointer.startY) > 8) pointer.moved = true;
  if (pointer.cloth && pointer.cloth.grab) { pointer.cloth.grab.x = point.x; pointer.cloth.grab.y = point.y; }
});
function endPull(event){
  if (event.pointerId !== pointer.id) return;
  pointer.id = null;
  const cloth = pointer.cloth;
  pointer.cloth = null;
  const tapped = !pointer.moved && performance.now() - pointer.startT < 400;
  releaseGrab(cloth, cloth && cloth.free);
  hero.classList.remove('is-pulling');
  if (tapped && cloth && !cloth.free) startAutoPull();
}
handle.addEventListener('pointerup', endPull);
handle.addEventListener('pointercancel', endPull);
handle.addEventListener('click', event => {
  if (!gl) { onPulled(); return; }
  if (event.detail === 0) startAutoPull(); // keyboard and assistive tech
});

function setupHero(){
  const canAnimate = !reduceMotion.matches && initGL();
  if (!canAnimate) {
    gl = null;
    heroImage = IMAGES.baked;
    hangImg.src = heroImage.src;
    hang.style.setProperty('--ar', heroImage.ratio);
  }
  measureHero();
  updateAnchor();
  sizeCanvas();
  hero.style.setProperty('--bg-now', fieldNow);
  renderPulls();
  if (pulls > 0) hero.classList.add('is-played');
  if (!reduceMotion.matches) {
    const snow = $('.hero__snow');
    for (let n = 0; n < 22; n++) {
      const flake = document.createElement('i');
      flake.style.setProperty('--x', `${(Math.random() * 100).toFixed(1)}%`);
      flake.style.setProperty('--s', `${(3 + Math.random() * 6).toFixed(1)}px`);
      flake.style.setProperty('--o', (.12 + Math.random() * .3).toFixed(2));
      flake.style.setProperty('--d', `${(9 + Math.random() * 12).toFixed(1)}s`);
      flake.style.setProperty('--delay', `${(-Math.random() * 20).toFixed(1)}s`);
      flake.style.setProperty('--drift', `${(Math.random() * 80 - 40).toFixed(0)}px`);
      snow.append(flake);
    }
  }
}
function resizeHero(){
  measureHero();
  updateAnchor();
  sizeCanvas();
  loose.length = 0;
  if (active && !active.grab) active = null;
}
new IntersectionObserver(([entry]) => { heroVisible = entry.isIntersecting; }).observe(hero);

/* ---------- Ribbon marquee: speeds up with scroll ---------- */
const marquee = $('[data-marquee]');
const marqueeUnit = [...marquee.children].map(node => node.cloneNode(true));
let marqueeX = 0;
let marqueeLoop = 1;
function buildMarquee(){
  marquee.replaceChildren(...marqueeUnit.map(node => node.cloneNode(true)));
  const first = marquee.firstElementChild;
  marquee.append(...marqueeUnit.map(node => node.cloneNode(true)));
  marqueeLoop = Math.max(1, marquee.children[marqueeUnit.length].offsetLeft - first.offsetLeft);
  const copies = Math.ceil(window.innerWidth * 1.1 / marqueeLoop) + 1;
  for (let i = 2; i < copies; i++) marquee.append(...marqueeUnit.map(node => node.cloneNode(true)));
  marqueeX %= marqueeLoop;
}
let lastScrollY = window.scrollY;
let scrollBoost = 0;
let marqueeVisible = false;
new IntersectionObserver(([entry]) => { marqueeVisible = entry.isIntersecting; }).observe(marquee.parentElement);

/* ---------- Turnaround: scroll-scrubbed and draggable ---------- */
const turn = $('[data-turn]');
const turnFrames = $$('.turn__frame');
const turnBox = $('.turn__frames');
const turnDot = $('.turn__dot');
const caption = $('#turn-caption');
const frameAngles = [0, 45, 90, 180, 270, 315];
const captions = [
  'All beard and good intentions.',
  'Nothing to see here.',
  'Hang on, what’s that?',
  'There it is. Pull gently.',
  'Yes, it’s still there.',
  'Back to looking innocent.'
];
const spin = {scroll:0, offset:0, vel:0, home:0, dragging:false, lastX:0, lastT:0, frame:0, visible:false};
let captionTimer = 0;

function setFrame(index){
  if (index === spin.frame) return;
  spin.frame = index;
  turnFrames.forEach((frame, i) => frame.classList.toggle('is-active', i === index));
  caption.classList.add('is-swapping');
  clearTimeout(captionTimer);
  captionTimer = setTimeout(() => { caption.textContent = captions[index]; caption.classList.remove('is-swapping'); }, 170);
}

function updateTurn(dt){
  if (!spin.visible) return;
  if (!reduceMotion.matches) {
    const r = turn.getBoundingClientRect();
    const p = clamp(-r.top / Math.max(1, r.height - window.innerHeight));
    spin.scroll = clamp((p - .08) / .6) * 180;
    turn.style.setProperty('--reveal', clamp((p - .4) / .2).toFixed(3));
  }
  if (!spin.dragging) {
    const home = spin.home + Math.round((spin.offset - spin.home) / 360) * 360;
    if (reduceMotion.matches) { spin.offset = home; spin.vel = 0; }
    else {
      spin.vel += ((home - spin.offset) * 30 - spin.vel * 7.5) * dt;
      spin.offset += spin.vel * dt;
    }
  }
  const angle = mod(spin.scroll + spin.offset, 360);
  let index = 0, gap = 360;
  frameAngles.forEach((a, i) => { const d = Math.abs(mod(angle - a + 180, 360) - 180); if (d < gap) { gap = d; index = i; } });
  setFrame(index);
  const rad = angle * Math.PI / 180;
  turnBox.style.setProperty('--sx', (1 - .16 * clamp(gap / 32)).toFixed(3));
  turnBox.style.setProperty('--lean', `${clamp(spin.vel * .006, -7, 7).toFixed(2)}deg`);
  turnDot.style.setProperty('--dx', Math.sin(rad).toFixed(3));
  turnDot.style.setProperty('--dy', Math.cos(rad).toFixed(3));
}
turnBox.addEventListener('pointerdown', event => {
  spin.dragging = true; spin.lastX = event.clientX; spin.lastT = performance.now(); spin.vel = 0;
  turnBox.setPointerCapture(event.pointerId);
});
turnBox.addEventListener('pointermove', event => {
  if (!spin.dragging) return;
  const now = performance.now();
  const delta = (event.clientX - spin.lastX) * .75;
  spin.offset += delta;
  spin.vel = spin.vel * .6 + (delta / Math.max(8, now - spin.lastT) * 1000) * .4;
  spin.lastX = event.clientX; spin.lastT = now;
});
['pointerup', 'pointercancel'].forEach(type => turnBox.addEventListener(type, () => { spin.dragging = false; }));
$('#turn-btn').addEventListener('click', () => { spin.home += 180; });
new IntersectionObserver(([entry]) => { spin.visible = entry.isIntersecting; }).observe(turn);

/* ---------- Reveal on enter (enhancement only; content is visible without it) ---------- */
const revealObserver = new IntersectionObserver(entries => entries.forEach(entry => {
  if (!entry.isIntersecting) return;
  entry.target.classList.add('is-in');
  revealObserver.unobserve(entry.target);
}), {rootMargin:'0px 0px -8% 0px'});
$$('[data-reveal]').forEach(element => revealObserver.observe(element));

/* ---------- Where it hangs: cards drift at different speeds ---------- */
const places = $('[data-parallax]');
let placesVisible = false;
new IntersectionObserver(([entry]) => { placesVisible = entry.isIntersecting; }).observe(places);
function updateParallax(){
  if (!placesVisible || !wideScreen.matches || reduceMotion.matches) return;
  const r = places.getBoundingClientRect();
  const p = clamp((r.top + r.height / 2 - window.innerHeight / 2) / window.innerHeight, -1, 1);
  places.style.setProperty('--p', p.toFixed(3));
}

/* ---------- Parts: list rows and numbered spots light each other ---------- */
const spots = $$('[data-spot]');
$$('[data-part]').forEach(part => {
  const spot = spots[Number(part.dataset.part)];
  const set = on => { spot.classList.toggle('is-hot', on); part.classList.toggle('is-hot', on); };
  part.addEventListener('pointerenter', () => set(true));
  part.addEventListener('pointerleave', () => set(false));
  spot.addEventListener('pointerenter', () => set(true));
  spot.addEventListener('pointerleave', () => set(false));
});

/* ---------- Final CTA: pendulum Santa ---------- */
const swing = $('[data-swing]');
const finalSection = $('#final');
let swingAngle = 0;
let swingVel = 0;
let finalVisible = false;
let lastPointer = null;
new IntersectionObserver(([entry]) => { finalVisible = entry.isIntersecting; }).observe(finalSection);
finalSection.addEventListener('pointermove', event => {
  if (reduceMotion.matches) return;
  const now = performance.now();
  if (lastPointer) {
    const dt = Math.max(8, now - lastPointer.t);
    const vx = (event.clientX - lastPointer.x) / dt;
    const r = swing.getBoundingClientRect();
    const near = event.clientX > r.left - 80 && event.clientX < r.right + 80 && event.clientY > r.top && event.clientY < r.bottom + 40;
    if (near) swingVel += vx * .9;
  }
  lastPointer = {x:event.clientX, t:now};
});
finalSection.addEventListener('pointerleave', () => { lastPointer = null; });
swing.addEventListener('pointerdown', () => { swingVel += swingAngle >= 0 ? -3.5 : 3.5; });

/* ---------- Magnetic button ---------- */
$$('[data-magnetic]').forEach(button => {
  button.addEventListener('pointermove', event => {
    if (!finePointer.matches || reduceMotion.matches) return;
    const r = button.getBoundingClientRect();
    button.style.translate = `${((event.clientX - r.left - r.width / 2) * .2).toFixed(1)}px ${((event.clientY - r.top - r.height / 2) * .32).toFixed(1)}px`;
  });
  button.addEventListener('pointerleave', () => { button.style.translate = ''; });
});

/* ---------- Sticky buy bar ---------- */
const stickyBuy = $('#sticky-buy');
let heroButtonPassed = false;
const blockers = new Set();
function renderStickyBuy(){
  const show = heroButtonPassed && blockers.size === 0;
  stickyBuy.classList.toggle('is-visible', show);
  stickyBuy.setAttribute('aria-hidden', String(!show));
  stickyBuy.querySelector('button').tabIndex = show ? 0 : -1;
}
new IntersectionObserver(([entry]) => {
  heroButtonPassed = !entry.isIntersecting && entry.boundingClientRect.top < 0;
  renderStickyBuy();
}).observe($('#add-to-bag'));
// Step aside wherever the bar would sit on top of something people read or press at the bottom edge.
const blockObserver = new IntersectionObserver(entries => {
  entries.forEach(entry => entry.isIntersecting ? blockers.add(entry.target) : blockers.delete(entry.target));
  renderStickyBuy();
}, {rootMargin:'-78% 0px 0px 0px'});
$$('#turn, #final, .site-footer').forEach(element => blockObserver.observe(element));

/* ---------- One frame loop ---------- */
let lastTime = performance.now();
function frame(now){
  const dt = Math.min(50, now - lastTime) / 1000;
  lastTime = now;

  const scrollY = window.scrollY;
  scrollBoost = scrollBoost * .9 + Math.abs(scrollY - lastScrollY) * .6;
  lastScrollY = scrollY;

  if (heroVisible) stepHero(dt, now);

  if (marqueeVisible && !reduceMotion.matches) {
    marqueeX -= (64 + scrollBoost * 22) * dt;
    if (-marqueeX >= marqueeLoop) marqueeX += marqueeLoop;
    marquee.style.transform = `translate3d(${marqueeX.toFixed(1)}px,0,0)`;
  }

  updateTurn(dt);
  updateParallax();

  if (finalVisible && !reduceMotion.matches) {
    const sway = Math.sin(now / 1400) * .25;
    swingVel += (-54 * Math.sin(swingAngle * Math.PI / 180) - swingVel * 1.4 + sway) * dt;
    swingVel = clamp(swingVel, -60, 60);
    swingAngle = clamp(swingAngle + swingVel * dt * 10, -28, 28);
    swing.style.setProperty('--angle', `${swingAngle.toFixed(2)}deg`);
  }

  requestAnimationFrame(frame);
}

/* ---------- Init ---------- */
$('#year').textContent = String(new Date().getFullYear());
$$('[data-unit-price]').forEach(element => { element.textContent = conceptLabel; });
renderBag();
setupHero();
buildMarquee();
document.fonts?.ready.then(() => { buildMarquee(); resizeHero(); });
let resizeTimer;
window.addEventListener('resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(() => { buildMarquee(); resizeHero(); }, 150); });
requestAnimationFrame(frame);
