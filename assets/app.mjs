import {drawCard, canvasBlob, recordVideo} from './cards.mjs';
import {INITIAL_DEMO_TOKENS, createRound, revealCost, revealNext, cardCost, unlockCard} from './access.mjs';
import {BETA, PUBLIC_BETA, BUILD} from './release.mjs';
import {track} from './metrics.mjs';
import {mountFeedback} from './feedback.mjs';
const $ = id => document.getElementById(id);
const examples = {
  friends:{text:"i can't make it tonight", drafts:[
    ['gross', "i'd rather shit in my hands and clap"],
    ['raunchy', "i've faked better orgasms than enthusiasm for this"],
    ['roast', "last time, i left smelling like your dog's asshole"],
    ['shock', "i told my therapist you died. don't fuck this up"],
    ['deranged', "i'm staying home to fight the bastard in my mirror"]]},
  work:{text:'happy to help', drafts:[
    ['gross', "i'm taking a shit and calling it a consultation"],
    ['roast', "your promotion was a fucking clerical error"],
    ['shock', "i've had food poisoning with better follow-up"],
    ['raunchy', "i've faked orgasms with more convincing enthusiasm"],
    ['deranged', "i named a hemorrhoid after you. both useless assholes"]]},
  dating:{text:'you seem nice', drafts:[
    ['shock', "you make celibacy look like a fucking promotion"],
    ['roast', "my vibrator has a warmer personality"],
    ['gross', "i've had rashes with more sexual chemistry"],
    ['raunchy', "my dick just filed a restraining order"],
    ['deranged', "i'd rather shit in my hands and clap"]]}
};
const displayLane = id => id[0].toUpperCase() + id.slice(1);
const rounds = new Map();
function exampleRound(key) {
  const cacheKey = `example:${key}`;
  if (!rounds.has(cacheKey)) {
    const ex = examples[key];
    rounds.set(cacheKey, createRound({input_text:ex.text, results:ex.drafts.map(([lane, text], i) => ({id:`example-${key}-${i}`, lane, lane_display:displayLane(lane), unsent_text:text, share_url:null}))}, true, BETA));
  }
  return rounds.get(cacheKey);
}
let round = exampleRound('friends');
let current, theme = 'imessage_dark', imageFile = null, videoFile = null, videoURL = null;
let busy = false, exportBusy = false, renderVersion = 0, toastTimer, request = null, dialogResolve = null;
const canvas = $('share-canvas'), walletKey = 'almostsent_demo_tokens_v1';
const wallet = {balance:INITIAL_DEMO_TOKENS};
if(BETA){
  $('open-wallet').hidden=true;$('testing-note').hidden=false;
  $('access-note').textContent='All five reveals and share cards are free during beta.';
  document.documentElement.dataset.build=BUILD;
}
try {
  const saved = localStorage.getItem(walletKey), balance = Number(saved);
  if (saved !== null && Number.isInteger(balance) && balance >= 0 && balance <= 100000) wallet.balance = balance;
  if (localStorage.getItem('adult_shock_ok') === '1') { $('adult').checked = true; $('consent-row').hidden = true; }
} catch {}
function updateWallet() {
  $('open-wallet').textContent = `${wallet.balance} demo tokens`;
  $('token-balance').textContent = `${wallet.balance} demo tokens available`;
  try { localStorage.setItem(walletKey, String(wallet.balance)); } catch {}
}
function notify(message) { $('toast').textContent = message; $('toast').hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => $('toast').hidden = true, 4000); }
function download(blob, name) { const url = URL.createObjectURL(blob), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000); }
async function copy(text) {
  try { await navigator.clipboard.writeText(text); notify('Copied. The group chat awaits.'); return true; }
  catch { notify('Copy isn’t available here. Select the text and copy it.'); return false; }
}
function trackExport(format,action,target=round,card=current){
  track('beta_export',{...(target.isExample?{}:{request_id:target.payload.request_id}),position:target.payload.results.findIndex(d=>d.id===card.id)+1,example:target.isExample,format,action});
}
function openTokens(action = null) {
  $('token-title').textContent = action ? 'Keep going?' : 'Try the token flow.';
  $('token-description').textContent = action === 'reveal' ? 'Reveal the next deleted draft for 1 demo token.' : action === 'card' ? 'Unlock this share card for 1 demo token. All styles, image and video exports, and re-exports are included.' : 'Two reveals and one share card per text are free. Each extra reveal or card uses 1 demo token.';
  $('confirm-token').hidden = !action;
  $('confirm-token').disabled = wallet.balance < 1;
  updateWallet();
  $('token-dialog').showModal();
  return new Promise(resolve => { dialogResolve = resolve; });
}
$('token-dialog').addEventListener('close', () => { dialogResolve?.(false); dialogResolve = null; });
$('confirm-token').addEventListener('click', () => {
  if (wallet.balance < 1) return;
  const resolve = dialogResolve; dialogResolve = null; $('token-dialog').close(); resolve?.(true);
});
$('refill-tokens').addEventListener('click', () => { wallet.balance = Math.min(100000, wallet.balance + 5); updateWallet(); $('confirm-token').disabled = false; notify('Added 5 free demo tokens. No charge.'); });
$('open-wallet').addEventListener('click', () => openTokens());
function updateExportButtons() {
  $('save-image').disabled = !imageFile || exportBusy || busy;
  $('share-image').disabled = !imageFile || exportBusy || busy;
  $('export-video').disabled = exportBusy || busy;
}
function updateCardCost() {
  if(BETA){$('card-cost').textContent='All share cards, styles and videos are free during beta.';return;}
  const cost = cardCost(round, current.id);
  $('card-cost').textContent = round.cards.has(current.id) ? 'Card unlocked. All styles and re-exports included.' : cost ? 'New share card: 1 demo token. All styles included.' : 'First share card free. All styles included.';
}
function resetVideo() { if (videoURL) URL.revokeObjectURL(videoURL); videoURL = null; videoFile = null; $('video-ready').hidden = true; }
async function render() {
  const version = ++renderVersion; imageFile = null; updateExportButtons(); resetVideo();
  drawCard(canvas, current, theme);
  canvas.setAttribute('aria-label', `They sent: ${current.sent}. They almost sent: ${current.draft}`);
  $('canvas-description').textContent = `They sent: ${current.sent} — they almost sent: ${current.draft}`;
  $('preview-kind').textContent = round.isExample ? 'EXAMPLE' : 'THEIR DELETED DRAFT';
  updateCardCost();
  try {
    const blob = await canvasBlob(canvas); if (version !== renderVersion) return;
    imageFile = new File([blob], 'almost-sent-story.png', {type:'image/png'}); updateExportButtons();
  } catch { $('export-status').textContent = 'Could not prepare this image. Try another style.'; }
}
function selectResult(index) {
  if (index >= round.revealed) return;
  round.selected = index;
  const result = round.payload.results[index];
  current = {id:result.id, sent:round.payload.input_text, draft:result.unsent_text, lane:result.lane_display, share_url:result.share_url};
  renderResults(); render();
}
function renderResults() {
  const result = round.payload.results[round.selected];
  $('results-eyebrow').textContent = round.isExample ? 'ILLUSTRATIVE EXAMPLE' : 'THE PART THEY DELETED';
  $('timing').textContent = round.isExample ? 'Written example · not a live generation' : `Generated in ${(round.payload.latency_ms / 1000).toFixed(1)}s`;
  $('reveal-tabs').replaceChildren();
  round.payload.results.slice(0, round.revealed).forEach((item, index) => {
    const b = document.createElement('button'); b.type = 'button'; b.textContent = `${index + 1}. ${item.lane_display}`;
    b.setAttribute('aria-pressed', String(index === round.selected)); b.addEventListener('click', () => selectResult(index)); $('reveal-tabs').append(b);
  });
  const article = document.createElement('article'); article.className = 'result-card selected';
  const label = document.createElement('p'); label.className = 'lane-label'; label.textContent = `${result.lane_display.toUpperCase()} · ${round.selected + 1} OF 5`;
  const text = document.createElement('p'); text.className = 'result-text'; text.textContent = result.unsent_text;
  const actions = document.createElement('div'); actions.className = 'card-actions';
  const show = document.createElement('button'); show.type = 'button'; show.textContent = 'See share card'; show.addEventListener('click', () => $('share-studio').scrollIntoView({behavior:'smooth', block:'start'}));
  const copyButton = document.createElement('button'); copyButton.type = 'button'; copyButton.textContent = 'Copy text'; copyButton.addEventListener('click', () => copy(result.unsent_text)); actions.append(show, copyButton);
  if (result.share_url && PUBLIC_BETA) {
    const link = document.createElement('button'); link.type = 'button'; link.textContent = 'Share link'; link.title = 'Anyone with the link can view this text and draft for seven days.';
    link.addEventListener('click', () => exportAction(async (target,card) => {if(await copy(card.share_url))trackExport('link','link_copy',target,card);})); actions.append(link);
  }
  article.append(label, text, actions);$('result-grid').replaceChildren(article);
  $('draft-feedback').replaceChildren();if(BETA)mountFeedback($('draft-feedback'),round);
  const cost = revealCost(round);
  $('reveal-next').hidden = cost === null; $('reveal-next').disabled = busy;
  $('reveal-next').textContent = cost === 0 ? 'One more · free' : 'Reveal another · 1 token';
  $('reveal-note').textContent = cost === null ? 'All five drafts revealed.' : BETA ? `${5 - round.revealed} still deleted. All free during beta.` : cost === 0 ? 'One more reveal is on us.' : `${5 - round.revealed} still deleted. 1 demo token per reveal.`;
  $('locked-lanes').replaceChildren();
  if (cost !== null) {
    const p = document.createElement('p'); p.textContent = 'Still deleted:'; $('locked-lanes').append(p);
    round.payload.results.slice(round.revealed).forEach(item => { const tag = document.createElement('span'); tag.textContent = item.lane_display; $('locked-lanes').append(tag); });
  }
}
function showRound(nextRound) { round = nextRound; $('results').hidden = false; selectResult(round.selected); }
$('reveal-next').addEventListener('click', async () => {
  const target = round, cost = revealCost(target); if (busy || cost === null) return;
  if (cost && !await openTokens('reveal')) return;
  if (target !== round || busy) return;
  try { revealNext(target, wallet); if(!target.isExample)track('beta_reveal',{request_id:target.payload.request_id,position:target.revealed}); updateWallet(); selectResult(target.selected); $('result-grid').scrollIntoView({behavior:'smooth', block:'center'}); }
  catch (err) { notify(err.message); }
});
function example(key) {
  if (busy) return; const ex = examples[key]; $('text').value = ex.text; updateCount(); $('error-message').hidden = true; showRound(exampleRound(key)); $('results').focus({preventScroll:true}); $('results').scrollIntoView({behavior:'smooth',block:'start'});
}
function updateCount() { $('char-count').textContent = `${$('text').value.length} / 300`; }
$('text').addEventListener('input', updateCount);
document.querySelectorAll('[data-example]').forEach(b => b.addEventListener('click', () => example(b.dataset.example)));
$('nav-example').addEventListener('click', () => { example('friends'); $('results').scrollIntoView({behavior:'smooth', block:'start'}); });
document.querySelectorAll('[data-theme]').forEach(b => b.addEventListener('click', () => {
  theme = b.dataset.theme; document.querySelectorAll('[data-theme]').forEach(x => x.setAttribute('aria-pressed', String(x === b))); render();
}));
function setBusy(value) {
  busy = value; $('generate-button').disabled = value; $('try-again').disabled = value; $('reveal-next').disabled = value;
  $('generate-button').querySelector('span').textContent = value ? 'What did they delete…' : 'See what they almost sent';
  $('text').readOnly = value; $('generation-status').hidden = !value;
  document.querySelectorAll('[data-example],#nav-example').forEach(b => b.disabled = value); updateExportButtons();
}
async function submit(event) {
  event?.preventDefault(); if (busy) return; const text = $('text').value.trim(); if (!text) { $('text').focus(); return; }
  if (!$('adult').checked) { $('error-message').textContent = 'Confirm you’re 18+ before revealing a draft.'; $('error-message').hidden = false; $('adult').focus(); return; }
  try { localStorage.setItem('adult_shock_ok', '1'); } catch {}
  $('text').blur();
  $('consent-row').hidden = true; $('error-message').hidden = true;
  const cacheKey = JSON.stringify([text.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ')]);
  if (rounds.has(cacheKey)) { showRound(rounds.get(cacheKey)); $('results').scrollIntoView({behavior:'smooth', block:'start'}); return; }
  $('results').hidden = true; setBusy(true); $('status-copy').textContent = 'Typing something inadvisable…';
  const progress = setTimeout(() => $('status-copy').textContent = 'Still making questionable choices…', 3000);
  const progress2 = setTimeout(() => $('status-copy').textContent = 'The writer is taking a moment…', 9000);
  let outcome='error';
  request = new AbortController(); const timeout = setTimeout(() => request.abort(), 35000);
  try {
    const res = await fetch('/api/generate', {method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({text}), signal:request.signal});
    const payload = await res.json();
    if (!res.ok || payload.status === 'error') throw new Error(payload.error || 'The writing room is unavailable. Try again.');
    if (payload.status === 'sensitive' || payload.status === 'blocked') outcome='blocked';
    if (payload.status === 'sensitive' || payload.status === 'blocked') throw new Error(payload.status === 'sensitive' ? 'This sounds serious, so we’re leaving comedy out of it. Check in with someone you trust. If someone is in immediate danger, contact local emergency services.' : 'This text is outside the room’s boundaries. Try an everyday social situation.');
    if (payload.status !== 'success') throw new Error('The room returned an incomplete round. Please try again.');
    const nextRound = createRound(payload,false,BETA); rounds.set(cacheKey, nextRound); showRound(nextRound); track('beta_round',{outcome:'success',request_id:payload.request_id});
    $('results').focus({preventScroll:true}); $('results').scrollIntoView({behavior:'smooth', block:'start'});
  } catch (err) { track('beta_round',{outcome:err.name==='AbortError'?'timeout':outcome}); $('error-message').textContent = err.name === 'AbortError' ? 'That took too long. Please try again.' : err.message; $('error-message').hidden = false; }
  finally { clearTimeout(timeout); clearTimeout(progress); clearTimeout(progress2); setBusy(false); request = null; }
}
$('generator').addEventListener('submit', submit);
$('try-again').addEventListener('click', () => { $('text').focus(); $('text').select(); $('generator').scrollIntoView({behavior:'smooth', block:'center'}); });
async function authorizeCard(target, card) {
  if (cardCost(target, card.id) && !await openTokens('card')) return false;
  if (target !== round || current.id !== card.id || busy) return false;
  unlockCard(target, wallet, card.id); updateWallet(); updateCardCost(); return true;
}
async function exportAction(action) {
  if (exportBusy || busy) return; exportBusy = true; updateExportButtons(); const target = round, card = {...current};
  try { if (await authorizeCard(target, card)) await action(target,card); }
  catch (err) { if (err.name !== 'AbortError') notify(err.message || 'Could not export this card. Try again.'); }
  finally { exportBusy = false; updateExportButtons(); }
}
$('save-image').addEventListener('click', () => { const file = imageFile; if (file) exportAction((target,card) => { download(file, file.name); trackExport('image','download_started',target,card); notify('Saved. This card stays unlocked.'); }); });
$('share-image').addEventListener('click', () => {
  const file = imageFile; if (!file) return;
  exportAction(async (target,card) => {
    try { if (navigator.canShare?.({files:[file]})) {await navigator.share({files:[file], title:'Almost Sent'});trackExport('image','share_completed',target,card);} else { download(file, file.name); trackExport('image','download_started',target,card); notify('Image saved. Upload it to your story.'); } }
    catch (err) { if (err.name !== 'AbortError') { download(file, file.name); trackExport('image','download_started',target,card); notify('Sharing wasn’t available, so the image was saved.'); } }
  });
});
$('export-video').addEventListener('click', async () => {
  if (exportBusy || busy) return; exportBusy = true; updateExportButtons();
  $('export-status').textContent = 'Preparing the 4-second video…'; const card = {...current}, selectedTheme = theme, version = renderVersion, target = round;
  try {
    const blob = await recordVideo(card, selectedTheme, p => { $('export-status').textContent = `Rendering the video… ${Math.round(p * 100)}%`; });
    if (version !== renderVersion || target !== round) { $('export-status').textContent = 'The draft changed. Export the current card when you’re ready.'; return; }
    if (!await authorizeCard(target, card)) { $('export-status').textContent = 'Export canceled. No tokens used.'; return; }
    resetVideo(); const ext = blob.type.includes('mp4') ? 'mp4' : 'webm'; videoFile = new File([blob], `almost-sent.${ext}`, {type:blob.type}); videoURL = URL.createObjectURL(blob);
    $('video-download').href = videoURL; $('video-download').download = videoFile.name; $('video-download').textContent = `Download ${ext.toUpperCase()}`; $('video-ready').hidden = false;
    $('share-video').hidden = !navigator.canShare?.({files:[videoFile]}); $('export-status').textContent = ext === 'mp4' ? 'Video ready. Re-exports are included.' : 'Video ready as WebM. This card’s image export is included too.';
  } catch (err) { $('export-status').textContent = err.message; }
  finally { exportBusy = false; updateExportButtons(); }
});
$('video-download').addEventListener('click',()=>{if(videoFile)trackExport('video','download_started');});
$('share-video').addEventListener('click', async () => { if (!videoFile) return; const target=round,card={...current}; try { await navigator.share({files:[videoFile], title:'Almost Sent'}); trackExport('video','share_completed',target,card); } catch (err) { if (err.name !== 'AbortError') notify('Use Download video to save it instead.'); } });
window.addEventListener('pagehide', () => { request?.abort(); if (videoURL) URL.revokeObjectURL(videoURL); });
updateWallet(); selectResult(0); track('beta_visit',{surface:'app'});
