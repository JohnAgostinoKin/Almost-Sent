import {IMPACTS, SHARES, FLAGS, REACTIONS, leadFor, cleanRating, isComplete, exportReview, reviewCSV, reviewText} from './model.mjs';

const $ = id => document.getElementById(id);
let batch, ratings = {}, current = 0, storageKey, storageAvailable = true;
const groups = [
  ['impact-options', 'impact', IMPACTS, 'radio'],
  ['share-options', 'share', SHARES, 'radio'],
  ['reaction-options', 'reactions', REACTIONS, 'checkbox'],
  ['flag-options', 'flags', FLAGS, 'checkbox']
];

function save(message = 'Saved in this browser. Export whenever you’re ready.') {
  try {
    localStorage.setItem(storageKey, JSON.stringify({current, ratings}));
    storageAvailable = true;
  } catch { storageAvailable = false; }
  $('save-status').textContent = storageAvailable ? message : 'Browser storage is unavailable. Export before closing this page to keep your ratings.';
}

function updateProgress() {
  const successes = batch.rows.filter(leadFor).length;
  const complete = batch.rows.filter(row => isComplete(row, ratings[row.id])).length;
  const failures = batch.rows.length - successes;
  $('rated-count').textContent = `${complete} / ${successes} rated${failures ? ` · ${failures} failed requests` : ''}`;
  $('progress').max = successes || 1;
  $('progress').value = complete;
  [...$('case-select').options].forEach((option, index) => {
    const row = batch.rows[index];
    option.textContent = `${String(index + 1).padStart(2, '0')} · ${row.text}${!leadFor(row) ? ' · failed' : isComplete(row, ratings[row.id]) ? ' ✓' : ''}`;
  });
}

function changeRating(field, value) {
  const row = batch.rows[current];
  if (!leadFor(row)) return;
  ratings[row.id] = cleanRating({...ratings[row.id], [field]: value, updated_at: new Date().toISOString()});
  updateProgress();
  save();
}

function render(focus = false) {
  const row = batch.rows[current], lead = leadFor(row), rating = cleanRating(ratings[row.id]);
  $('case-count').textContent = `TEXT ${String(current + 1).padStart(2, '0')} / ${batch.rows.length}`;
  $('case-select').value = String(current);
  $('sent-text').textContent = row.text;
  $('draft-text').textContent = lead?.unsent_text || '';
  $('draft-text').hidden = !lead;
  $('failed-result').hidden = Boolean(lead);
  $('failed-result').textContent = lead ? '' : `No result returned (${row.response?.code || row.response?.status || 'unknown error'}). This request has been kept in the batch, without a reroll.`;
  $('rating-controls').hidden = !lead;
  $('calibration-note').hidden = !batch.calibration_case_ids?.includes(row.id);
  for (const [id, field, , type] of groups) {
    for (const input of $(id).querySelectorAll('input')) {
      input.checked = type === 'checkbox' ? rating[field].includes(input.value) : field === 'impact' ? rating.impact === Number(input.value) : rating[field] === input.value;
    }
  }
  $('notes').value = rating.notes;
  $('previous').disabled = current === 0;
  $('next').textContent = current === batch.rows.length - 1 ? 'Review progress ↓' : 'Next →';
  updateProgress();
  if (focus) $('draft-card').focus({preventScroll: false});
}

function move(index) {
  current = Math.max(0, Math.min(batch.rows.length - 1, index));
  save();
  render(true);
}

function download(content, extension, type) {
  const url = URL.createObjectURL(new Blob([content], {type}));
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `${batch.batch_id}-ratings.${extension}`;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  save('Export downloaded. Send it back in chat whenever you’re ready.');
}

async function start() {
  const requestedBatch = new URLSearchParams(location.search).get('batch');
  const selectedBatch = ['baseline', 'round2'].includes(requestedBatch) ? requestedBatch : 'current';
  $('batch-select').value = selectedBatch;
  $('batch-select').addEventListener('change', () => {
    const destination = new URL(location.href);
    destination.searchParams.set('batch', $('batch-select').value);
    location.assign(destination.href);
  });
  const response = await fetch(selectedBatch === 'baseline' ? './baseline.json' : selectedBatch === 'round2' ? './round2.json' : './batch.json', {cache: 'no-store'});
  if (!response.ok) throw new Error('Batch not available');
  batch = await response.json();
  if (!batch.batch_id || !Array.isArray(batch.rows) || !batch.rows.length || batch.rows.some(row => !row.id || typeof row.text !== 'string')) throw new Error('Invalid batch');
  $('batch-intro').textContent = selectedBatch === 'baseline' ? 'Round 1: the original 25 results. Your saved ratings are kept here.' : selectedBatch === 'round2' ? 'Round 2: shorter reveals, before restoring the vulgar voice. Your saved ratings are kept here.' : 'Round 3: short, vulgar, gross and raunchy. The same 25 texts, with fresh first results. No picked favorites or rerolls.';
  storageKey = `almost-sent-review:${batch.batch_id}:${batch.code_commit}`;
  try {
    const stored = JSON.parse(localStorage.getItem(storageKey) || 'null');
    if (stored && typeof stored === 'object') {
      for (const row of batch.rows) ratings[row.id] = cleanRating(stored.ratings?.[row.id]);
      if (Number.isInteger(stored.current)) current = Math.max(0, Math.min(batch.rows.length - 1, stored.current));
    }
  } catch { $('save-status').textContent = 'Could not restore saved ratings. You can still rate and export this batch.'; }
  for (const [id, field, values, type] of groups) {
    values.forEach((value, index) => {
      const label = document.createElement('label'), input = document.createElement('input'), caption = document.createElement('span');
      input.type = type;
      input.name = field;
      input.value = field === 'impact' ? String(index) : value;
      caption.textContent = field === 'share' ? value[0].toUpperCase() + value.slice(1) : value;
      input.addEventListener('change', () => {
        const next = type === 'checkbox' ? [...$(id).querySelectorAll('input:checked')].map(item => item.value) : field === 'impact' ? Number(input.value) : input.value;
        changeRating(field, next);
      });
      label.append(input, caption);
      $(id).append(label);
    });
  }
  batch.rows.forEach((row, index) => {
    const option = document.createElement('option');
    option.value = String(index);
    $('case-select').append(option);
  });
  $('case-select').addEventListener('change', () => move(Number($('case-select').value)));
  $('notes').addEventListener('input', () => changeRating('notes', $('notes').value));
  $('clear-rating').addEventListener('click', () => {
    delete ratings[batch.rows[current].id];
    save('This rating was cleared.');
    render();
  });
  $('previous').addEventListener('click', () => move(current - 1));
  $('next').addEventListener('click', () => {
    if (current < batch.rows.length - 1) move(current + 1);
    else {
      const missing = batch.rows.findIndex(row => leadFor(row) && !isComplete(row, ratings[row.id]));
      $('save-status').textContent = missing === -1 ? 'All available results are rated. Export below to send them back.' : `You can export now, or use “Jump to a text” to continue. Text ${missing + 1} is the first unfinished rating.`;
      $('export-title').scrollIntoView({behavior: 'smooth', block: 'center'});
      $('export-json').focus({preventScroll: true});
    }
  });
  $('export-json').addEventListener('click', () => download(JSON.stringify(exportReview(batch, ratings), null, 2) + '\n', 'json', 'application/json'));
  $('export-csv').addEventListener('click', () => download(reviewCSV(exportReview(batch, ratings)), 'csv', 'text/csv;charset=utf-8'));
  $('copy-ratings').addEventListener('click', async () => {
    const text = reviewText(exportReview(batch, ratings));
    try {
      await navigator.clipboard.writeText(text);
      $('copy-fallback').hidden = true;
      $('save-status').textContent = 'Ratings copied. Paste them into chat.';
    } catch {
      $('copy-fallback').hidden = false;
      $('copy-fallback').value = text;
      $('copy-fallback').focus();
      $('copy-fallback').select();
      $('save-status').textContent = 'Select and copy the text below, then paste it into chat.';
    }
  });
  const models = [...new Set(batch.rows.map(row => row.response?.models?.generate).filter(Boolean))].join(', ');
  $('batch-info').textContent = `${batch.batch_id} · ${batch.engine_version} · ${models || 'model not returned'} · commit ${batch.code_commit?.slice(0, 7) || 'unknown'}. ${batch.method}`;
  $('load-status').hidden = true;
  $('review').hidden = false;
  render();
  if (!$('save-status').textContent) $('save-status').textContent = 'Choose an impact and share rating. Your choices save in this browser.';
}

start().catch(() => {
  $('load-status').textContent = 'The review batch could not be loaded. Refresh this page to try again.';
});
