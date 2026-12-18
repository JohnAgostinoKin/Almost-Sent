// The retired endpoint now uses the new comedy room.
const handler = require("./generate");
module.exports = async function(req,res) {
  if (req.method === "POST") {
    try {
      const body = typeof req.body === "string" ? JSON.parse(req.body) : req.body;
      if (body && typeof body === "object" && !Array.isArray(body)) req.body = { ...body, text:body.text ?? body.sent };
    } catch {}
  }
  return handler(req,res);
};
