import React from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { LadyGoTheme as T } from './design-system';

const C = T.colors;
const R = T.radius;

export function ScreenHeader({ eyebrow, title, subtitle, action, compact = false }) {
  return (
    <View style={[styles.screenHeader, compact && styles.screenHeaderCompact]}>
      <View style={styles.screenHeaderCopy}>
        {!!eyebrow && <Text style={styles.eyebrow}>{String(eyebrow).toUpperCase()}</Text>}
        <Text accessibilityRole="header" style={styles.screenTitle}>{title}</Text>
        {!!subtitle && <Text style={styles.screenSubtitle}>{subtitle}</Text>}
      </View>
      {action ? <View style={styles.headerAction}>{action}</View> : null}
    </View>
  );
}

export function SectionHeader({ title, subtitle, action }) {
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionCopy}>
        <Text accessibilityRole="header" style={styles.sectionTitle}>{title}</Text>
        {!!subtitle && <Text style={styles.sectionSubtitle}>{subtitle}</Text>}
      </View>
      {action || null}
    </View>
  );
}

export function SurfaceCard({ children, style, inset = false }) {
  return <View style={[styles.surfaceCard, inset && styles.surfaceCardInset, style]}>{children}</View>;
}

export function MetricCard({ label, value, detail, icon }) {
  return (
    <View style={styles.metricCard}>
      {icon ? <View style={styles.metricIcon}>{typeof icon === 'string' ? <Text style={styles.metricIconText}>{icon}</Text> : icon}</View> : null}
      <Text style={styles.metricValue} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
      {!!detail && <Text style={styles.metricDetail}>{detail}</Text>}
    </View>
  );
}

export function StatusPill({ label, tone = 'neutral' }) {
  const toneStyle = tone === 'success' ? styles.pillSuccess
    : tone === 'warning' ? styles.pillWarning
    : tone === 'danger' ? styles.pillDanger
    : styles.pillNeutral;
  const textTone = tone === 'success' ? styles.pillSuccessText
    : tone === 'warning' ? styles.pillWarningText
    : tone === 'danger' ? styles.pillDangerText
    : styles.pillNeutralText;
  return <View style={[styles.statusPill, toneStyle]}><Text style={[styles.statusPillText, textTone]}>{label}</Text></View>;
}

export function IconTile({ children, tone = 'brand', size = 46 }) {
  return <View style={[styles.iconTile, tone === 'neutral' && styles.iconTileNeutral, { width: size, height: size, borderRadius: Math.round(size * 0.32) }]}>{children}</View>;
}

export function ActionButton({ label, onPress, loading = false, disabled = false, secondary = false, style }) {
  return (
    <TouchableOpacity
      accessibilityRole="button"
      activeOpacity={0.82}
      onPress={onPress}
      disabled={disabled || loading}
      style={[styles.actionButton, secondary && styles.actionButtonSecondary, (disabled || loading) && styles.actionButtonDisabled, style]}
    >
      {loading ? <ActivityIndicator color={secondary ? C.brand.primary : C.text.inverse} /> :
        <Text style={[styles.actionButtonText, secondary && styles.actionButtonTextSecondary]}>{label}</Text>}
    </TouchableOpacity>
  );
}

const styles = {
  screenHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 14, paddingTop: 4, paddingBottom: 8 },
  screenHeaderCompact: { paddingTop: 0, paddingBottom: 2 },
  screenHeaderCopy: { flex: 1, minWidth: 0, gap: 4 },
  eyebrow: { color: C.brand.primary, fontSize: 10, lineHeight: 14, fontWeight: '900', letterSpacing: 1.15 },
  screenTitle: { color: C.text.primary, fontSize: 29, lineHeight: 35, fontWeight: '900', letterSpacing: -0.75, flexShrink: 1 },
  screenSubtitle: { color: C.text.secondary, fontSize: 13, lineHeight: 19, fontWeight: '500' },
  headerAction: { flexShrink: 0, alignItems: 'center', justifyContent: 'center' },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12, marginTop: 5 },
  sectionCopy: { flex: 1, minWidth: 0, gap: 3 },
  sectionTitle: { color: C.text.primary, fontSize: 17, lineHeight: 23, fontWeight: '900', letterSpacing: -0.2 },
  sectionSubtitle: { color: C.text.secondary, fontSize: 12, lineHeight: 17 },
  surfaceCard: { backgroundColor: C.surface.base, borderWidth: 1, borderColor: C.border.subtle, borderRadius: R.xl, padding: 17, gap: 12, shadowColor: '#14251B', shadowOpacity: 0.055, shadowRadius: 13, shadowOffset: { width: 0, height: 5 }, elevation: 2 },
  surfaceCardInset: { backgroundColor: C.surface.subtle, borderColor: C.border.subtle, shadowOpacity: 0, elevation: 0 },
  metricCard: { flex: 1, minWidth: 96, minHeight: 104, backgroundColor: C.surface.base, borderWidth: 1, borderColor: C.border.subtle, borderRadius: R.lg, padding: 13, justifyContent: 'center', gap: 5, shadowColor: '#14251B', shadowOpacity: 0.04, shadowRadius: 10, shadowOffset: { width: 0, height: 3 }, elevation: 1 },
  metricIcon: { width: 28, height: 28, borderRadius: 9, backgroundColor: C.brand.soft, alignItems: 'center', justifyContent: 'center', marginBottom: 3 },
  metricIconText: { color: C.brand.primary, fontSize: 14, fontWeight: '900' },
  metricValue: { color: C.text.primary, fontSize: 23, lineHeight: 28, fontWeight: '900', letterSpacing: -0.4 },
  metricLabel: { color: C.text.secondary, fontSize: 11, lineHeight: 15, fontWeight: '800' },
  metricDetail: { color: C.text.muted, fontSize: 10, lineHeight: 14 },
  statusPill: { alignSelf: 'flex-start', borderRadius: R.pill, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 6 },
  statusPillText: { fontSize: 10, lineHeight: 13, fontWeight: '900' },
  pillSuccess: { backgroundColor: '#E8F5EC', borderColor: '#C8E6D2' },
  pillSuccessText: { color: '#147544' },
  pillWarning: { backgroundColor: '#FFF5E5', borderColor: '#F3DFB9' },
  pillWarningText: { color: '#94620F' },
  pillDanger: { backgroundColor: '#FCEDEA', borderColor: '#F0D0CA' },
  pillDangerText: { color: '#A53D31' },
  pillNeutral: { backgroundColor: C.surface.subtle, borderColor: C.border.subtle },
  pillNeutralText: { color: C.text.secondary },
  iconTile: { backgroundColor: C.brand.soft, alignItems: 'center', justifyContent: 'center' },
  iconTileNeutral: { backgroundColor: C.surface.subtle },
  actionButton: { minHeight: T.sizes.button, borderRadius: R.lg, paddingHorizontal: 18, backgroundColor: C.brand.primary, alignItems: 'center', justifyContent: 'center' },
  actionButtonSecondary: { backgroundColor: C.surface.base, borderWidth: 1, borderColor: C.border.strong },
  actionButtonDisabled: { opacity: 0.48 },
  actionButtonText: { color: C.text.inverse, fontSize: 14, fontWeight: '900' },
  actionButtonTextSecondary: { color: C.brand.primary }
};
