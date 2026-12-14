"use strict";
const H = new Path2D("M470 192H617V291H667V192H813V535H667V437H617V535H470Z");

function expandHolds(frames){
  for(let i=1;i<frames.length;i++) if(!frames[i].path) frames[i] = {...frames[i-1],...frames[i]};
  return frames;
}

function grid([left,right,back,...seams]){
  const center = (left+right)/2;
  const width = (right-left)/2;
  const x = (line,y) => center + (line/3)*(width+1.92*(y-back));
  const lines = new Path2D();
  for(let k=-3;k<=3;k++){
    lines.moveTo(x(k,back),back);
    lines.lineTo(x(k,720),720);
  }
  for(const y of [back,...seams]){
    lines.moveTo(x(-3,y),y);
    lines.lineTo(x(3,y),y);
  }
  ctx.strokeStyle="#aaa";
  ctx.lineWidth=2.35;
  ctx.stroke(lines);
}

// Ink coverage on white, keyed by dancer regardless of screen position.
const ink = {haruhi:"#000000", yuki:"#1a1a1a", mikuru:"#262626",
             kyon:"#333333", koizumi:"#333333"};

function paint(path,color,blur=0){
  ctx.fillStyle=color;
  if(blur) ctx.filter=`blur(${blur}px)`;
  ctx.fill(path instanceof Path2D ? path : new Path2D(path),"evenodd");
  if(blur) ctx.filter="none";
}

function drawDance(scene,index,f,depthOfField=false){
  ctx.resetTransform();
  ctx.fillStyle=f?"white":"black";
  ctx.fillRect(0,0,canvas.width,canvas.height);
  if(f){
    const scale=canvas.width/(f.legacy?704:1280);
    ctx.scale(scale,scale);
    if(f.floor) grid(f.floor);
    if(scene===11){
      const y=676+index*.22;
      ctx.strokeStyle="#aaa";
      ctx.lineWidth=2.35;
      ctx.beginPath();
      ctx.moveTo(0,y);
      ctx.quadraticCurveTo(640,y+80,1280,y+2);
      for(const x of [139,374,906,1141]){
        const seam=y+160*(x/1280)*(1-x/1280);
        ctx.moveTo(x,seam);
        ctx.lineTo(x+(x-640)*.002*(720-seam),720);
      }
      ctx.stroke();
    }
    if(f.shade!==undefined){
      // Register the HD title shot to the adjoining hand-edited frames.
      ctx.scale(1/0.9777,1/0.982);
      ctx.translate(-7.59*1280/704,-3.4*720/396);
      paint(H,`rgb(${f.shade} ${f.shade} ${f.shade})`);
    }
    if(f.grid){
      ctx.strokeStyle="#aaa";
      ctx.lineWidth=1.3;
      ctx.stroke(f.grid instanceof Path2D ? f.grid : new Path2D(f.grid));
    }
    if(f.feet){
      ctx.save();
      ctx.scale(704/1280,704/1280);
      ctx.translate(0,720);
      ctx.scale(.1,-.1);
      paint(f.feet[1],ink.yuki);
      paint(f.feet[2],ink.mikuru);
      paint(f.feet[0],ink.haruhi);
      ctx.restore();
      ctx.save();
      ctx.beginPath();
      ctx.rect(0,0,704,580*704/1280);
      ctx.clip();
    }
    if(f.matrix) ctx.transform(...f.matrix);
    ctx.translate(0,f.legacy?396:720);
    const unit=f.legacy?0.025:0.1;
    ctx.scale(unit,-unit);
    // Canvas filters use backing pixels, independent of the path transform.
    const blur=depthOfField ? 1.6*scale : 0;
    const flankBlur=scene===15 || scene===16 ? blur : 0;
    if(f.behind){
      const rearBlur=scene===9 ? blur : 0;
      if(f.behind[0]) paint(f.behind[0],ink.haruhi,rearBlur);
      if(f.behind[1]) paint(f.behind[1],ink.yuki,rearBlur);
    }
    if(f.sides){
      const sideBlur=scene===6 ? blur : 0;
      if(f.sides[2]) paint(f.sides[2],ink.kyon,flankBlur);
      paint(f.sides[0],ink.yuki,sideBlur);
      paint(f.sides[1],ink.mikuru,sideBlur);
    }
    paint(f.path,ink[f.character] ?? ink.haruhi,flankBlur);
    if(f.feet) ctx.restore();
    if(scene===2 && index>=167 && index<180){
      // The feet stay planted. Redraw only the narrow channel between them
      // in display coordinates, after both legacy registration transforms.
      const s=canvas.width/1280;
      ctx.setTransform(s,0,0,s,0,0);
      ctx.fillRect(758,322,23,207);
      const top=329+Math.min(10,(index-167)*3);
      paint(`M767 ${top} Q770 ${top-3} 773 ${top} C771 405 773 440 775 476 Q774 507 770 523 Q764 495 765 469 Q768 393 767 ${top}Z`,"white");
    }
  }
}

"use strict";

const source = window.silentClock ?? document.querySelector("#source");
const canvas = document.querySelector("#vector");
const ctx = canvas.getContext("2d", { alpha: false });
const play = document.querySelector("#play");
const position = document.querySelector("#position");
const time = document.querySelector("#time");
const status = document.querySelector("#status");

// Playback, prefetch, shortcuts and display sizing from
// bad-apple-vector/production/player/player.js, adapted to 16:9 dance clips.
const fps = 59.94;
const last = cuts.at(-1) - 1;
// Each scene script assigns clips[scene]. Transfer it to the player's bounded cache.
const clips = {};
const schedule = cuts.slice(1).map((end, i) => ({
  start: cuts[i], end, file: (completed.includes(i + 2) ? 'clips/' : '../clips/') + String(i + 2).padStart(2, '0') + '.js'
}));
const loadedClips = new Map();
const pendingClips = new Map();
let operation = 0;
let buffering = false;

function clipAt(index) {
  return schedule.findIndex(clip => index < clip.end);
}

function frameAt(index) {
  const clip = clipAt(index);
  return loadedClips.get(clip)?.[index - schedule[clip].start];
}

function loadClip(index) {
  if (loadedClips.has(index)) return Promise.resolve();
  if (pendingClips.has(index)) return pendingClips.get(index);
  const embedded = document.getElementById("clip-" + (index + 2));
  if (embedded) {
    loadedClips.set(index, expandHolds(JSON.parse(embedded.textContent)));
    return Promise.resolve();
  }
  const script = document.createElement("script");
  script.src = schedule[index].file;
  const promise = new Promise((resolve, reject) => {
    script.onload = async () => {
      const data = clips[index + 2];
      delete clips[index + 2];
      try {
        const frames = typeof data === "function" ? await data() : data;
        if (frames?.length !== schedule[index].end - schedule[index].start) {
          throw new Error('Invalid scene ' + (index + 2));
        }
        loadedClips.set(index, expandHolds(frames));
        resolve();
      } catch (error) {
        reject(error);
      }
    };
    script.onerror = () => reject(new Error(`Could not load scene ${index + 2}.`));
  }).finally(() => {
    pendingClips.delete(index);
    script.remove();
  });
  pendingClips.set(index, promise);
  document.head.append(script);
  return promise;
}

function prefetch(index) {
  const clip = clipAt(index);
  const next = clip + 1 < schedule.length ? clip + 1 : source.loop ? 0 : -1;
  for (const loaded of loadedClips.keys()) {
    if (loaded !== next && Math.abs(loaded - clip) > 1) loadedClips.delete(loaded);
  }
  const lookahead = window.silentClock ? 4 : 2;
  if (next >= 0 && next !== clip && schedule[clip].end - index <= fps * lookahead) {
    void loadClip(next).catch(() => {});
  }
}
let displayed = -1;
let animationFrame;
const artwork = new Map();

function parsedFrame(index, frame) {
  if (!artwork.has(index)) {
    const parse = path => path && new Path2D(path);
    const parsed = { ...frame, path: parse(frame.path) };
    if (frame.grid) parsed.grid = parse(frame.grid);
    for (const key of ["sides", "behind", "feet"]) {
      if (frame[key]) parsed[key] = frame[key].map(parse);
    }
    artwork.set(index, parsed);
    if (artwork.size > 24) artwork.delete(artwork.keys().next().value);
  }
  return artwork.get(index);
}

position.max = last;
source.loop = document.querySelector("#loop").checked;

function draw(index, frame) {
  if (index === displayed) return;
  const clip = clipAt(index);
  drawDance(clip + 2, index - schedule[clip].start, parsedFrame(index, frame), true);
  updatePosition(index);
}

function updatePosition(index) {
  const seconds = index / fps;
  displayed = index;
  position.value = index;
  time.value = `${Math.floor(seconds / 60)}:${(seconds % 60).toFixed(3).padStart(6, "0")}`;
}

function currentFrame() {
  return Math.max(0, Math.min(last, Math.floor(source.currentTime * fps + 0.0001)));
}

async function show(index, resume = false) {
  const request = ++operation;
  let frame = frameAt(index);
  if (!frame) {
    buffering = resume;
    if (resume) play.textContent = "Cancel";
    position.value = index;
    const clip = clipAt(index);
    status.textContent = 'Loading scene ' + (clip + 2) + '…';
    try {
      await loadClip(clip);
    } catch (error) {
      if (request === operation) {
        buffering = false;
        play.textContent = "Play";
        status.textContent = error.message;
      }
      return;
    }
    if (request !== operation) return;
    frame = frameAt(index);
  }
  buffering = false;
  play.textContent = source.paused ? "Play" : "Pause";
  status.textContent = "";
  draw(index, frame);
  prefetch(index);
  if (resume) {
    try {
      await source.play();
    } catch (error) {
      if (request === operation) status.textContent = `Playback could not start. ${error.message}`;
    }
  }
}

function playing() {
  const index = currentFrame();
  const frame = frameAt(index);
  if (!frame) {
    const boundary = schedule[clipAt(index)].start;
    source.pause();
    source.currentTime = boundary / fps;
    void show(boundary, true);
    return;
  }
  draw(index, frame);
  prefetch(index);
  if (!source.paused) animationFrame = requestAnimationFrame(playing);
}

function seek(index, resume = false) {
  if (source.readyState === 0) return;
  const frame = Math.min(last, Math.max(0, index));
  if (!resume || !frameAt(frame)) {
    // A queued tick must not replace a pending seek with the scene boundary.
    cancelAnimationFrame(animationFrame);
    source.pause();
  }
  source.currentTime = frame / fps;
  void show(frame, resume && source.paused);
}

play.addEventListener("click", () => {
  if (buffering || !source.paused) {
    operation += 1;
    buffering = false;
    source.pause();
    play.textContent = "Play";
    status.textContent = "";
    return;
  }
  if (source.paused && source.currentTime >= source.duration) source.currentTime = 0;
  void show(currentFrame(), true);
});
source.addEventListener("play", () => {
  play.textContent = "Pause";
  cancelAnimationFrame(animationFrame);
  playing();
});
source.addEventListener("pause", () => { if (!buffering) play.textContent = "Play"; });
source.addEventListener("error", () => { status.textContent = "The source clip could not be loaded."; });
document.querySelector("#loop").addEventListener("change", event => { source.loop = event.target.checked; });
position.addEventListener("input", () => seek(position.valueAsNumber));

document.addEventListener("keydown", event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    const direction = event.key === "ArrowLeft" ? -1 : 1;
    seek(currentFrame() + direction * Math.round(2 * fps), !source.paused || buffering);
  } else if (event.key === "Home") {
    event.preventDefault();
    seek(0, !source.paused || buffering);
  } else if (event.key === "PageUp" || event.key === "PageDown") {
    event.preventDefault();
    const step = event.key === "PageUp" ? 0.1 : -0.1;
    source.volume = Math.min(1, Math.max(0, Math.round((source.volume + step) * 100) / 100));
  } else if (event.code === "Space") {
    event.preventDefault();
    if (!event.repeat) play.click();
  } else if (event.key === "Enter") {
    event.preventDefault();
    if (event.repeat || document.fullscreenElement) return;
    const fullscreen = document.querySelector("#fullscreen");
    if (fullscreen) fullscreen.click();
    else document.documentElement.requestFullscreen().catch(() => {
      status.textContent = "Fullscreen is unavailable in this browser.";
    });
  }
});

if (canvas.hasAttribute("data-display-resolution")) {
  function resizeCanvas() {
    const bounds = canvas.parentElement.getBoundingClientRect();
    const ratio = window.devicePixelRatio || 1;
    const units = Math.max(1, Math.ceil(Math.min(bounds.width / 16, bounds.height / 9) * ratio));
    const width = units * 16;
    const height = units * 9;
    if (canvas.width === width && canvas.height === height) return;
    canvas.width = width;
    canvas.height = height;
    if (displayed >= 0) {
      const index = displayed;
      const frame = frameAt(index);
      displayed = -1;
      if (frame) draw(index, frame);
    }
  }

  resizeCanvas();
  new ResizeObserver(resizeCanvas).observe(canvas);
  window.addEventListener("resize", resizeCanvas);
}

void show(0);
