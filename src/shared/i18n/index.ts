import { I18n } from 'i18n-js';
import * as Localization from 'expo-localization';
import { translations } from './translations';

const i18n = new I18n(translations);

// Langue par défaut basée sur l'appareil, fallback FR
const deviceLocale = Localization.getLocales()[0]?.languageCode ?? 'fr';
i18n.locale = ['fr', 'es', 'en'].includes(deviceLocale) ? deviceLocale : 'en';
i18n.enableFallback = true;
i18n.defaultLocale = 'en';
// Les écrans remplacent eux-mêmes {{variable}} : ne pas écrire « [missing … value] ».
i18n.missingPlaceholder = (_i18n, placeholder) => placeholder;

export { i18n };
export { translations } from './translations';
export type { TranslationKey, Language } from './translations';
export { LanguageProvider, useLanguage, LANGUAGE_LABELS } from './LanguageContext';
