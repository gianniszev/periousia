'use strict';
// Τι έχουν μέσα τα ETF: % ανά χώρα και οι 10 μεγαλύτερες εταιρείες. Θέλει ανανέωση με το χέρι, 1-2 φορές τον χρόνο.
// Πηγές: Vanguard factsheets (fund-docs.vanguard.com), 30/11/2026. LYMH: justetf.com, FR0010405431, 25/08/2026.
// Στο LYMH μετράει όλο ως Ελλάδα (δείκτης MSCI Greece), κι ας έχουν δύο εταιρείες την έδρα τους αλλού.
const FUNDS = {
  VUAA: { date: '2026-11-30', countries: { US: 100 },
    top: { Apple: 8.2, NVIDIA: 5.8, Microsoft: 5.7, Alphabet: 4.9, Amazon: 4.0, Broadcom: 2.4, 'Meta Platforms': 2.2, Tesla: 1.8, 'Eli Lilly': 1.8, 'Berkshire Hathaway': 1.7 } },
  VWCE: { date: '2026-11-30', countries: { US: 62.9, JP: 5.9, GB: 3.2, TW: 3.1, CA: 3.0, CN: 2.3, CH: 2.1, KR: 2.1, FR: 2.0, IN: 1.8 },
    top: { Apple: 5.1, Microsoft: 3.6, NVIDIA: 3.5, Alphabet: 3.1, Amazon: 2.5, TSMC: 1.7, Broadcom: 1.5, 'Meta Platforms': 1.4, Tesla: 1.2, 'Eli Lilly': 1.1 } },
  LYMH: { date: '2026-08-25', countries: { GR: 100 },
    top: { 'National Bank of Greece': 15.63, Eurobank: 12.83, 'Coca-Cola HBC': 12.32, 'Piraeus Bank': 12.27, 'Alpha Bank': 8.44, 'PPC (ΔΕΗ)': 7.01, 'Motor Oil': 4.13, 'GEK Terna': 3.92, Jumbo: 3.41, 'OTE': 3.20 } },
};
// Ίδιο χαρτοφυλάκιο, άλλη μορφή του ίδιου ETF
const FUND_ALIAS = { VUSA: 'VUAA', VUSD: 'VUAA', VWRL: 'VWCE', VWRA: 'VWCE', VWRD: 'VWCE' };
// Μετοχές: η χώρα βγαίνει από το χρηματιστήριο (η κατάληξη στο σύμβολο, χωρίς κατάληξη = Αμερική)
const EXCHANGE_COUNTRY = { '': 'US', AT: 'GR', DE: 'DE', F: 'DE', PA: 'FR', AS: 'NL', MI: 'IT', MC: 'ES', L: 'GB', SW: 'CH', BR: 'BE', LS: 'PT', VI: 'AT', ST: 'SE', CO: 'DK', OL: 'NO', HE: 'FI', TO: 'CA', T: 'JP', HK: 'HK' };
// Ίδιο όνομα με τα ETF παραπάνω, για να αθροίζονται
const COMPANY = { AAPL: 'Apple', NVDA: 'NVIDIA', MSFT: 'Microsoft', GOOGL: 'Alphabet', GOOG: 'Alphabet', AMZN: 'Amazon', AVGO: 'Broadcom', META: 'Meta Platforms', TSLA: 'Tesla', LLY: 'Eli Lilly', 'BRK-B': 'Berkshire Hathaway', TSM: 'TSMC' };
