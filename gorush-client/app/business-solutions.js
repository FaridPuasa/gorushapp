import React, { useRef, useState, useEffect } from 'react';
import { Text, View } from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { PageScroll, Card, PageHeading, useFormStyles } from '../lib/formPrimitives';
import { AnimatedPressable, FadeInUp } from '../lib/animations';
import { useLanguage } from '../context/LanguageContext';

// Maps each nav mega-menu item's `?section=` value to the card it should scroll to -
// the 3 business-items (Logistics & Freight / Last-Mile / E-commerce) are sections of
// this one page, not 3 separate pages with nothing to tell them apart.
const SECTION_KEYS = { logistics: 'logistics', 'last-mile': 'lastMile', ecommerce: 'ecommerce' };

function ServiceCard({ icon, title, body, formStyles, onLayout }) {
  return (
    <View onLayout={onLayout}>
      <FadeInUp>
        <Card icon={icon} title={title}>
          <Text style={formStyles.bodyText}>{body}</Text>
        </Card>
      </FadeInUp>
    </View>
  );
}

export default function BusinessSolutions() {
  const router = useRouter();
  const { t } = useLanguage();
  const formStyles = useFormStyles();
  const { section } = useLocalSearchParams();
  const scrollRef = useRef(null);
  const [sectionY, setSectionY] = useState({});

  const recordSectionY = (key) => (e) => {
    setSectionY((prev) => ({ ...prev, [key]: e.nativeEvent.layout.y }));
  };

  useEffect(() => {
    const key = SECTION_KEYS[section];
    if (key && sectionY[key] != null) {
      scrollRef.current?.scrollTo({ y: Math.max(sectionY[key] - 16, 0), animated: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [section, sectionY[SECTION_KEYS[section]]]);

  return (
    <PageScroll
      ref={scrollRef}
      title={t('static.businessSolutions.pageTitle')}
      description="Go Rush logistics, freight and last-mile delivery solutions for businesses and e-commerce sellers in Brunei."
    >
      <PageHeading>{t('static.businessSolutions.pageTitle')}</PageHeading>
      <Text style={formStyles.subtitle}>{t('static.businessSolutions.subtitle')}</Text>
      <Text style={[formStyles.bodyText, { marginBottom: 24 }]}>{t('static.businessSolutions.intro')}</Text>

      <ServiceCard
        icon="🚛"
        title={t('static.businessSolutions.logisticsFreightTitle')}
        body={t('static.businessSolutions.logisticsFreightBody')}
        formStyles={formStyles}
        onLayout={recordSectionY('logistics')}
      />
      <ServiceCard
        icon="📦"
        title={t('static.businessSolutions.lastMileTitle')}
        body={t('static.businessSolutions.lastMileBody')}
        formStyles={formStyles}
        onLayout={recordSectionY('lastMile')}
      />
      <ServiceCard
        icon="🛒"
        title={t('static.businessSolutions.ecommerceTitle')}
        body={t('static.businessSolutions.ecommerceBody')}
        formStyles={formStyles}
        onLayout={recordSectionY('ecommerce')}
      />
      <ServiceCard
        icon="💊"
        title={t('static.businessSolutions.medicineTitle')}
        body={t('static.businessSolutions.medicineBody')}
        formStyles={formStyles}
      />

      <FadeInUp>
        <View style={[formStyles.card, { alignItems: 'center' }]}>
          <Text style={[formStyles.sectionHeader, { textAlign: 'center' }]}>{t('static.businessSolutions.ctaTitle')}</Text>
          <Text style={[formStyles.bodyText, { textAlign: 'center', marginTop: 8, marginBottom: 16 }]}>{t('static.businessSolutions.ctaBody')}</Text>
          <AnimatedPressable scaleTo={1.03} style={formStyles.buttonAccent} href="/request-a-quote" onPress={(e) => { e?.preventDefault?.(); router.push('/request-a-quote'); }}>
            <Text style={formStyles.buttonText}>{t('static.businessSolutions.ctaButton')}</Text>
          </AnimatedPressable>
        </View>
      </FadeInUp>
    </PageScroll>
  );
}
