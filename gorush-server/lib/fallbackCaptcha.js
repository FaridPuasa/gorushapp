const jwt = require('jsonwebtoken');

// Retype-the-code challenge, kept as a fallback for when Cloudflare Turnstile
// itself can't be reached (components/order/Turnstile.js falls back to this
// automatically) - weaker than Turnstile against a determined bot (nothing
// stops something that bothers to solve it programmatically), but still
// requires an actual request/response round trip per submission, unlike
// having no challenge at all.
const CAPTCHA_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O/1/I

function generateFallbackCaptcha() {
    let code = '';
    for (let i = 0; i < 5; i++) {
        code += CAPTCHA_CHARS[Math.floor(Math.random() * CAPTCHA_CHARS.length)];
    }
    const token = jwt.sign({ code }, process.env.JWT_SECRET, { expiresIn: '10m' });
    return { code, token };
}

function verifyFallbackCaptcha(token, answer) {
    if (!token || !answer) return false;
    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        return decoded.code.toUpperCase() === String(answer).trim().toUpperCase();
    } catch (err) {
        return false;
    }
}

module.exports = { generateFallbackCaptcha, verifyFallbackCaptcha };
