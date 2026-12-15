const axios = require('axios');

const VERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';

// Confirms a Cloudflare Turnstile token with Cloudflare itself - this is the
// step the client can't be trusted to do, since a client-only check (like the
// old retype-the-code captcha, which sent the answer back in the same
// response it needed to be checked against) can simply be read and replayed
// by a bot instead of a human.
async function verifyTurnstileToken(token, remoteip) {
    if (!token) return false;
    try {
        const params = new URLSearchParams();
        params.append('secret', process.env.TURNSTILE_SECRET_KEY);
        params.append('response', token);
        if (remoteip) params.append('remoteip', remoteip);

        const { data } = await axios.post(VERIFY_URL, params);
        return data.success === true;
    } catch (err) {
        return false;
    }
}

module.exports = { verifyTurnstileToken };
