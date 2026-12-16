import React, { useState } from 'react';
import { Text, TextInput, View, ActivityIndicator } from 'react-native';
import { useRouter } from 'expo-router';
import { useFormStyles, Card, Field, makeInputStyle, makeFocusHandlers, PageScroll, PageHeading } from '../lib/formPrimitives';
import { AnimatedPressable } from '../lib/animations';
import { isValidEmail } from '../lib/validators';
import { api } from '../lib/api';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useFontScale } from '../context/FontScaleContext';

export default function ForgotPassword() {
  const router = useRouter();
  const { colors } = useTheme();
  const { t } = useLanguage();
  const formStyles = useFormStyles();
  const { scaleFont } = useFontScale();

  const [email, setEmail] = useState('');
  const [errors, setErrors] = useState({});
  const [statusMessage, setStatusMessage] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [focusedField, setFocusedField] = useState(null);

  const inputStyle = makeInputStyle(formStyles, focusedField, errors);
  const focusHandlers = makeFocusHandlers(setFocusedField);

  const handleSubmit = async () => {
    if (submitting) return;
    const newErrors = {};
    if (!email.trim()) newErrors.email = t('auth.forgotPassword.emailRequired');
    else if (!isValidEmail(email)) newErrors.email = t('auth.forgotPassword.emailInvalid');
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    setStatusMessage(null);
    setSubmitting(true);
    try {
      await api.post('/api/auth/forgot-password', { email });
      setSent(true);
      setStatusMessage({ type: 'success', text: t('auth.forgotPassword.success') });
    } catch (error) {
      setStatusMessage({ type: 'error', text: error.response?.data?.error || t('auth.forgotPassword.genericError') });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <PageScroll title={t('auth.forgotPassword.title')} noindex>
      <View style={{ width: '100%', maxWidth: 460, alignSelf: 'center', marginBottom: 24 }}>
        <PageHeading>{t('auth.forgotPassword.title')}</PageHeading>
        <Text style={formStyles.subtitle}>{t('auth.forgotPassword.subtitle')}</Text>

        {statusMessage && (
          <View style={[formStyles.statusBanner, statusMessage.type === 'success' ? formStyles.statusSuccess : formStyles.statusErrorBanner]}>
            <Text style={statusMessage.type === 'success' ? formStyles.statusTextSuccess : formStyles.statusTextError}>
              {statusMessage.type === 'success' ? '✅' : '⚠️'}  {statusMessage.text}
            </Text>
          </View>
        )}

        {!sent && (
          <>
            <Card icon="🔑" title={t('auth.forgotPassword.cardTitle')}>
              <Field label={t('contact.email')} required error={errors.email}>
                <TextInput
                  style={inputStyle('email')}
                  placeholder={t('contact.emailPlaceholder')}
                  placeholderTextColor={colors.textMuted}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={email}
                  onChangeText={setEmail}
                  returnKeyType="go"
                  onSubmitEditing={handleSubmit}
                  {...focusHandlers('email')}
                />
              </Field>
            </Card>

            <AnimatedPressable
              scaleTo={1.03}
              style={[formStyles.button, submitting && formStyles.buttonDisabled]}
              onPress={handleSubmit}
              disabled={submitting}
            >
              {submitting ? (
                <View style={formStyles.buttonRow}>
                  <ActivityIndicator color="#fff" style={{ marginRight: 8 }} />
                  <Text style={formStyles.buttonText}>{t('auth.forgotPassword.sending')}</Text>
                </View>
              ) : (
                <Text style={formStyles.buttonText}>{t('auth.forgotPassword.send')}</Text>
              )}
            </AnimatedPressable>
          </>
        )}

        <AnimatedPressable scaleTo={1.04} style={{ marginTop: 16, alignItems: 'center' }} onPress={() => router.push('/login')}>
          <Text style={{ color: colors.primary, fontWeight: '700', fontSize: scaleFont(13) }}>{t('auth.forgotPassword.backToLogin')}</Text>
        </AnimatedPressable>
      </View>
    </PageScroll>
  );
}
