import React, { useState } from 'react';
import { Text, TextInput, View, ActivityIndicator } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { useFormStyles, Card, Field, makeInputStyle, makeFocusHandlers, PageScroll, PageHeading } from '../lib/formPrimitives';
import { AnimatedPressable } from '../lib/animations';
import { getPasswordStrength } from '../lib/validators';
import { api } from '../lib/api';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useFontScale } from '../context/FontScaleContext';

export default function ResetPassword() {
  const router = useRouter();
  const { token } = useLocalSearchParams();
  const { colors } = useTheme();
  const { t } = useLanguage();
  const formStyles = useFormStyles();
  const { scaleFont } = useFontScale();

  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [hidePass, setHidePass] = useState(true);
  const [errors, setErrors] = useState({});
  const [statusMessage, setStatusMessage] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [focusedField, setFocusedField] = useState(null);

  const inputStyle = makeInputStyle(formStyles, focusedField, errors);
  const focusHandlers = makeFocusHandlers(setFocusedField);
  const passwordStrength = getPasswordStrength(password, colors, t);

  const handleSubmit = async () => {
    if (submitting) return;
    const newErrors = {};
    if (!password) newErrors.password = t('auth.resetPassword.passwordRequired');
    if (!confirmPassword) newErrors.confirmPassword = t('auth.resetPassword.confirmPasswordRequired');
    else if (password !== confirmPassword) newErrors.confirmPassword = t('auth.resetPassword.passwordsDontMatch');
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    setStatusMessage(null);
    setSubmitting(true);
    try {
      await api.post('/api/auth/reset-password', { token, password });
      setDone(true);
      setStatusMessage({ type: 'success', text: t('auth.resetPassword.success') });
    } catch (error) {
      setStatusMessage({ type: 'error', text: error.response?.data?.error || t('auth.resetPassword.genericError') });
    } finally {
      setSubmitting(false);
    }
  };

  if (!token) {
    return (
      <PageScroll title={t('auth.resetPassword.title')} noindex>
        <View style={{ width: '100%', maxWidth: 460, alignSelf: 'center', marginBottom: 24 }}>
          <PageHeading>{t('auth.resetPassword.title')}</PageHeading>
          <View style={[formStyles.statusBanner, formStyles.statusErrorBanner]}>
            <Text style={formStyles.statusTextError}>⚠️  {t('auth.resetPassword.invalidLink')}</Text>
          </View>
          <AnimatedPressable scaleTo={1.04} style={{ marginTop: 16, alignItems: 'center' }} onPress={() => router.push('/forgot-password')}>
            <Text style={{ color: colors.primary, fontWeight: '700', fontSize: scaleFont(13) }}>{t('auth.resetPassword.requestNewLink')}</Text>
          </AnimatedPressable>
        </View>
      </PageScroll>
    );
  }

  return (
    <PageScroll title={t('auth.resetPassword.title')} noindex>
      <View style={{ width: '100%', maxWidth: 460, alignSelf: 'center', marginBottom: 24 }}>
        <PageHeading>{t('auth.resetPassword.title')}</PageHeading>
        <Text style={formStyles.subtitle}>{t('auth.resetPassword.subtitle')}</Text>

        {statusMessage && (
          <View style={[formStyles.statusBanner, statusMessage.type === 'success' ? formStyles.statusSuccess : formStyles.statusErrorBanner]}>
            <Text style={statusMessage.type === 'success' ? formStyles.statusTextSuccess : formStyles.statusTextError}>
              {statusMessage.type === 'success' ? '✅' : '⚠️'}  {statusMessage.text}
            </Text>
          </View>
        )}

        {!done && (
          <>
            <Card icon="🔑" title={t('auth.resetPassword.cardTitle')}>
              <Field label={t('auth.resetPassword.password')} required error={errors.password}>
                <View style={formStyles.passwordContainer}>
                  <TextInput
                    style={[inputStyle('password'), formStyles.passwordInput]}
                    placeholder={t('auth.resetPassword.passwordPlaceholder')}
                    placeholderTextColor={colors.textMuted}
                    secureTextEntry={hidePass}
                    value={password}
                    onChangeText={setPassword}
                    returnKeyType="next"
                    {...focusHandlers('password')}
                  />
                  <AnimatedPressable scaleTo={1.1} style={formStyles.revealButton} onPress={() => setHidePass(!hidePass)}>
                    <Text style={formStyles.revealText}>{hidePass ? t('common.show') : t('common.hide')}</Text>
                  </AnimatedPressable>
                </View>
                {passwordStrength && (
                  <View style={formStyles.strengthRow}>
                    <View style={formStyles.strengthTrack}>
                      <View style={[formStyles.strengthFill, { width: passwordStrength.width, backgroundColor: passwordStrength.color }]} />
                    </View>
                    <Text style={[formStyles.strengthLabel, { color: passwordStrength.color }]}>{passwordStrength.label}</Text>
                  </View>
                )}
              </Field>

              <Field label={t('auth.resetPassword.confirmPassword')} required error={errors.confirmPassword}>
                <View style={formStyles.passwordContainer}>
                  <TextInput
                    style={[inputStyle('confirmPassword'), formStyles.passwordInput]}
                    placeholder={t('auth.resetPassword.confirmPasswordPlaceholder')}
                    placeholderTextColor={colors.textMuted}
                    secureTextEntry={hidePass}
                    value={confirmPassword}
                    onChangeText={setConfirmPassword}
                    returnKeyType="go"
                    onSubmitEditing={handleSubmit}
                    {...focusHandlers('confirmPassword')}
                  />
                </View>
                {confirmPassword.length > 0 && (
                  <Text style={password === confirmPassword ? formStyles.matchOk : formStyles.matchFail}>
                    {password === confirmPassword ? t('auth.resetPassword.passwordsMatch') : t('auth.resetPassword.passwordsNoMatch')}
                  </Text>
                )}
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
                  <Text style={formStyles.buttonText}>{t('auth.resetPassword.submitting')}</Text>
                </View>
              ) : (
                <Text style={formStyles.buttonText}>{t('auth.resetPassword.submit')}</Text>
              )}
            </AnimatedPressable>
          </>
        )}

        {done && (
          <AnimatedPressable scaleTo={1.03} style={formStyles.button} onPress={() => router.replace('/login')}>
            <Text style={formStyles.buttonText}>{t('auth.resetPassword.goToLogin')}</Text>
          </AnimatedPressable>
        )}
      </View>
    </PageScroll>
  );
}
