import React, { useEffect, useRef, useState } from 'react';
import { Text, View, Platform, StyleSheet } from 'react-native';
import { Field } from '../../lib/formPrimitives';
import { useLanguage } from '../../context/LanguageContext';
import { useTheme } from '../../context/ThemeContext';

// Public site key - safe to ship in client code, Cloudflare pairs it with the
// hostname allowlist configured on the widget, not with secrecy. The matching
// secret key lives server-side only (TURNSTILE_SECRET_KEY) and is what's
// actually checked against Cloudflare's siteverify endpoint on submit.
const SITE_KEY = '0x4AAAAAAGwBQYvw5y43ZyUy';

// How long to wait for Cloudflare's script before giving up and showing an
// error instead of leaving the Submit button stuck disabled forever - covers
// a slow/blocked network or a Cloudflare-side outage (rare, but it happens:
// e.g. the Nov 2025 Bot Management outage took down Turnstile along with
// much of the rest of Cloudflare's edge for several hours).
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

// Cloudflare Turnstile bot check, replacing the old retype-the-code captcha.
// Renders the widget and reports the resulting verification token up via
// onTokenChange - the server then confirms that token with Cloudflare's
// siteverify endpoint before accepting a submission.
export default function Turnstile({ onTokenChange, error }) {
  const { t } = useLanguage();
  const { colors } = useTheme();
  const containerRef = useRef(null);
  const widgetIdRef = useRef(null);
  const [status, setStatus] = useState('loading');

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    let cancelled = false;

    waitForTurnstile()
      .then(() => {
        if (cancelled || !containerRef.current) return;
        widgetIdRef.current = window.turnstile.render(containerRef.current, {
          sitekey: SITE_KEY,
          callback: (tok) => { onTokenChange(tok); setStatus('ready'); },
          'expired-callback': () => { onTokenChange(''); setStatus('expired'); },
          'error-callback': () => { onTokenChange(''); setStatus('error'); },
        });
        setStatus('ready');
      })
      .catch(() => setStatus('error'));

    return () => {
      if (widgetIdRef.current != null && window.turnstile) {
        window.turnstile.remove(widgetIdRef.current);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (Platform.OS !== 'web') {
    return (
      <Field label={t('order.captcha')} required error={error}>
        <Text>{t('order.captchaWebOnly')}</Text>
      </Field>
    );
  }

  return (
    <Field label={t('order.captcha')} required error={error}>
      {status === 'error' ? (
        <Text style={{ color: colors.error }}>{t('order.captchaLoadError')}</Text>
      ) : (
        <View style={styles.container}>
          <View ref={containerRef} nativeID="turnstile-widget" />
        </View>
      )}
    </Field>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center' },
});
