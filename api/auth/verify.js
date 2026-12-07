const { endpoint, lookupSession } = require('../../lib/pg-auth');

module.exports = endpoint('POST', async (req, res, send) => {
  const user = await lookupSession(req);
  return user ? send(200, { valid: true, user }) : send(401, { valid: false });
});
