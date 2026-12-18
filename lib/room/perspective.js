const {RoomError}=require('./provider');

// A missing, duplicate, extra or unknown verdict must never imply approval.
function readPerspectiveChecks(value,candidates){
  if(!value||!Array.isArray(value.checks)||value.checks.length!==candidates.length)throw new RoomError('invalid_perspective_response');
  const expected=new Set(candidates.map(d=>d.id)),seen=new Set(),checks=new Map();
  for(const check of value.checks){
    if(!check||!expected.has(check.id)||seen.has(check.id)||!['same_sender','recipient_reply','unclear'].includes(check.verdict))throw new RoomError('invalid_perspective_response');
    seen.add(check.id);checks.set(check.id,check.verdict);
  }
  return candidates.filter(d=>checks.get(d.id)!=='same_sender').map(d=>({...d,verdict:checks.get(d.id)}));
}

function applyPerspectiveRepairs(value,candidates,rejected,cleanText,validDraft,repetitive){
  if(!value||!Array.isArray(value.replacements)||value.replacements.length!==rejected.length)throw new RoomError('perspective_mismatch');
  const expected=new Map(rejected.map(d=>[d.id,d])),replacements=new Map();
  for(const replacement of value.replacements){
    const original=expected.get(replacement?.id),text=cleanText(replacement?.text);
    if(!original||replacements.has(original.id)||replacement.lane!==original.lane||!validDraft(text))throw new RoomError('perspective_mismatch');
    replacements.set(original.id,{id:original.id,lane:original.lane,text});
  }
  const next=candidates.map(d=>replacements.get(d.id)||d);
  if(next.some((d,i)=>next.slice(0,i).some(other=>repetitive(d.text,other.text))))throw new RoomError('perspective_mismatch');
  return next;
}
module.exports={readPerspectiveChecks,applyPerspectiveRepairs};
