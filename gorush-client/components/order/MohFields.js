import React from 'react';
import { Text, TextInput, View } from 'react-native';
import { useFormStyles, Card, Field, InfoNotice, makeInputStyle, makeFocusHandlers } from '../../lib/formPrimitives';
import { useLanguage } from '../../context/LanguageContext';
import { useFontScale } from '../../context/FontScaleContext';
import { formatBruHims } from '../../lib/validators';
import IdentityFields from './IdentityFields';
import { AnimatedPressable } from '../../lib/animations';

export default function MohFields({ values, onChange, errors = {}, focusedField, setFocusedField, viewOnlyIdentity = false, bruhimsSaved = false, payingPatientSaved = false, registerFieldRef }) {
  const { t } = useLanguage();
  const formStyles = useFormStyles();
  const { scaleFont } = useFontScale();
  const inputStyle = makeInputStyle(formStyles, focusedField, errors);
  const focusHandlers = makeFocusHandlers(setFocusedField);

  return (
    <Card icon="💊" title={t('order.mohDetails')}>
      {bruhimsSaved ? (
        <View style={{ marginBottom: 10 }}>
          <Text style={formStyles.fieldLabel}>{t('order.bruHimsNo')}</Text>
          <Text style={{ fontSize: scaleFont(14), color: formStyles.subtitle.color }}>{values.bruhimsnum}</Text>
        </View>
      ) : (
        <Field label={t('order.bruHimsNo')} required hint={t('order.bruHimsHint')} error={errors.bruhimsnum} fieldKey="bruhimsnum" registerRef={registerFieldRef}>
          <TextInput
            style={inputStyle('bruhimsnum')}
            maxLength={20}
            value={values.bruhimsnum}
            onFocus={() => { setFocusedField('bruhimsnum'); if (!values.bruhimsnum) onChange('bruhimsnum', 'BN'); }}
            onBlur={() => setFocusedField(null)}
            onChangeText={(v) => onChange('bruhimsnum', formatBruHims(v))}
          />
        </Field>
      )}

      <IdentityFields
        values={values}
        onChange={onChange}
        errors={errors}
        focusedField={focusedField}
        setFocusedField={setFocusedField}
        viewOnly={viewOnlyIdentity}
        registerFieldRef={registerFieldRef}
      />

      {payingPatientSaved ? (
        <View style={{ marginBottom: 10 }}>
          <Text style={formStyles.fieldLabel}>{t('identity.payingPatient')}</Text>
          <Text style={{ fontSize: scaleFont(14), color: formStyles.subtitle.color }}>
            {values.payingPatient === 'Yes' ? t('common.yes') : t('common.no')}
          </Text>
        </View>
      ) : (
        <>
          <Text style={formStyles.fieldLabel}>{t('identity.payingPatient')}<Text style={formStyles.requiredMark}> *</Text></Text>
          <View style={formStyles.toggleRow} ref={registerFieldRef ? (el) => registerFieldRef('payingPatient', el) : undefined}>
            <AnimatedPressable style={[formStyles.toggleBtn, values.payingPatient === 'Yes' && formStyles.toggleBtnActive]} scaleTo={1.04} onPress={() => onChange('payingPatient', 'Yes')}>
              <Text style={values.payingPatient === 'Yes' ? formStyles.toggleTextActive : formStyles.toggleText}>{t('common.yes')}</Text>
            </AnimatedPressable>
            <AnimatedPressable style={[formStyles.toggleBtn, values.payingPatient === 'No' && formStyles.toggleBtnActive]} scaleTo={1.04} onPress={() => onChange('payingPatient', 'No')}>
              <Text style={values.payingPatient === 'No' ? formStyles.toggleTextActive : formStyles.toggleText}>{t('common.no')}</Text>
            </AnimatedPressable>
          </View>
        </>
      )}

      <InfoNotice icon="📋" title={t('order.mohPayingPatientNoteTitle')}>
        {t('order.mohPayingPatientNote')}
      </InfoNotice>
    </Card>
  );
}
