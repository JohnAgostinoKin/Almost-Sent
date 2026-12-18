const ratings=new Map();
let deviceId;
function reviewerId(){
  if(deviceId)return deviceId;
  try{const saved=localStorage.getItem('almostsent_tester_id');if(/^[a-f0-9-]{36}$/i.test(saved||''))deviceId=saved;}catch{}
  if(!deviceId){deviceId=crypto.randomUUID();try{localStorage.setItem('almostsent_tester_id',deviceId);}catch{}}
  return deviceId;
}
export function mountFeedback(container,round){
  const draft=round.payload.results[round.selected];
  if(round.isExample||!draft.feedback_token)return;
  const key=`${round.payload.request_id}:${draft.id}`;
  if(!ratings.has(key))ratings.set(key,{impact:'',share:'',flags:[],notes:'',pending:false,sent:false,error:''});
  const state=ratings.get(key),form=document.createElement('form');form.className='tester-feedback';
  form.innerHTML=`<h3>Would you show someone this?</h3>
    <fieldset class="feedback-fields"><legend class="sr-only">Rate this deleted draft</legend>
      <div class="feedback-row"><label>Impact<select name="impact" required><option value="">Choose one</option><option value="0">Nothing</option><option value="1">Mild</option><option value="2">Nasty</option><option value="3">WTF</option><option value="4">Jaw-drop</option></select></label>
      <label>Would you share it?<select name="share" required><option value="">Choose one</option><option value="yes">Yes</option><option value="no">No</option><option value="unsure">Unsure</option></select></label></div>
      <fieldset class="feedback-flags"><legend>What missed? <span>Optional</span></legend><label><input type="checkbox" name="flags" value="too_tame">Too tame</label><label><input type="checkbox" name="flags" value="too_long">Too long</label><label><input type="checkbox" name="flags" value="wrong_speaker">Wrong speaker</label><label><input type="checkbox" name="flags" value="does_not_fit">Doesn’t fit</label><label><input type="checkbox" name="flags" value="extra_ending">Extra ending</label></fieldset>
      <label class="feedback-notes">Your edit or note <span>Optional</span><textarea name="notes" maxlength="400" rows="2" placeholder="Be brutally honest. Leave private details out."></textarea></label>
      <p class="feedback-disclosure">Send shares this text, draft, rating and note with the Almost Sent team. No name or email needed.</p>
      <button type="submit" class="secondary">Send feedback</button>
    </fieldset><p class="feedback-status" role="status" aria-live="polite"></p>`;
  const fields=form.querySelector('.feedback-fields'),status=form.querySelector('.feedback-status'),button=form.querySelector('button');
  form.elements.impact.value=state.impact;form.elements.share.value=state.share;form.elements.notes.value=state.notes;
  form.querySelectorAll('[name="flags"]').forEach(input=>{input.checked=state.flags.includes(input.value);});
  function update(){fields.disabled=state.pending||state.sent;button.textContent=state.sent?'Feedback sent':state.pending?'Sending…':'Send feedback';status.textContent=state.sent?'Received. Thank you—no download needed.':state.error;}
  function remember(){state.impact=form.elements.impact.value;state.share=form.elements.share.value;state.notes=form.elements.notes.value;state.flags=[...form.querySelectorAll('[name="flags"]:checked')].map(x=>x.value);}
  form.addEventListener('input',remember);form.addEventListener('change',remember);
  form.addEventListener('submit',async event=>{
    event.preventDefault();if(state.pending||state.sent)return;remember();if(state.impact===''||!state.share)return;
    state.pending=true;state.error='';update();
    try{
      const response=await fetch('/api/feedback',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token:draft.feedback_token,device_id:reviewerId(),impact:Number(state.impact),share:state.share,flags:state.flags,notes:state.notes}),signal:AbortSignal.timeout(12000)});
      const result=await response.json();if(!response.ok||result.ok!==true)throw Error(result.error||'Feedback wasn’t confirmed. Please try again.');
      state.sent=true;
    }catch(err){state.error=err.name==='TimeoutError'?'Feedback wasn’t confirmed. Your choices are still here—try Send feedback again.':err.message;}
    finally{state.pending=false;update();}
  });
  update();container.append(form);
}
