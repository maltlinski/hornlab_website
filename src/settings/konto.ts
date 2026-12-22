/**
 * Konten für den Übungsraum (Supabase, docs/intern.md#konten-einschalten).
 *
 * Solange beides leer ist, läuft der Übungsraum ohne Anmeldung und das Protokoll bleibt im Browser.
 * Der „publishable“ bzw. „anon“ Schlüssel darf öffentlich sein: Was er darf, regeln die Zugriffsregeln der Datenbank
 * (supabase/migrations/). Der „secret“ bzw. „service_role“ Schlüssel gehört nie hierher.
 */
export const konto = {
  url: import.meta.env.PUBLIC_SUPABASE_URL || '',
  schluessel: import.meta.env.PUBLIC_SUPABASE_ANON_KEY || '',
};
export const kontoAktiv = !!konto.url && !!konto.schluessel;
