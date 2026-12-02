import { ScrollView } from '@/shared/ui/Keyboard';
import React, { useEffect, useMemo, useState } from 'react';
import { View, StyleSheet, TouchableOpacity, Alert, ActivityIndicator, Platform, Switch } from 'react-native';
import { Text, TextInput } from '@/shared/ui/Text';
import { Stack, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useSunMode } from '@/shared/theme';
import { colors } from '@/shared/theme/colors';
import { DateSelector } from '@/features/beach/components/DateSelector';
import { BeachMap } from '@/features/beach/components/BeachMap';
import { useSunbeds } from '@/features/beach/hooks/useBeachData';
import { TimeSelector } from '@/features/restaurant/components/TimeSelector';
import { supabase } from '@/shared/lib/supabase';
import { apiCall } from '@/shared/lib/api';
import { PhoneInput } from '@/shared/ui/PhoneInput';
import { TableTagsInput, serializeTables } from '@/shared/ui/TableTagsInput';
import { formatLocalDate } from '@/shared/lib/date';
import type { Sunbed, BeachZone } from '@/shared/types';

type BookingType = 'beach' | 'restaurant';

export default function AdminBookingScreen() {
  const { theme } = useSunMode();
  const insets = useSafeAreaInsets();

  const [type, setType] = useState<BookingType>('beach');
  const [date, setDate] = useState(() => formatLocalDate(new Date()));
  const [guestName, setGuestName] = useState('');
  const [guestPhone, setGuestPhone] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [notes, setNotes] = useState('');
  const [tableNumbers, setTableNumbers] = useState<string[]>([]);
  const [guestCount, setGuestCount] = useState(1);
  const [time, setTime] = useState('12:00');
  const timeSlot: 'lunch' | 'dinner' = parseInt(time.split(':')[0]) < 18 ? 'lunch' : 'dinner';
  // Restaurant : sélection unique
  const [selectedId, setSelectedId] = useState<string | null>(null);
  // Plage : sélection multiple de transats
  const [selectedSunbedIds, setSelectedSunbedIds] = useState<Set<string>>(new Set());

  // Résa "pour un ami" : demander le paiement (lien Stripe) — plage uniquement.
  const [requestPayment, setRequestPayment] = useState(false);
  const [payAmount, setPayAmount] = useState('');

  // Beach: réutilise le même hook + carte que les clients
  const { sunbeds, loading: beachLoading } = useSunbeds(date);

  // Prix suggéré = somme des base_price des transats sélectionnés (éditable).
  const suggestedPrice = useMemo(() => {
    if (type !== 'beach') return 0;
    return [...selectedSunbedIds].reduce((sum, id) => {
      const sb = sunbeds.find((s: any) => s.id === id);
      return sum + (sb?.zone?.base_price ?? 0);
    }, 0);
  }, [selectedSunbedIds, sunbeds, type]);

  const [submitting, setSubmitting] = useState(false);

  // Reset sélection quand on change de type ou date
  useEffect(() => {
    setSelectedId(null);
    setSelectedSunbedIds(new Set());
  }, [date, type, time]);

  // Auto-remplissage client : quand on saisit un téléphone déjà connu, on
  // retrouve le nom + l'email d'une résa précédente (plage ou resto) pour ne
  // pas ressaisir. On ne remplit QUE les champs encore vides (pas d'écrasement
  // de ce que l'admin vient de taper). Débounce 500 ms.
  useEffect(() => {
    const phone = guestPhone.trim();
    if (phone.length < 8) return;
    let active = true;
    const t = setTimeout(async () => {
      for (const tbl of ['beach_reservations', 'restaurant_reservations']) {
        const { data } = await supabase
          .from(tbl)
          .select('guest_name, guest_email')
          .eq('guest_phone', phone)
          .not('guest_name', 'is', null)
          .order('created_at', { ascending: false })
          .limit(1)
          .maybeSingle();
        if (!active) return;
        if (data?.guest_name) {
          setGuestName((prev) => (prev.trim() ? prev : data.guest_name));
          if (data.guest_email) setGuestEmail((prev) => (prev.trim() ? prev : data.guest_email));
          return;
        }
      }
    }, 500);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [guestPhone]);

  const handleSelectSunbed = (sunbed: Sunbed & { zone: BeachZone } & { isReserved: boolean }) => {
    if (sunbed.isReserved) return;
    setSelectedSunbedIds((prev) => {
      const next = new Set(prev);
      if (next.has(sunbed.id)) {
        next.delete(sunbed.id);
      } else {
        next.add(sunbed.id);
      }
      return next;
    });
  };

  const handleReservedPress = async (sunbed: Sunbed & { zone: BeachZone } & { isReserved: boolean }) => {
    // Trouver la liaison active pour ce transat
    const { data: link } = await supabase
      .from('beach_reservation_sunbeds')
      .select('reservation_id')
      .eq('sunbed_id', sunbed.id)
      .eq('date', date)
      .in('status', ['confirmed', 'checked_in'])
      .maybeSingle();

    if (!link) {
      Alert.alert('Erreur', 'Aucune réservation trouvée pour ce transat');
      return;
    }

    const { data: res } = await supabase
      .from('beach_reservations')
      .select('id, status, guest_count, guest_name, guest_phone, special_requests, profile:profiles(full_name)')
      .eq('id', link.reservation_id)
      .maybeSingle();

    if (!res) {
      Alert.alert('Erreur', 'Réservation introuvable');
      return;
    }

    const clientName = (res as any).guest_name || (res as any).profile?.full_name || res.special_requests || 'Client';
    const statusLabel = res.status === 'checked_in' ? 'check-in fait' : 'confirmé';

    Alert.alert(
      `Transat ${sunbed.label}`,
      `Réservé par ${clientName}\nStatut : ${statusLabel}\n${res.guest_count} pers.`,
      [
        { text: 'Fermer', style: 'cancel' },
        {
          text: 'Libérer la réservation',
          style: 'destructive',
          onPress: async () => {
            await supabase
              .from('beach_reservations')
              .update({ status: 'completed' })
              .eq('id', res.id);
            await supabase
              .from('beach_reservation_sunbeds')
              .update({ status: 'completed' })
              .eq('reservation_id', res.id);
            Alert.alert('Réservation libérée', `Tous les transats associés sont libres.`);
          },
        },
      ],
    );
  };

  const handleSubmit = async () => {
    const sunbedIds = Array.from(selectedSunbedIds);
    if (type === 'beach' && sunbedIds.length === 0) {
      Alert.alert('Erreur', 'Sélectionnez au moins un transat');
      return;
    }

    const name = guestName.trim();
    const phone = guestPhone.trim();
    const email = guestEmail.trim();

    if (!name) {
      Alert.alert('Erreur', "Nom de l'invité requis");
      return;
    }
    if (!phone) {
      Alert.alert('Erreur', "Numéro de téléphone requis");
      return;
    }

    const amountNum = type === 'beach' && requestPayment ? (parseFloat(payAmount.replace(',', '.')) || 0) : 0;
    if (type === 'beach' && requestPayment && amountNum <= 0) {
      Alert.alert('Montant requis', "Indique le montant à payer par l'ami (€).");
      return;
    }

    setSubmitting(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('Non connecté');

      const guestFields = {
        guest_name: name,
        guest_phone: phone,
        guest_email: email || null,
        notes: notes.trim() || null,
      };

      let reservationId: string;

      if (type === 'beach') {
        // Une seule réservation avec N transats liés via la table de liaison
        const { data: newRes, error: resError } = await supabase
          .from('beach_reservations')
          .insert({
            user_id: user.id,
            sunbed_id: sunbedIds[0],
            secondary_sunbed_id: null,
            date,
            status: 'confirmed',
            total_price: amountNum,
            deposit_amount: amountNum,
            deposit_paid: !requestPayment,
            guest_payment_requested: requestPayment,
            guest_confirmed: false, // l'ami confirme via le lien (paiement OU bouton "je confirme")
            guest_count: guestCount,
            special_requests: 'Réservation admin',
            ...guestFields,
          })
          .select()
          .single();
        if (resError) throw new Error(resError.message);

        const linkRows = sunbedIds.map((id) => ({
          reservation_id: newRes.id,
          sunbed_id: id,
          date,
          status: 'confirmed',
        }));
        const { error: linkError } = await supabase
          .from('beach_reservation_sunbeds')
          .insert(linkRows);
        if (linkError) {
          await supabase.from('beach_reservations').delete().eq('id', newRes.id);
          throw new Error(linkError.message);
        }
        reservationId = newRes.id;
      } else {
        const { data: newRes, error } = await supabase
          .from('restaurant_reservations')
          .insert({
            user_id: user.id,
            table_id: null,
            table_numbers: serializeTables(tableNumbers),
            date,
            time,
            time_slot: timeSlot,
            status: 'confirmed',
            deposit_amount: 0,
            deposit_paid: true,
            guest_count: guestCount,
            special_requests: 'Réservation admin',
            ...guestFields,
          })
          .select()
          .single();
        if (error) throw new Error(error.message);
        reservationId = newRes.id;
      }

      // Prévenir l'invité (WhatsApp sur guest_phone + email sur guest_email).
      // Fire-and-forget : ne pas bloquer/échouer la création si la notif échoue.
      apiCall('/api/notifications/booking-confirmed', { type, reservationId }).catch(() => {});

      const summary = type === 'beach'
        ? `${sunbedIds.length} transat${sunbedIds.length > 1 ? 's' : ''} bloqué${sunbedIds.length > 1 ? 's' : ''} pour ${name}`
        : `Réservation pour ${guestCount} pers. — ${name}`;

      Alert.alert(
        'Réservation créée',
        summary,
        [{ text: 'OK', onPress: () => router.back() }],
      );
    } catch (err: any) {
      Alert.alert('Erreur', err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View
      style={[styles.screen, { backgroundColor: theme.background }]}
    >
      <Stack.Screen
        options={{
          title: 'Réservation admin',
          headerShown: true,
          headerLeft: () => (
            <TouchableOpacity onPress={() => router.back()} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Ionicons name="arrow-back" size={24} color={theme.text} />
            </TouchableOpacity>
          ),
        }}
      />

      <ScrollView
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        contentContainerStyle={{ paddingBottom: 20 }}
        showsVerticalScrollIndicator={false}
      >

      {/* Top section: type, name, date, guests */}
      <View style={styles.topSection}>
        {/* Type */}
        <View style={styles.row}>
          <TouchableOpacity
            onPress={() => setType('beach')}
            style={[
              styles.chip,
              {
                backgroundColor: type === 'beach' ? colors.terracotta : theme.card,
                borderColor: type === 'beach' ? colors.terracotta : theme.cardBorder,
              },
            ]}
          >
            <Ionicons name="umbrella" size={16} color={type === 'beach' ? colors.white : theme.textSecondary} />
            <Text style={[styles.chipText, { color: type === 'beach' ? colors.white : theme.textSecondary }]}>
              Plage
            </Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => setType('restaurant')}
            style={[
              styles.chip,
              {
                backgroundColor: type === 'restaurant' ? colors.deepSea : theme.card,
                borderColor: type === 'restaurant' ? colors.deepSea : theme.cardBorder,
              },
            ]}
          >
            <Ionicons name="restaurant" size={16} color={type === 'restaurant' ? colors.white : theme.textSecondary} />
            <Text style={[styles.chipText, { color: type === 'restaurant' ? colors.white : theme.textSecondary }]}>
              Restaurant
            </Text>
          </TouchableOpacity>
        </View>

        {/* Nom + personnes sur la même ligne */}
        <View style={styles.nameRow}>
          <TextInput
            style={[styles.input, { flex: 1, color: theme.text, backgroundColor: theme.card, borderColor: theme.cardBorder }]}
            placeholder="Nom de l'invité"
            placeholderTextColor={theme.textSecondary}
            value={guestName}
            onChangeText={setGuestName}
          />
          <View style={styles.counterRow}>
            <TouchableOpacity
              onPress={() => setGuestCount(Math.max(1, guestCount - 1))}
              style={[styles.counterBtn, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}
            >
              <Ionicons name="remove" size={18} color={theme.text} />
            </TouchableOpacity>
            <Text style={[styles.counterValue, { color: theme.text }]}>{guestCount}</Text>
            <TouchableOpacity
              onPress={() => setGuestCount(Math.min(99, guestCount + 1))}
              style={[styles.counterBtn, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}
            >
              <Ionicons name="add" size={18} color={theme.text} />
            </TouchableOpacity>
          </View>
        </View>

        <PhoneInput
          value={guestPhone}
          onChangeText={setGuestPhone}
          containerStyle={{ marginTop: 8, marginBottom: 0, marginHorizontal: 20 }}
        />

        <TextInput
          style={[styles.input, { color: theme.text, backgroundColor: theme.card, borderColor: theme.cardBorder, marginTop: 8, marginHorizontal: 20 }]}
          placeholder="Email (optionnel)"
          placeholderTextColor={theme.textSecondary}
          value={guestEmail}
          onChangeText={setGuestEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoComplete="email"
        />

        <TextInput
          style={[styles.input, {
            color: theme.text, backgroundColor: theme.card, borderColor: theme.cardBorder,
            marginTop: 8, marginHorizontal: 20, minHeight: 72, textAlignVertical: 'top', paddingTop: 12,
          }]}
          placeholder="Notes (allergies, demandes particulières…)"
          placeholderTextColor={theme.textSecondary}
          value={notes}
          onChangeText={setNotes}
          multiline
        />

        {/* Demander le paiement à l'ami (plage) */}
        {type === 'beach' && (
          <View style={{ marginTop: 12, marginHorizontal: 20, padding: 14, borderRadius: 24, backgroundColor: theme.card, borderWidth: 1, borderColor: theme.cardBorder, gap: 8 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
              <View style={{ flex: 1, paddingRight: 10 }}>
                <Text style={{ color: theme.text, fontWeight: '700' }}>Demander le paiement à l'ami</Text>
                <Text style={{ color: theme.textSecondary, fontSize: 12, marginTop: 2 }}>
                  Envoie un lien de paiement (email + WhatsApp). Payer = confirmer.
                </Text>
              </View>
              <Switch
                value={requestPayment}
                onValueChange={(v) => { setRequestPayment(v); if (v && !payAmount) setPayAmount(suggestedPrice ? String(suggestedPrice) : ''); }}
                trackColor={{ true: colors.sage, false: 'rgba(120,120,120,0.4)' }}
              />
            </View>
            {requestPayment && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                <TextInput
                  style={[styles.input, { flex: 1, color: theme.text, backgroundColor: theme.background, borderColor: theme.cardBorder }]}
                  placeholder="Montant à payer (€)"
                  placeholderTextColor={theme.textSecondary}
                  value={payAmount}
                  onChangeText={setPayAmount}
                  keyboardType="decimal-pad"
                />
                {suggestedPrice > 0 && (
                  <TouchableOpacity onPress={() => setPayAmount(String(suggestedPrice))}>
                    <Text style={{ color: colors.sage, fontSize: 12, fontWeight: '700' }}>Suggéré : {suggestedPrice}€</Text>
                  </TouchableOpacity>
                )}
              </View>
            )}
          </View>
        )}

        {/* Date */}
        <DateSelector selectedDate={date} onSelect={setDate} />

        {/* Heure + tables (restaurant) */}
        {type === 'restaurant' && (
          <>
            <TimeSelector selectedTime={time} selectedDate={date} onSelect={setTime} />
            <View style={{ marginTop: 12 }}>
              <TableTagsInput tables={tableNumbers} onChange={setTableNumbers} label="Tables (plusieurs possibles si collées)" />
            </View>
          </>
        )}
      </View>

      {/* Beach: carte identique aux clients */}
      {type === 'beach' && (
        <View style={styles.mapSection}>
          {beachLoading ? (
            <View style={styles.centered}>
              <ActivityIndicator size="large" color={theme.accent} />
            </View>
          ) : (
            <BeachMap
              sunbeds={sunbeds}
              selectedId={null}
              selectedIds={selectedSunbedIds}
              onSelect={handleSelectSunbed}
              onReservedPress={handleReservedPress}
            />
          )}
        </View>
      )}

      {/* Restaurant : pas de sélection de table — la salle attribue sur place */}
      {type === 'restaurant' && (
        <View style={[styles.restaurantInfo, { backgroundColor: theme.card, borderColor: theme.cardBorder }]}>
          <Ionicons name="information-circle-outline" size={18} color={theme.accent} />
          <Text style={[styles.restaurantInfoText, { color: theme.text }]}>
            La table sera attribuée à l'arrivée par la salle.
          </Text>
        </View>
      )}

      </ScrollView>

      {/* Bouton confirmer — fixé en bas */}
      {((type === 'beach' && selectedSunbedIds.size > 0) || type === 'restaurant') && (
        <View style={[styles.bottomBar, { paddingBottom: insets.bottom + 12, backgroundColor: theme.background }]}>
          {type === 'beach' && (
            <Text style={[styles.selectedLabel, { color: theme.text }]}>
              {(() => {
                const labels = sunbeds
                  .filter((sb) => selectedSunbedIds.has(sb.id))
                  .map((sb) => sb.label)
                  .join(', ');
                return `${selectedSunbedIds.size} transat${selectedSunbedIds.size > 1 ? 's' : ''} : ${labels}`;
              })()}
            </Text>
          )}
          {type === 'restaurant' && (
            <Text style={[styles.selectedLabel, { color: theme.text }]}>
              {guestCount} pers. — {time.replace(':', 'h')}
            </Text>
          )}
          <TouchableOpacity
            style={[
              styles.submitBtn,
              { backgroundColor: type === 'beach' ? colors.terracotta : colors.deepSea },
            ]}
            onPress={handleSubmit}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <>
                <Ionicons name="checkmark-circle" size={20} color={colors.white} />
                <Text style={styles.submitText}>
                  {type === 'beach' && selectedSunbedIds.size > 1
                    ? `Bloquer ${selectedSunbedIds.size} transats`
                    : 'Bloquer gratuitement'}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  restaurantInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 20,
    marginTop: 12,
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
  },
  restaurantInfoText: { flex: 1, fontSize: 13, fontWeight: '500' },
  topSection: { gap: 10, paddingTop: 8, paddingBottom: 4 },
  row: { flexDirection: 'row', gap: 10, paddingHorizontal: 20 },
  chip: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
  },
  chipText: { fontSize: 14, fontWeight: '600' },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
  },
  counterRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  counterBtn: {
    width: 36,
    height: 36,
    borderRadius: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  counterValue: { fontSize: 18, fontWeight: '700', minWidth: 24, textAlign: 'center' },
  mapSection: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  tableList: { paddingHorizontal: 20, paddingTop: 12 },
  emptyText: { fontSize: 13, textAlign: 'center', marginTop: 20 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  slotBtn: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    minWidth: 80,
  },
  slotLabel: { fontSize: 14, fontWeight: '700' },
  slotSub: { fontSize: 11, marginTop: 2 },
  bottomBar: {
    paddingTop: 12,
    paddingHorizontal: 20,
    borderTopWidth: 1,
    borderTopColor: 'rgba(0,0,0,0.05)',
  },
  selectedLabel: {
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
    marginBottom: 8,
  },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderRadius: 14,
  },
  submitText: { fontSize: 16, fontWeight: '700', color: '#FFFFFF' },
});
