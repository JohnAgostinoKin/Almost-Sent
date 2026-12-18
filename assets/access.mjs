// Preview-only UX accounting. Never use this browser state as a paid entitlement.
export const INITIAL_DEMO_TOKENS = 5;
export function createRound(payload, isExample = false, testing = false) {
  if (!Array.isArray(payload.results) || payload.results.length !== 5 || new Set(payload.results.map(r => r.lane)).size !== 5) throw new Error('The room returned an incomplete round. Please try again.');
  if (!isExample && (payload.perspective_contract !== 'original_sender_before_sent_message_v1' || payload.results.some(r => r.speaker_role !== 'original_sender' || r.perspective_checked !== true))) throw new Error('These drafts need a fresh sender check. Generate this text again.');
  return {payload, isExample, testing, revealed:1, selected:0, cards:new Set()};
}
export function revealCost(round) { return round.revealed >= round.payload.results.length ? null : round.testing || round.revealed < 2 ? 0 : 1; }
export function cardCost(round, draftId) {
  if (!round.payload.results.slice(0, round.revealed).some(r => r.id === draftId)) throw new Error('Reveal this draft first.');
  return round.testing || round.cards.has(draftId) || round.cards.size === 0 ? 0 : 1;
}
function debit(wallet, cost) {
  if (!Number.isInteger(wallet.balance) || wallet.balance < cost) throw new Error('Add free demo tokens to keep testing.');
  wallet.balance -= cost;
}
export function revealNext(round, wallet) {
  const cost = revealCost(round);
  if (cost === null) return false;
  debit(wallet, cost);
  round.selected = round.revealed++;
  return true;
}
export function unlockCard(round, wallet, draftId) {
  const cost = cardCost(round, draftId);
  debit(wallet, cost);
  round.cards.add(draftId);
  return cost;
}
