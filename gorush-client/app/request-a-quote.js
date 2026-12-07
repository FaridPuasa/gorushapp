import React, { useState } from 'react';
import { Text, TextInput, View, Linking } from 'react-native';
import { Picker } from '@react-native-picker/picker';
import { PageScroll, Card, Field, PageHeading, useFormStyles, makeInputStyle, makeFocusHandlers } from '../lib/formPrimitives';
import { AnimatedPressable } from '../lib/animations';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { WHATSAPP_NUMBER } from '../lib/contactInfo';

const VOLUME_OPTIONS = ['Under 20/month', '20–50/month', '50–200/month', '200+/month'];

// Deliberately client-side only — this does not create an order or write to any database.
// It hands off to WhatsApp with the details pre-filled; the business lead only exists once
// the person presses send inside WhatsApp itself.
export default function RequestAQuote() {
  const { colors } = useTheme();
  const { t } = useLanguage();
  const formStyles = useFormStyles();

  const [companyName, setCompanyName] = useState('');
  const [contactPerson, setContactPerson] = useState('');
  const [phone, setPhone] = useState('');
  const [volume, setVolume] = useState(VOLUME_OPTIONS[0]);
  const [needs, setNeeds] = useState('');
  const [focusedField, setFocusedField] = useState(null);
  const [errors, setErrors] = useState({});

  const inputStyle = makeInputStyle(formStyles, focusedField, errors);
  const focusHandlers = makeFocusHandlers(setFocusedField);

  const handleSubmit = () => {
    const newErrors = {};
    if (!companyName.trim()) newErrors.companyName = t('static.requestQuote.companyNameRequired');
    if (!contactPerson.trim()) newErrors.contactPerson = t('static.requestQuote.contactPersonRequired');
    if (!phone.trim()) newErrors.phone = t('static.requestQuote.phoneRequired');
    setErrors(newErrors);
    if (Object.keys(newErrors).length > 0) return;

    const lines = [
      'Hi Go Rush, I\'d like to request a quote for business delivery.',
      `Company: ${companyName}`,
      `Contact Person: ${contactPerson}`,
      `Phone: ${phone}`,
      `Estimated Monthly Volume: ${volume}`,
      needs.trim() ? `Delivery Needs: ${needs.trim()}` : null,
    ].filter(Boolean);

    Linking.openURL(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(lines.join('\n'))}`);
  };

  return (
    <PageScroll
      title={t('static.requestQuote.pageTitle')}
      description="Request a logistics and last-mile delivery quote from Go Rush for your business."
    >
      <PageHeading>{t('static.requestQuote.pageTitle')}</PageHeading>
      <Text style={formStyles.subtitle}>{t('static.requestQuote.subtitle')}</Text>

      <Card icon="🏢" title={t('static.requestQuote.cardTitle')}>
        <Field label={t('static.requestQuote.companyName')} required error={errors.companyName}>
          <TextInput
            style={inputStyle('companyName')}
            placeholderTextColor={colors.textMuted}
            value={companyName}
            onChangeText={setCompanyName}
            {...focusHandlers('companyName')}
          />
        </Field>

        <Field label={t('static.requestQuote.contactPerson')} required error={errors.contactPerson}>
          <TextInput
            style={inputStyle('contactPerson')}
            placeholderTextColor={colors.textMuted}
            value={contactPerson}
            onChangeText={setContactPerson}
            {...focusHandlers('contactPerson')}
          />
        </Field>

        <Field label={t('contact.phoneNumber')} required error={errors.phone}>
          <TextInput
            style={inputStyle('phone')}
            placeholderTextColor={colors.textMuted}
            keyboardType="phone-pad"
            value={phone}
            onChangeText={setPhone}
            {...focusHandlers('phone')}
          />
        </Field>

        <Field label={t('static.requestQuote.estimatedVolume')}>
          <View style={[formStyles.miniPicker, { width: '100%', marginRight: 0 }]}>
            <Picker style={formStyles.pickerControl} selectedValue={volume} onValueChange={setVolume}>
              {VOLUME_OPTIONS.map((opt) => <Picker.Item key={opt} label={opt} value={opt} />)}
            </Picker>
          </View>
        </Field>

        <Field label={t('static.requestQuote.deliveryNeeds')}>
          <TextInput
            style={[inputStyle('needs'), { minHeight: 90, textAlignVertical: 'top' }]}
            placeholder={t('static.requestQuote.deliveryNeedsPlaceholder')}
            placeholderTextColor={colors.textMuted}
            value={needs}
            onChangeText={setNeeds}
            multiline
            {...focusHandlers('needs')}
          />
        </Field>
      </Card>

      <AnimatedPressable scaleTo={1.03} style={formStyles.buttonAccent} onPress={handleSubmit}>
        <Text style={formStyles.buttonText}>{t('static.requestQuote.submit')}</Text>
      </AnimatedPressable>
      <Text style={[formStyles.fieldHint, { textAlign: 'center', marginTop: 10 }]}>{t('static.requestQuote.submitHint')}</Text>
    </PageScroll>
  );
}
