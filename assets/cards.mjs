export const THEMES = {
  imessage_dark:{bg:'#181b16',panel:'#252a20',bubble:'#3b4431',ink:'#f3f3e9',muted:'#a8b19a',accent:'#f5957f',line:'#60694f',font:'Arial',name:'Messages'},
  imessage_light:{bg:'#f3f3ed',panel:'#e7e9e1',bubble:'#d3ddca',ink:'#20251c',muted:'#616c56',accent:'#a94332',line:'#96a388',font:'Arial',name:'Messages'},
  slack:{bg:'#24192a',panel:'#33253b',bubble:'#44314e',ink:'#faf1fa',muted:'#c1a9c8',accent:'#eac078',line:'#876693',font:'Arial',name:'Direct messages'},
  terminal:{bg:'#101611',panel:'#15201a',bubble:'#1d3022',ink:'#c2e7b6',muted:'#86ac7b',accent:'#d2e69d',line:'#4a7050',font:'monospace',name:'unsent.log'}
};
export function wrapText(ctx,text,maxWidth) {
  const lines=[]; let line='';
  for (const word of String(text).split(/\s+/)) {
    if (ctx.measureText(word).width>maxWidth) {
      if(line){lines.push(line);line='';}
      for(const char of [...word]) { if(ctx.measureText(line+char).width>maxWidth){lines.push(line);line='';} line+=char; }
    } else if(ctx.measureText(line ? `${line} ${word}` : word).width>maxWidth) {lines.push(line);line=word;}
    else line=line ? `${line} ${word}` : word;
  }
  if(line)lines.push(line);return lines.length?lines:[''];
}
function fit(ctx,text,width,height,start,font) {
  let size=start,lines;
  do {ctx.font=`${size}px ${font}`;lines=wrapText(ctx,text,width);if(lines.length*size*1.3<=height)break;size-=2;}while(size>22);
  return {size,lines,height:lines.length*size*1.3};
}
function rounded(ctx,x,y,w,h,r,fill,stroke,dashed=false) {
  ctx.beginPath();ctx.roundRect(x,y,w,h,r);if(fill){ctx.fillStyle=fill;ctx.fill();}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=2;ctx.setLineDash(dashed?[12,10]:[]);ctx.stroke();ctx.setLineDash([]);}
}
function textLines(ctx,block,x,y,color,font) {ctx.font=`${block.size}px ${font}`;ctx.fillStyle=color;block.lines.forEach((line,i)=>ctx.fillText(line,x,y+i*block.size*1.3));}
export function drawCard(canvas,card,theme='imessage_dark',video=null) {
  const c=canvas.getContext('2d'),t=THEMES[theme]||THEMES.imessage_dark;
  canvas.width=1080;canvas.height=1920;c.textBaseline='top';c.fillStyle=t.bg;c.fillRect(0,0,1080,1920);
  c.fillStyle=t.ink;c.font='76px Georgia';c.fillText('almost sent',78,100);c.fillStyle=t.accent;c.fillText('.',429,100);
  c.fillStyle=t.muted;c.font=`24px ${t.font}`;c.fillText('FOR THE THINGS YOU BACKSPACED',80,207);
  c.strokeStyle=t.line;c.lineWidth=1;c.beginPath();c.moveTo(80,273);c.lineTo(1000,273);c.stroke();
  c.font=`26px ${t.font}`;c.fillStyle=t.muted;c.fillText(t.name,80,314);c.textAlign='right';c.fillText(card.lane||'Almost sent',1000,314);c.textAlign='left';
  if(video) {
    const display=video.text||' ',block=fit(c,display,750,780,72,t.font);
    c.font=`25px ${t.font}`;c.fillStyle=video.sent?t.muted:t.accent;c.fillText(video.sent?'THE TEXT THEY SENT':'THE DRAFT THEY DELETED',80,500);
    rounded(c,80,570,920,Math.max(220,block.height+110),36,video.sent?t.bubble:t.panel,video.sent?null:t.line,!video.sent);
    textLines(c,block,130,625,t.ink,t.font);
    if(video.cursor){const last=block.lines.at(-1)||'';c.fillStyle=t.accent;c.fillRect(134+c.measureText(last).width,625+(block.lines.length-1)*block.size*1.3,4,block.size);}
    c.font=`28px ${t.font}`;c.fillStyle=t.muted;c.fillText(video.sent?'delivered':'typing…',80,Math.max(840,block.height+725));
  } else {
    c.font=`25px ${t.font}`;c.fillStyle=t.muted;c.fillText('THE TEXT',80,460);
    const before=fit(c,card.sent,750,400,58,t.font),beforeHeight=Math.max(150,before.height+85);
    rounded(c,130,515,870,beforeHeight,34,t.bubble);
    textLines(c,before,173,556,t.ink,t.font);
    const y=515+beforeHeight+88;
    c.font=`25px ${t.font}`;c.fillStyle=t.accent;c.fillText('THE UNSENT DRAFT',80,y);
    const after=fit(c,card.draft,810,Math.max(260,1500-y),72,t.font),afterHeight=Math.max(205,after.height+100);
    rounded(c,80,y+55,920,afterHeight,30,t.panel,t.line,true);
    textLines(c,after,132,y+106,t.ink,t.font);
    c.font=`25px ${t.font}`;c.fillStyle=t.muted;c.fillText('deleted, for good reason',84,y+afterHeight+140);
  }
  c.strokeStyle=t.line;c.beginPath();c.moveTo(80,1670);c.lineTo(1000,1670);c.stroke();
  c.font='italic 44px Georgia';c.fillStyle=t.ink;c.fillText('we’ve all been there.',80,1722);
  c.font=`24px ${t.font}`;c.fillStyle=t.muted;c.fillText('fictional drafts. suspiciously relatable.',80,1790);
  c.fillStyle=t.accent;c.font=`26px ${t.font}`;c.fillText('@almostsent.app',80,1840);
  return canvas;
}
export function typingFrame(t,card) {
  if(t<1.5)return {text:card.draft.slice(0,Math.floor(card.draft.length*Math.max(0,(t-.15)/1.35))),cursor:true,sent:false};
  if(t<1.8)return {text:card.draft,cursor:true,sent:false};
  if(t<2.2)return {text:card.draft.slice(0,Math.ceil(card.draft.length*(2.2-t)/.4)),cursor:true,sent:false};
  if(t<3.5)return {text:card.sent.slice(0,Math.floor(card.sent.length*(t-2.2)/1.3)),cursor:true,sent:false};
  return {text:card.sent,cursor:false,sent:true};
}
export function canvasBlob(canvas) {return new Promise((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(new Error('Could not prepare the image.')),'image/png'));}
export function supportedVideoType(Recorder=globalThis.MediaRecorder) {
  if(!Recorder?.isTypeSupported)return null;
  return ['video/mp4;codecs=avc1.42E01E,mp4a.40.2','video/mp4','video/webm;codecs=vp9,opus','video/webm'].find(t=>Recorder.isTypeSupported(t))||null;
}
export async function recordVideo(card,theme,onProgress=()=>{}) {
  const mimeType=supportedVideoType();
  if(!mimeType||!HTMLCanvasElement.prototype.captureStream)throw new Error('Video recording isn’t supported here. Save the image or try a newer browser.');
  const canvas=document.createElement('canvas');drawCard(canvas,card,theme,typingFrame(0,card));
  const stream=canvas.captureStream(30);let audio,audioDestination,chime=false,frame,timer;
  try {
    const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;
    if(Audio){audio=new Audio();await audio.resume();audioDestination=audio.createMediaStreamDestination();audioDestination.stream.getAudioTracks().forEach(t=>stream.addTrack(t));}
    const recorder=new MediaRecorder(stream,{mimeType,videoBitsPerSecond:6000000});
    const chunks=[];const done=new Promise((resolve,reject)=>{recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)};recorder.onstop=()=>resolve(new Blob(chunks,{type:recorder.mimeType}));recorder.onerror=()=>reject(new Error('Video export failed. Please try again.'));});
    recorder.start(100);const start=performance.now();
    await new Promise((resolve,reject)=>{
      timer=setTimeout(()=>reject(new Error('Keep this tab visible while recording. Please try again.')),10000);
      function paint(now){const t=(now-start)/1000;drawCard(canvas,card,theme,typingFrame(t,card));onProgress(Math.min(t/4,1));
        if(t>=3.5&&!chime){chime=true;if(audio){const tone=audio.createOscillator(),gain=audio.createGain();tone.frequency.setValueAtTime(800,audio.currentTime);tone.frequency.exponentialRampToValueAtTime(1200,audio.currentTime+.12);gain.gain.setValueAtTime(.04,audio.currentTime);gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.2);tone.connect(gain);gain.connect(audioDestination);tone.start();tone.stop(audio.currentTime+.22);}}
        if(t>=4){clearTimeout(timer);resolve();}else frame=requestAnimationFrame(paint);
      }frame=requestAnimationFrame(paint);
    }).catch(err=>{if(recorder.state!=='inactive')recorder.stop();throw err;});
    recorder.stop();return await done;
  } finally {clearTimeout(timer);cancelAnimationFrame(frame);stream.getTracks().forEach(t=>t.stop());if(audio)await audio.close().catch(()=>{});}
}
