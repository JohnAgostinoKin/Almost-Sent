const { verifyCard } = require('../lib/room/share');
module.exports = async function(req,res) {
  const card = verifyCard(req.query?.token);
  if (!card) return res.status(404).send('Card unavailable');
  const { ImageResponse } = await import('@vercel/og');
  const h = (type,style,children) => ({type,props:{style,children}});
  const image = new ImageResponse(h('div',{display:'flex',position:'relative',width:1200,height:630,background:'#121311',color:'#f4f3ed',fontFamily:'sans-serif'},[
    h('div',{display:'flex',flexDirection:'column',position:'absolute',top:48,left:64,width:1072},[
      h('div',{display:'flex',justifyContent:'space-between',fontSize:26,color:'#aaa9a3'},[h('span',{},'almost sent. 18+'),h('span',{},card.lane)]),
      h('div',{display:'flex',marginTop:26,fontSize:23,color:'#aaa9a3'},'THE TEXT THEY SENT'),
      h('div',{display:'flex',fontSize:card.sent.length>150?26:34,marginTop:8,lineHeight:1.2},card.sent),
      h('div',{display:'flex',marginTop:20,fontSize:23,color:'#ff705e'},'THE DRAFT THEY DELETED'),
      h('div',{display:'flex',fontSize:card.draft.length>130?38:48,marginTop:8,lineHeight:1.15,color:'#f4f3ed'},card.draft)
    ]),
    h('div',{display:'flex',position:'absolute',bottom:36,left:64,fontSize:21,color:'#aaa9a3'},'fictional drafts. no inside voice.   almostsent.app')
  ]),{width:1200,height:630});
  res.setHeader('Content-Type','image/png'); res.setHeader('Cache-Control','private, no-store'); res.setHeader('X-Robots-Tag','noindex');
  return res.status(200).send(Buffer.from(await image.arrayBuffer()));
};
