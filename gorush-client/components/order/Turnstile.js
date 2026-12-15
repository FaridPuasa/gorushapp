import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import { Text, TextInput, View, Platform, StyleSheet } from 'react-native';
import { api } from '../../lib/api';
import { Field, useFormStyles, makeInputStyle, makeFocusHandlers } from '../../lib/formPrimitives';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';
import { useFontScale } from '../../context/FontScaleContext';
import { AnimatedPressable } from '../../lib/animations';

// Public site key - safe to ship in client code, Cloudflare pairs it with the
// hostname allowlist configured on the widget, not with secrecy. The matching
// secret key lives server-side only (TURNSTILE_SECRET_KEY) and is what's
// actually checked against Cloudflare's siteverify endpoint on submit.
const SITE_KEY = '0x4AAAAAAGwBQYvw5y43ZyUy';

// How long to wait for Cloudflare's script before giving up on Turnstile and
// falling back to the retype-the-code challenge instead - covers a slow or
// CSP-blocked network, or a Cloudflare-side outage (rare, but it happens:
// e.g. the Nov 2025 Bot Management outage took down Turnstile along with much
// of the rest of Cloudflare's edge for several hours).
const LOAD_TIMEOUT_MS = 10000;

// public/index.html loads Cloudflare's script (async/defer) for every page,
// so by the time any form mounts this, it just needs to wait for it to be
// ready rather than injecting its own <script> tag.
function waitForTurnstile() {
  if (window.turnstile) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const check = setInterval(() => {
      if (window.turnstile) {
        clearInterval(check);
        clearTimeout(timeout);
        resolve();
      }
    }, 100);
    const timeout = setTimeout(() => {
      clearInterval(check);
      reject(new Error('Turnstile script did not load in time'));
    }, LOAD_TIMEOUT_MS);
  });
}

// Cloudflare Turnstile bot check, with the old retype-the-code challenge kept
// as a fallback for when Turnstile itself can't be reached (native builds,
// where it has no SDK at all; a CSP/network block; or Cloudflare being down).
// Reports the resulting verification state up via onVerificationChange - the
// server then confirms it (either against Cloudflare's siteverify endpoint,
// or by checking the fallback code against its signed token) before
// accepting a submission.
export default function Turnstile({ onVerificationChange, error, endpoint = '/api/orders/captcha', focusedField, setFocusedField }) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const { scaleFont } = useFontScale();
  const formStyles = useFormStyles();
  const styles = useMemo(() => makeStyles(colors, scaleFont), [colors, scaleFont]);

  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  // Native has no Turnstile SDK at all, so it goes straight to the fallback;
  // web tries Turnstile first and only falls back if that doesn't pan out.
  const [mode, setMode] = useState(Platform.OS === 'web' ? 'turnstile' : 'fallback');
  const [fallbackCode, setFallbackCode] = useState('');
  const [fallbackToken, setFallbackToken] = useState('');
  const [fallbackAnswer, setFallbackAnswer] = useState('');
  const [fallbackLoading, setFallbackLoading] = useState(false);

  const fetchFallbackCaptcha = useCallback(async () => {
    setFallbackLoading(true);
    try {
      const response = await api.get(endpoint);
      setFallbackCode(response.data.code);
      setFallbackToken(response.data.token);
    } finally {
      setFallbackLoading(false);
    }
  }, [endpoint]);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let cancelled = false;

    waitForTurnstile()
      .then(() => {
        if (cancelled || !containerRef.current) return;
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: SITE_KEY,
          callback: (tok) => onVerificationChange({ captchaToken: tok, captchaAnswer: '', ready: true }),
          'expired-callback': () => onVerificationChange({ captchaToken: '', captchaAnswer: '', ready: false }),
          'error-callback': () => {
            if (cancelled) return;
            if (widgetIdRef.current != null && window.turnstile) {
              window.turnstile.remove(widgetIdRef.current);
              widgetIdRef.current = null;
            }
            setMode('fallback');
          },
        });
      })
      .catch(() => { if (!cancelled) setMode('fallback'); });

    return () => {
      cancelled = true;
      if (widgetIdRef.current != null && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (mode === 'fallback' && !fallbackToken && !fallbackLoading) fetchFallbackCaptcha();
  }, [mode, fallbackToken, fallbackLoading, fetchFallbackCaptcha]);

  useEffect(() => {
    if (mode !== 'fallback') return;
    onVerificationChange({
      captchaToken: fallbackToken,
      captchaAnswer: fallbackAnswer,
      ready: Boolean(fallbackToken) && fallbackAnswer.trim().length > 0,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, fallbackToken, fallbackAnswer]);

  if (mode === 'fallback') {
    const inputStyle = makeInputStyle(formStyles, focusedField, error ? { captcha: error } : {});
    const focusHandlers = makeFocusHandlers(setFocusedField);
    return (
      <Field label={t('order.captcha')} required error={error}>
        <View style={styles.codeRow}>
          <View style={styles.codeBox}>
            {fallbackLoading || !fallbackCode ? (
              <Text style={styles.codeText}>...</Text>
            ) : (
              fallbackCode.split('').map((char, i) => (
                <Text
                  key={i}
                  style={[
                    styles.codeChar,
                    { transform: [{ rotate: `${(i % 2 === 0 ? -1 : 1) * (6 + i * 2)}deg` }] },
                  ]}
                >
                  {char}
                </Text>
              ))
            )}
          </View>
          <AnimatedPressable style={[styles.refreshBtn, fallbackLoading && { opacity: 0.6 }]} scaleTo={1.1} onPress={fetchFallbackCaptcha} disabled={fallbackLoading}>
            <Text style={styles.refreshText}>⟳</Text>
          </AnimatedPressable>
        </View>
        <TextInput
          style={inputStyle('captcha')}
          placeholder={t('order.captchaPlaceholder')}
          placeholderTextColor={colors.textMuted}
          autoCapitalize="characters"
          value={fallbackAnswer}
          onChangeText={setFallbackAnswer}
          {...focusHandlers('captcha')}
        />
      </Field>
    );
  }

  return (
    <Field label={t('order.captcha')} required error={error}>
      <View style={styles.turnstileContainer}>
        <View ref={containerRef} nativeID="turnstile-widget" />
      </View>
    </Field>
  );
}

function makeStyles(colors, scaleFont) {
  return StyleSheet.create({
    turnstileContainer: { alignItems: 'center' },
    codeRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
    codeBox: {
      flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
      backgroundColor: colors.subtleBackground, borderRadius: 8, height: 48, marginRight: 10,
    },
    codeChar: { fontSize: scaleFont(20), fontWeight: 'bold', color: colors.textPrimary, marginHorizontal: 3, letterSpacing: 1 },
    codeText: { fontSize: scaleFont(16), color: colors.textPrimary },
    refreshBtn: { width: 48, height: 48, borderRadius: 8, backgroundColor: colors.subtleBackground, alignItems: 'center', justifyContent: 'center' },
    refreshText: { fontSize: scaleFont(20), color: colors.textPrimary },
  });
}
