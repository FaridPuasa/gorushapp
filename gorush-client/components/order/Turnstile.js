import React, { useEffect, useRef, useState } from 'react';
import { Text, View, Platform, StyleSheet } from 'react-native';
import { Field } from '../../lib/formPrimitives';
import { useLanguage } from '../../context/LanguageContext';

// Public site key - safe to ship in client code, Cloudflare pairs it with the
// hostname allowlist configured on the widget, not with secrecy. The matching
// secret key lives server-side only (TURNSTILE_SECRET_KEY) and is what's
// actually checked against Cloudflare's siteverify endpoint on submit.
const SITE_KEY = '0x4AAAAAAGwBQYvw5y43ZyUy';

// public/index.html loads Cloudflare's script (async/defer) for every page,
// so by the time any form mounts this, it just needs to wait for it to be
// ready rather than injecting its own <script> tag.
function waitForTurnstile() {
  if (window.turnstile) return Promise.resolve();
  return new Promise((resolve) => {
    const check = setInterval(() => {
      if (window.turnstile) {
        clearInterval(check);
        resolve();
      }
    }, 100);
  });
}

// Cloudflare Turnstile bot check, replacing the old retype-the-code captcha.
// Renders the widget and reports the resulting verification token up via
// onTokenChange - the server then confirms that token with Cloudflare's
// siteverify endpoint before accepting a submission.
export default function Turnstile({ onTokenChange, error }) {
  const { t } = useLanguage();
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
      <View style={styles.container}>
        <View ref={containerRef} nativeID="turnstile-widget" />
      </View>
      {status === 'error' ? <Text>{t('order.captchaLoadError')}</Text> : null}
    </Field>
  );
}

const styles = StyleSheet.create({
  container: { alignItems: 'center' },
});
