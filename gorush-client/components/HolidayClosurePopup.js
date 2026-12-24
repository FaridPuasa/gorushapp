// One-time-per-day popup telling customers the office is closed today for a
// public holiday. Sunday is excluded since the office is always closed then
// anyway (see getTimelineNoteVariant's 'sunday' handling elsewhere) - this is
// only for the surprise case of a weekday/Saturday holiday. Staff roles
// (admin/jpmc/moh/partner) have their own portals and don't need this.
import React, { useEffect, useState, useMemo, useCallback } from 'react';
import { Text, View, Modal, Pressable, StyleSheet } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../lib/api';
import { getBruneiNow, getBruneiTodayISO } from '../lib/bruneiTime';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useLanguage } from '../context/LanguageContext';
import { useFontScale } from '../context/FontScaleContext';
import { AnimatedPressable } from '../lib/animations';

const DISMISS_KEY_PREFIX = 'gorush_holiday_popup_dismissed_';

export default function HolidayClosurePopup() {
  const { isAdmin, isJpmc, isPartnerRole, loading: authLoading } = useAuth();
  const { colors } = useTheme();
  const { t } = useLanguage();
  const { scaleFont } = useFontScale();
  const [holidayLabel, setHolidayLabel] = useState(null);
  const [visible, setVisible] = useState(false);
  const styles = useMemo(() => makeStyles(colors, scaleFont), [colors, scaleFont]);

  useEffect(() => {
    if (authLoading || isAdmin || isJpmc || isPartnerRole) return;
    if (getBruneiNow().getUTCDay() === 0) return; // Sunday - already always closed

    const today = getBruneiTodayISO();
    (async () => {
      try {
        const res = await api.get('/api/holidays');
        const todayHoliday = res.data.find((h) => h.date === today);
        if (!todayHoliday) return;

        const dismissed = await AsyncStorage.getItem(DISMISS_KEY_PREFIX + today);
        if (dismissed === '1') return;

        setHolidayLabel(todayHoliday.label || null);
        setVisible(true);
      } catch {
        // No popup if the holiday list can't be fetched.
      }
    })();
  }, [authLoading, isAdmin, isJpmc, isPartnerRole]);

  const dismiss = useCallback(() => {
    setVisible(false);
    AsyncStorage.setItem(DISMISS_KEY_PREFIX + getBruneiTodayISO(), '1').catch(() => {});
  }, []);

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={dismiss}>
      <Pressable style={styles.backdrop} onPress={dismiss}>
        <Pressable onPress={(e) => e.stopPropagation()} style={styles.card}>
          <AnimatedPressable style={styles.close} onPress={dismiss} scaleTo={1.15}>
            <Text style={styles.closeText}>✕</Text>
          </AnimatedPressable>
          <Text style={styles.icon}>🎉</Text>
          <Text style={styles.title}>{t('holidayPopup.title')}</Text>
          <Text style={styles.message}>
            {holidayLabel
              ? t('holidayPopup.messageWithLabel').replace('{holiday}', holidayLabel)
              : t('holidayPopup.message')}
          </Text>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

function makeStyles(colors, scaleFont) {
  return StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 16 },
    card: { backgroundColor: colors.card, borderRadius: 16, padding: 24, width: '100%', maxWidth: 420, position: 'relative', alignItems: 'center' },
    close: { position: 'absolute', right: 12, top: 12, padding: 6 },
    closeText: { color: colors.textMuted, fontSize: scaleFont(16), fontWeight: 'bold' },
    icon: { fontSize: scaleFont(32), marginBottom: 8 },
    title: { fontSize: scaleFont(18), fontWeight: '700', color: colors.textPrimary, marginBottom: 8, textAlign: 'center' },
    message: { fontSize: scaleFont(14), color: colors.textMuted, textAlign: 'center', lineHeight: scaleFont(20) },
  });
}
