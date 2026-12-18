export const IMPACTS = ['Nothing', 'Mild', 'Nasty', 'WTF', 'Jaw-drop'];
export const SHARES = ['yes', 'no', 'unsure'];
export const FLAGS = ['Too tame', 'Too long', 'Wrong speaker', 'Doesn’t fit the text', 'Random / confusing', 'Extra ending ruins it'];
export const REACTIONS = ['Shock', 'Disgust', 'Embarrassment', 'Insult', 'Laugh'];
export function leadFor(row) { return row.response?.status === 'success' ? row.response.results?.[0] || null : null; }
export function blankRating() { return {impact:null,share:null,flags:[],reactions:[],notes:'',updated_at:null}; }
export function cleanRating(value) {
  if (!value || typeof value !== 'object') return blankRating();
  return {
    impact:Number.isInteger(value.impact) && value.impact >= 0 && value.impact <= 4 ? value.impact : null,
    share:SHARES.includes(value.share) ? value.share : null,
    flags:Array.isArray(value.flags) ? [...new Set(value.flags.filter(f => FLAGS.includes(f)))] : [],
    reactions:Array.isArray(value.reactions) ? [...new Set(value.reactions.filter(r => REACTIONS.includes(r)))] : [],
    notes:typeof value.notes === 'string' ? value.notes.slice(0,2000) : '',
    updated_at:typeof value.updated_at === 'string' ? value.updated_at : null
  };
}
export function isComplete(row, rating) { return Boolean(leadFor(row) && Number.isInteger(rating?.impact) && rating.impact >= 0 && rating.impact <= 4 && SHARES.includes(rating?.share)); }
export function exportReview(batch, ratings, now = new Date().toISOString()) {
  return {
    schema_version:1,batch_id:batch.batch_id,created_at:batch.created_at,code_commit:batch.code_commit,
    method:batch.method,exported_at:now,baseline_batch_id:batch.baseline_batch_id || null,calibration_case_ids:batch.calibration_case_ids || [],
    rows:batch.rows.map(row => {
      const lead=leadFor(row),rating=cleanRating(ratings[row.id]);
      return {
        case_id:row.id,original_text:row.text,context:row.context_hint,
        generation_status:row.response?.status || 'error',generation_error:row.response?.code || null,
        engine_version:row.response?.engine_version || batch.engine_version,
        model:row.response?.models?.generate || null,request_id:row.response?.request_id || null,
        lead_id:lead?.id || null,lead_lane:lead?.lane || null,lead_text:lead?.unsent_text || null,
        complete:isComplete(row,rating),rating,
        candidates:row.response?.results || []
      };
    })
  };
}
function csvCell(value) {
  let text=value == null ? '' : String(value);
  // CSV can be opened in a spreadsheet; never let notes or drafts become formulas.
  if (/^[\s]*[=+\-@]/.test(text) || /^[\t\r\n]/.test(text)) text="'"+text;
  return `"${text.replaceAll('"','""')}"`;
}
export function reviewCSV(report) {
  const header=['batch_id','case_id','original_text','lead_text','lead_lane','engine_version','model','request_id','generation_status','generation_error','impact_0_to_4','would_share','reactions','flags','notes','complete','updated_at'];
  const rows=report.rows.map(r => [report.batch_id,r.case_id,r.original_text,r.lead_text,r.lead_lane,r.engine_version,r.model,r.request_id,r.generation_status,r.generation_error,r.rating.impact,r.rating.share,r.rating.reactions.join('; '),r.rating.flags.join('; '),r.rating.notes,r.complete,r.rating.updated_at]);
  return [header,...rows].map(row=>row.map(csvCell).join(',')).join('\r\n')+'\r\n';
}
export function reviewText(report) {
  const rated=report.rows.filter(r=>r.rating.updated_at);
  if (!rated.length) return 'No ratings entered yet.';
  return `${report.batch_id}\n\n`+rated.map(r=>`${r.case_id}: ${r.rating.impact ?? 'unrated'}/4 | share: ${r.rating.share ?? 'unrated'}\nthey sent: ${r.original_text}\nthey almost sent: ${r.lead_text ?? '[no result]'}${r.rating.flags.length?'\nflags: '+r.rating.flags.join(', '):''}${r.rating.reactions.length?'\nreaction: '+r.rating.reactions.join(', '):''}${r.rating.notes?'\nnotes: '+r.rating.notes:''}`).join('\n\n');
}
