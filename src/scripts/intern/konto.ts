/**
 * Protokoll und Lernstand im Konto (Supabase). Lädt nur, wenn src/settings/konto.ts Zugangsdaten hat.
 * Tabellen und Zugriffsregeln: supabase/migrations/. Jede Person liest und schreibt nur ihre eigenen Zeilen –
 * das regelt die Datenbank, nicht dieses Skript.
 */
import { createClient, type AuthError, type SupabaseClient } from '@supabase/supabase-js';
import { eintragLesen, type Eintrag } from '../../lib/ueben';
import { konto } from '../../settings/konto';
import type { Speicher, Stand } from './speicher';

let client: SupabaseClient | undefined;
const sb = () => (client ??= createClient(konto.url, konto.schluessel, { auth: { storageKey: 'hornlab-konto' } }));

/** So viele Einträge holt eine Anfrage (Supabase liefert höchstens 1000 auf einmal) */
const SEITE = 1000;
const FELDER = 'id, tag, lektion, minuten, gefuehl, notiz, schmerz, ansatz';

/** Speicher der angemeldeten Person, null ohne Anmeldung */
export async function kontoSpeicher(): Promise<Speicher | null> {
  const { data } = await sb().auth.getSession();
  return data.session ? new KontoSpeicher(data.session.user.email ?? null) : null;
}

/** Code an eine Adresse mit Konto schicken. Ob es das Konto gibt, verrät die Seite nicht. */
export async function codeSchicken(email: string): Promise<void> {
  const { error } = await sb().auth.signInWithOtp({ email, options: { shouldCreateUser: false } });
  if (error && !unbekannt(error)) throw error;
}
export async function codePruefen(email: string, token: string): Promise<void> {
  const { error } = await sb().auth.verifyOtp({ email, token, type: 'email' });
  if (error) throw error;
}
const unbekannt = (e: AuthError) => ['otp_disabled', 'user_not_found', 'signup_disabled'].includes(e.code ?? '') || /signups not allowed/i.test(e.message);

class KontoSpeicher implements Speicher {
  readonly art = 'konto';
  constructor(readonly email: string | null) {}

  async laden(): Promise<Stand> {
    const [stand, eintraege] = await Promise.all([
      sb().from('lernstand').select('lektion, einwilligung_am').maybeSingle().throwOnError(),
      this.alle(),
    ]);
    return { eintraege, lektion: stand.data?.lektion ?? null, eingewilligt: !!stand.data?.einwilligung_am };
  }
  private async alle(): Promise<Eintrag[]> {
    const alle: Eintrag[] = [];
    for (let von = 0; ; von += SEITE) {
      const { data } = await sb().from('uebungsprotokoll').select(FELDER)
        .order('tag', { ascending: false }).order('angelegt_am', { ascending: false }).order('id')
        .range(von, von + SEITE - 1).throwOnError();
      alle.push(...data.map(eintragLesen).filter((e) => e !== null));
      if (data.length < SEITE) return alle;
    }
  }
  async lektionMerken(lektion: string) {
    await sb().from('lernstand').upsert({ lektion }, { onConflict: 'person' }).throwOnError();
  }
  async einwilligen() { await sb().rpc('einwilligen').throwOnError(); }
  async speichern(neue: Eintrag[]) {
    if (!neue.length) return 0;
    const { data } = await sb().from('uebungsprotokoll').upsert(neue, { onConflict: 'id', ignoreDuplicates: true }).select('id').throwOnError();
    return data.length;
  }
  async loeschen(id: string) { await sb().from('uebungsprotokoll').delete().eq('id', id).throwOnError(); }
  async allesLoeschen() { await sb().rpc('einwilligung_widerrufen').throwOnError(); }
  async abmelden() {
    const { error } = await sb().auth.signOut({ scope: 'local' });
    if (error) throw error;
  }
  async kontoLoeschen() {
    await sb().rpc('konto_loeschen').throwOnError();
    await sb().auth.signOut({ scope: 'local' }).catch(() => {});
  }
}
