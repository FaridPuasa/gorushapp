const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const crypto = require('crypto');
const users = require('../lib/postgresUsers');
const { requireAuth } = require('../middleware/auth');
const { validateJpmcPatientNumber } = require('../lib/jpmcValidation');
const { normalizePhoneNumber } = require('../lib/phoneNumber');
const { sendPasswordResetEmail } = require('../lib/mailer');

const RESET_TOKEN_TTL_MS = 60 * 60 * 1000; // 1 hour

function signToken(user) {
    return jwt.sign(
        { userId: user._id, email: user.email, role: user.role },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
    );
}

router.post('/register', async (req, res) => {
    try {
        const {
            email, password,
            houseunitno, jalan, kampong, simpang, district, postalcode,
            receivername, dateofbirth, icnum, passportnum, bruhimsnum, patientphcnum, patientjpmcnum, appointmentplace,
            Agreepolicy, Receivemarketing
        } = req.body;
        // Normalized before storage - this seeds the profile phone number
        // every future order form prefills from, so a malformed value here
        // (missing "+673", or a double-prefixed one) would otherwise keep
        // resurfacing on every order the account places. See lib/phoneNumber.js.
        const phonenum = normalizePhoneNumber(req.body.phonenum);
        const addphonenum = normalizePhoneNumber(req.body.addphonenum);

        // 1. Basic text fields checks
        if (!email || !password || !houseunitno || !jalan || !kampong || !district || !phonenum || !receivername || !dateofbirth) {
            return res.status(400).json({ error: "Missing required text fields." });
        }

        // 2. Co-dependent Validation: ID rules constraint
        if (!icnum && !passportnum) {
            return res.status(400).json({ error: "Identification Failure: You must supply either an IC Number or a Passport Number." });
        }

        // 2b. Strict Bru-HIMs cloud validation rule (Must start with BN and be exactly 10 characters)
        if (bruhimsnum && (!bruhimsnum.startsWith('BN') || bruhimsnum.length !== 10)) {
            return res.status(400).json({ error: "Invalid format: Bru-HIMs must start with 'BN' followed by 8 numbers." });
        }

        if (!Agreepolicy) {
            return res.status(400).json({ error: "You must agree to the privacy policy and terms of service." });
        }

        const jpmcFormatError = validateJpmcPatientNumber(appointmentplace, patientjpmcnum);
        if (jpmcFormatError) {
            return res.status(400).json({ error: jpmcFormatError });
        }

        const existingUser = await users.findByEmail(email);
        if (existingUser) {
            return res.status(400).json({ error: "An account with this email already exists." });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const savedUser = await users.createUser({
            email,
            password: hashedPassword,
            houseunitno, jalan, kampong, simpang, district, postalcode,
            phonenum, addphonenum,
            receivername, dateofbirth, icnum, passportnum, bruhimsnum, patientphcnum, patientjpmcnum, appointmentplace,
            Agreepolicy,
            Receivemarketing: Receivemarketing || false
        });

        const token = signToken(savedUser);
        res.status(201).json({
            message: "Go Rush Account successfully created!",
            token,
            user: {
                userId: savedUser._id,
                email: savedUser.email,
                role: savedUser.role
            }
        });

    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: "Internal server registry error." });
    }
});

router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ error: "Email and password are required." });
        }

        const user = await users.findByEmail(email);
        if (!user) {
            return res.status(401).json({ error: "Invalid email or password." });
        }

        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(401).json({ error: "Invalid email or password." });
        }

        const token = signToken(user);
        res.status(200).json({
            message: "Logged in successfully.",
            token,
            user: {
                userId: user._id,
                email: user.email,
                role: user.role
            }
        });
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: "Internal server login error." });
    }
});

router.post('/forgot-password', async (req, res) => {
    try {
        const { email } = req.body;
        if (!email) {
            return res.status(400).json({ error: "Email is required." });
        }

        const user = await users.findByEmail(email);
        // Same response whether or not the account exists, so this endpoint
        // can't be used to probe which emails are registered.
        if (user) {
            const rawToken = crypto.randomBytes(32).toString('hex');
            const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
            await users.setPasswordResetToken(user._id, tokenHash, new Date(Date.now() + RESET_TOKEN_TTL_MS));

            // Client and API share an origin in production (see server.js), so
            // the request's own host always points at the right place to build
            // the reset link from, in every environment.
            const origin = `${req.protocol}://${req.get('host')}`;
            await sendPasswordResetEmail({ to: user.email, resetUrl: `${origin}/reset-password?token=${rawToken}` });
        }

        res.status(200).json({ message: "If an account exists for that email, a password reset link has been sent." });
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: "Internal server error." });
    }
});

router.post('/reset-password', async (req, res) => {
    try {
        const { token, password } = req.body;
        if (!token || !password) {
            return res.status(400).json({ error: "Token and new password are required." });
        }

        const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
        const user = await users.findByValidResetToken(tokenHash);
        if (!user) {
            return res.status(400).json({ error: "This reset link is invalid or has expired." });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);
        await users.updatePassword(user._id, hashedPassword);
        await users.clearPasswordResetToken(user._id);

        res.status(200).json({ message: "Password reset successfully. You can now log in." });
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: "Internal server error." });
    }
});

router.get('/me', requireAuth, async (req, res) => {
    try {
        const user = await users.findById(req.userId);
        if (!user) {
            return res.status(404).json({ error: "Account not found." });
        }

        const address = user.addresses.find(a => a.isDefault) || user.addresses[0] || null;
        const phone = user.phonenumbers.find(p => p.isDefault) || user.phonenumbers[0] || null;
        const details = user.userdetails.find(d => d.isDefault) || user.userdetails[0] || null;
        // Scans every saved personal-details entry (not just the default one) since
        // any of them could later be picked as default - a stale JPMC/PJSC number
        // from before the Appointment Location field existed still needs fixing.
        const needsJpmcAppointmentLocation = user.userdetails.some(d => d.patientjpmcnum && !d.appointmentplace);

        res.status(200).json({
            email: user.email,
            role: user.role,
            receivername: details ? details.receivername : '',
            phonenum: phone ? phone.phonenum : '',
            needsJpmcAppointmentLocation,
            address: address ? {
                houseunitno: address.houseunitno,
                jalan: address.jalan,
                kampong: address.kampong,
                simpang: address.simpang,
                district: address.district,
                postalcode: address.postalcode
            } : null
        });
    } catch (err) {
        console.error(err.message);
        res.status(500).json({ error: "Internal server profile error." });
    }
});

module.exports = router;
