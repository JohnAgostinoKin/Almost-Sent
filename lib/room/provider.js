class RoomError extends Error {
  constructor(code, status = 503) { super(code); this.code = code; this.status = status; }
}
function parseJSON(content) {
  if (typeof content !== 'string') throw new RoomError('invalid_model_response');
  const cleaned = content.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try { return JSON.parse(cleaned); } catch { throw new RoomError('invalid_model_response'); }
}
async function callJSON({ stage, model, system, data, key, signal, maxTokens = 1400, temperature = 0.7, fetchImpl = fetch }) {
  const body = {
    model, messages: [{ role: 'system', content: system }, { role: 'user', content: JSON.stringify(data) }],
    max_tokens: maxTokens, response_format: { type: 'json_object' },
    provider: { require_parameters: true, data_collection: 'deny' }
  };
  if (!/^anthropic\/claude-(?:sonnet|haiku)-5/.test(model)) body.temperature = temperature;
  if (/^google\/gemini-3/.test(model)) body.reasoning = { effort: 'minimal', exclude: true };
  let response;
  try {
    response = await fetchImpl(`${(process.env.LLM_BASE_URL || 'https://openrouter.ai/api/v1').replace(/\/+$/, '')}/chat/completions`, {
      method: 'POST', signal, headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json', 'HTTP-Referer': 'https://almostsent.app', 'X-Title': 'Almost Sent comedy room' }, body: JSON.stringify(body)
    });
  } catch { throw new RoomError(signal?.aborted ? 'pipeline_timeout' : 'provider_unavailable'); }
  if (!response.ok) throw new RoomError(response.status === 402 ? 'provider_credits' : 'provider_unavailable');
  let payload;
  try { payload = await response.json(); } catch { throw new RoomError('invalid_model_response'); }
  const message = payload.choices?.[0]?.message;
  // Never display or parse a provider's private reasoning as a draft.
  const content = Array.isArray(message?.content) ? message.content.filter(p => p.type === 'text').map(p => p.text).join('') : message?.content;
  try {return { value: parseJSON(content), model: payload.model || model, provider: payload.provider || null, stage };}
  catch(err){if(err instanceof RoomError)err.finish_reason=payload.choices?.[0]?.finish_reason;throw err;}
}
module.exports = { RoomError, parseJSON, callJSON };
