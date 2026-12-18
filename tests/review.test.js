const {test} = require('node:test');
const assert = require('node:assert/strict');
const {readFile} = require('node:fs/promises');
const batch = {
  batch_id:'test-batch',created_at:'2026-12-18T00:00:00Z',code_commit:'abc123',engine_version:'test-engine',method:'One request, no rerolls.',
  rows:[
    {id:'text-01',text:'Are you coming?',context_hint:'friend',response:{status:'success',request_id:'req-1',models:{generate:'test-model'},results:[{id:'draft_1',lane:'shock',unsent_text:'The exact first result.'},{id:'draft_2',lane:'gross',unsent_text:'An alternative.'}]}},
    {id:'text-02',text:'We need to talk.',context_hint:'dating',response:{status:'error',code:'perspective_failed'}}
  ]
};

test('review preserves first output and alternatives, including failed requests', async () => {
  const {leadFor,exportReview}=await import('../review/model.mjs');
  const report=exportReview(batch,{},'fixed-time');
  assert.equal(leadFor(batch.rows[0]).unsent_text,'The exact first result.');
  assert.equal(report.rows[0].lead_text,'The exact first result.');
  assert.deepEqual(report.rows[0].candidates,batch.rows[0].response.results);
  assert.equal(report.rows[0].original_text,batch.rows[0].text);
  assert.equal(report.rows[0].model,'test-model');
  assert.equal(report.rows[0].engine_version,'test-engine');
  assert.equal(report.rows[0].request_id,'req-1');
  assert.equal(report.code_commit,'abc123');
  assert.equal(report.exported_at,'fixed-time');
  assert.equal(report.rows[1].generation_error,'perspective_failed');
  assert.equal(report.rows[1].lead_text,null);
  assert.equal(report.rows[1].complete,false);
});

test('zero is a real impact rating; missing choices and failed drafts remain incomplete', async () => {
  const {blankRating,isComplete,exportReview}=await import('../review/model.mjs');
  assert.equal(blankRating().impact,null);
  assert.equal(isComplete(batch.rows[0],{impact:0}),false);
  assert.equal(isComplete(batch.rows[0],{impact:0,share:'no'}),true);
  assert.equal(isComplete(batch.rows[1],{impact:4,share:'yes'}),false);
  const report=exportReview(batch,{'text-01':{impact:0,share:'no',notes:'Cut the ending.',updated_at:'now'}});
  assert.equal(report.rows[0].rating.impact,0);
  assert.equal(report.rows[0].complete,true);
  assert.equal(report.rows[0].rating.notes,'Cut the ending.');
  assert.equal(report.rows[1].rating.impact,null);
});

test('stored ratings are sanitized without inventing owner choices', async () => {
  const {cleanRating,blankRating}=await import('../review/model.mjs');
  assert.deepEqual(cleanRating(null),blankRating());
  const rating=cleanRating({impact:'4',share:'probably',flags:['Too long','unknown','Too long'],reactions:['Shock','unknown'],notes:123});
  assert.equal(rating.impact,null);assert.equal(rating.share,null);
  assert.deepEqual(rating.flags,['Too long']);assert.deepEqual(rating.reactions,['Shock']);assert.equal(rating.notes,'');
  assert.equal(cleanRating({notes:'x'.repeat(3000)}).notes.length,2000);
});

test('CSV escapes quotes and formula-like cells while JSON keeps exact edits', async () => {
  const {exportReview,reviewCSV,reviewText}=await import('../review/model.mjs');
  const note='=SUM(1,2)\n"cut this"';
  const report=exportReview(batch,{'text-01':{impact:2,share:'unsure',notes:note,updated_at:'now'}});
  const csv=reviewCSV(report);
  assert.ok(csv.includes('"\'=SUM(1,2)\n""cut this"""'));
  assert.equal(report.rows[0].rating.notes,note);
  assert.ok(csv.endsWith('\r\n'));
  const copy=reviewText(report);
  assert.ok(copy.includes('text-01: 2/4 | share: unsure'));
  assert.ok(copy.includes('they sent: Are you coming?'));
  assert.ok(copy.includes('they almost sent: The exact first result.'));
  assert.ok(!copy.includes('text-02'));
  assert.equal(reviewText(exportReview(batch,{})),'No ratings entered yet.');
});

test('recorded batch keeps all 25 ordered inputs and exact first candidates', async () => {
  const recorded=JSON.parse(await readFile('bake/shock-rating-batch.json','utf8'));
  const inputs=JSON.parse(await readFile('bake/shock-rating-inputs.json','utf8'));
  assert.equal(recorded.rows.length,25);
  assert.equal(new Set(recorded.rows.map(row=>row.id)).size,25);
  assert.deepEqual(recorded.rows.map(({id,text,context_hint})=>({id,text,context_hint})),inputs);
  assert.ok(recorded.rows.every(row=>row.response?.status));
  for(const row of recorded.rows.filter(row=>row.response.status==='success')){
    assert.equal(row.response.results.length,5);
    assert.equal(row.response.perspective_contract,'original_sender_before_sent_message_v1');
    assert.ok(row.response.results.every(d=>d.speaker_role==='original_sender'&&d.perspective_checked));
  }
});

test('owner feedback retains exact baseline results and does not invent a score for a flag-only case', async () => {
  const baseline=JSON.parse(await readFile('bake/archive/shock-2026-12-18-01.json','utf8'));
  const feedback=JSON.parse(await readFile('bake/owner-feedback/shock-2026-12-18-01.json','utf8'));
  assert.equal(feedback.batch_id,baseline.batch_id);
  assert.equal(feedback.rows.length,baseline.rows.length);
  for(let i=0;i<baseline.rows.length;i++){
    assert.equal(feedback.rows[i].case_id,baseline.rows[i].id);
    assert.equal(feedback.rows[i].original_text,baseline.rows[i].text);
    assert.equal(feedback.rows[i].lead_text,baseline.rows[i].response.results[0].unsent_text);
  }
  assert.equal(feedback.rows.filter(row=>row.complete).length,24);
  assert.deepEqual(feedback.rows.filter(row=>row.rating.share==='yes').map(row=>row.case_id),['text-07','text-23']);
  assert.equal(feedback.rows[2].rating.impact,null);
  assert.equal(feedback.rows[2].rating.share,null);
  assert.deepEqual(feedback.rows[2].rating.flags,['Wrong speaker']);
});
