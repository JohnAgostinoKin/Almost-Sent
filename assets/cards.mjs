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
  if(canvas.width!==1080)canvas.width=1080;if(canvas.height!==1920)canvas.height=1920;c.textBaseline='top';c.fillStyle=t.bg;c.fillRect(0,0,1080,1920);
  c.fillStyle=t.ink;c.font='76px Georgia';c.fillText('almost sent',78,100);c.fillStyle=t.accent;c.fillText('.',429,100);
  rounded(c,483,111,91,43,12,t.accent);c.fillStyle=t.bg;c.font='bold 25px Arial';c.fillText('18+',506,120);
  c.fillStyle=t.muted;c.font=`24px ${t.font}`;c.fillText('THE THINGS THEY BACKSPACED',80,207);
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
    c.font=`25px ${t.font}`;c.fillStyle=t.muted;c.fillText('THE TEXT THEY SENT',80,460);
    const before=fit(c,card.sent,750,400,58,t.font),beforeHeight=Math.max(150,before.height+85);
    rounded(c,130,515,870,beforeHeight,34,t.bubble);
    textLines(c,before,173,556,t.ink,t.font);
    const y=515+beforeHeight+88;
    c.font=`25px ${t.font}`;c.fillStyle=t.accent;c.fillText('THE DRAFT THEY DELETED',80,y);
    const after=fit(c,card.draft,810,Math.max(260,1500-y),72,t.font),afterHeight=Math.max(205,after.height+100);
    rounded(c,80,y+55,920,afterHeight,30,t.panel,t.line,true);
    textLines(c,after,132,y+106,t.ink,t.font);
    c.font=`25px ${t.font}`;c.fillStyle=t.muted;c.fillText('deleted, for good reason',84,y+afterHeight+140);
  }
  c.strokeStyle=t.line;c.beginPath();c.moveTo(80,1670);c.lineTo(1000,1670);c.stroke();
  c.font='italic 44px Georgia';c.fillStyle=t.ink;c.fillText('good thing they deleted that.',80,1722);
  c.font=`24px ${t.font}`;c.fillStyle=t.muted;c.fillText('fictional drafts. no inside voice.',80,1790);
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
export async function videoEncodingProfile(canVideo,canAudio) {
  const videoOptions={width:1080,height:1920,frameRate:24};
  const audioOptions={numberOfChannels:1,sampleRate:48000};
  const [avc,aac]=await Promise.all([canVideo('avc',videoOptions),canAudio('aac',audioOptions)]);
  if(avc&&aac)return {video:'avc',audio:'aac',type:'video/mp4'};
  if(await canAudio('opus',audioOptions))for(const video of ['vp9','vp8'])if(await canVideo(video,videoOptions))return {video,audio:'opus',type:'video/webm'};
  return null;
}
export async function recordVideo(card,theme,onProgress=()=>{}) {
  if(!globalThis.VideoEncoder||!globalThis.AudioEncoder)throw new Error('Video export isn’t supported here. Save the image or try a newer browser.');
  const media=await import('./mediabunny.mjs');
  const profile=await videoEncodingProfile(media.canEncodeVideo,media.canEncodeAudio);
  if(!profile)throw new Error('This browser has no compatible video encoder. Save the image instead.');
  const canvas=document.createElement('canvas');drawCard(canvas,card,theme,typingFrame(0,card));
  const output=new media.Output({format:profile.type==='video/mp4'?new media.Mp4OutputFormat():new media.WebMOutputFormat(),target:new media.BufferTarget()});
  const video=new media.CanvasSource(canvas,{codec:profile.video,quality:new media.Quality({bitrate:4000000})});
  const audio=new media.AudioBufferSource({codec:profile.audio,quality:new media.Quality({bitrate:96000})});
  output.addVideoTrack(video,{frameRate:24});output.addAudioTrack(audio);
  // Explicit frame timestamps avoid truncated or sped-up recordings in background tabs.
  const sound=new AudioBuffer({length:48000*4,numberOfChannels:1,sampleRate:48000}),samples=sound.getChannelData(0);
  for(let i=0;i<10560;i++){const t=i/48000;samples[168000+i]=.06*Math.exp(-22*t)*Math.sin(2*Math.PI*(800*t+900*t*t));}
  try {
    await output.start();
    const audioWork=audio.add(sound).then(()=>audio.close());audioWork.catch(()=>{});
    for(let frame=0;frame<96;frame++){drawCard(canvas,card,theme,typingFrame(frame/24,card));await video.add(frame/24,1/24);onProgress((frame+1)/96);}
    video.close();await audioWork;await output.finalize();
    return new Blob([output.target.buffer],{type:profile.type});
  } catch(err){await output.cancel().catch(()=>{});throw err;}
}
