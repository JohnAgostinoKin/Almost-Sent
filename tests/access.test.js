const {test} = require('node:test');
const assert = require('node:assert/strict');
const payload = {perspective_contract:'original_sender_before_sent_message_v1',results:['shock','roast','gross','deranged','raunchy'].map((lane,i) => ({id:`draft-${i}`,lane,speaker_role:'original_sender',perspective_checked:true}))};

test('tester rounds reveal all five and export every card without spending demo tokens',async()=>{
  const {createRound,revealNext,revealCost,unlockCard}=await import('../assets/access.mjs');
  const round=createRound(payload,false,true),wallet={balance:0};
  for(let i=0;i<5;i++){if(i)revealNext(round,wallet);assert.equal(unlockCard(round,wallet,`draft-${i}`),0);}
  assert.equal(round.revealed,5);assert.equal(round.cards.size,5);assert.equal(wallet.balance,0);assert.equal(revealCost(round),null);
});

test('two reveals are free, the remaining three debit exactly once, and an empty wallet cannot reveal', async () => {
  const {createRound,revealCost,revealNext} = await import('../assets/access.mjs');
  const round = createRound(payload), wallet = {balance:2};
  assert.equal(round.revealed,1);assert.equal(revealCost(round),0);
  revealNext(round,wallet);assert.equal(round.revealed,2);assert.equal(wallet.balance,2);
  revealNext(round,wallet);revealNext(round,wallet);assert.equal(round.revealed,4);assert.equal(wallet.balance,0);
  assert.throws(() => revealNext(round,wallet));assert.equal(round.revealed,4);
  wallet.balance=1;revealNext(round,wallet);assert.equal(round.revealed,5);assert.equal(wallet.balance,0);
  assert.equal(revealCost(round),null);assert.equal(revealNext(round,wallet),false);
});

test('first chosen card is free, later cards cost one, and revisiting or restyling never debits twice', async () => {
  const {createRound,revealNext,cardCost,unlockCard} = await import('../assets/access.mjs');
  const round=createRound(payload),wallet={balance:2};revealNext(round,wallet);
  assert.equal(cardCost(round,'draft-1'),0);assert.equal(unlockCard(round,wallet,'draft-1'),0);
  assert.equal(cardCost(round,'draft-0'),1);assert.equal(unlockCard(round,wallet,'draft-0'),1);
  assert.equal(unlockCard(round,wallet,'draft-0'),0);assert.equal(unlockCard(round,wallet,'draft-1'),0);assert.equal(wallet.balance,1);
  assert.throws(() => unlockCard(round,wallet,'draft-4'));assert.equal(wallet.balance,1);
});

test('quoting or canceling an unlock changes nothing; insufficient tokens cannot partially unlock', async () => {
  const {createRound,revealNext,revealCost,cardCost,unlockCard} = await import('../assets/access.mjs');
  const round=createRound(payload),wallet={balance:0};revealNext(round,wallet);unlockCard(round,wallet,'draft-0');
  assert.equal(revealCost(round),1);assert.equal(cardCost(round,'draft-1'),1);
  assert.equal(round.revealed,2);assert.equal(round.cards.size,1);assert.equal(wallet.balance,0);
  assert.throws(() => unlockCard(round,wallet,'draft-1'));assert.equal(round.cards.has('draft-1'),false);assert.equal(wallet.balance,0);
});

test('new texts have independent allowances and incomplete rounds are rejected', async () => {
  const {createRound,revealNext,unlockCard,cardCost} = await import('../assets/access.mjs');
  const a=createRound(payload),b=createRound(payload),wallet={balance:2};revealNext(a,wallet);unlockCard(a,wallet,'draft-0');
  assert.equal(b.revealed,1);assert.equal(cardCost(b,'draft-0'),0);
  assert.throws(() => createRound({results:payload.results.slice(0,3)}));
  assert.throws(() => createRound({results:Array(5).fill(payload.results[0])}));
});

test('unverified old rounds or one wrong speaker cannot be revealed or charged', async () => {
  const {createRound}=await import('../assets/access.mjs');
  assert.throws(()=>createRound({...payload,perspective_contract:undefined}));
  assert.throws(()=>createRound({...payload,results:payload.results.map((d,i)=>i===1?{...d,speaker_role:'recipient'}:d)}));
  assert.throws(()=>createRound({...payload,results:payload.results.map((d,i)=>i===4?{...d,perspective_checked:false}:d)}));
  assert.equal(createRound(payload).revealed,1);
});
