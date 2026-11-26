export type WidgetLayout = 'grid' | 'list' | 'slider' | 'badge';
export type WidgetTheme = 'light' | 'dark' | 'minimal';
export type SchemaBusinessType = 'LocalBusiness' | 'ProfessionalService' | 'Store' | 'Organization';

export interface PluginGeneralSettings {
  // Titolo Unico & Identificazione Scheda Google (v1.3)
  title: string;
  businessName: string;
  defaultPlaceId: string;
  businessType: SchemaBusinessType;
  language: 'it' | 'en' | 'de' | 'fr' | 'es';
  cacheDays: number;
  multisiteSharedApiKey: boolean;
  multisiteAllowSiteOverride: boolean;

  // Opzioni Grafiche & di Visualizzazione Centralizzate (applicate sia al Widget sia allo Shortcode)
  minRating: number;
  defaultMinRating?: number;
  maxReviews: number;
  layout: WidgetLayout;
  columns: 2 | 3;
  theme: WidgetTheme;
  cardBgColor?: string;
  dateColor?: string;
  cardShadow: boolean;
  starSize: 'small' | 'medium' | 'large';
  showReadMore: boolean;
  excerptLength: number;
  showHeader: boolean;
  showAvatars: boolean;
  showDate: boolean;
  hideEmptyText: boolean;
  showWriteReviewBtn: boolean;
  enableSeoSchema: boolean;
}

// Alias per compatibilità con i componenti esistenti
export type PluginConfig = PluginGeneralSettings;
export type WidgetSettings = PluginGeneralSettings;

export interface GoogleReview {
  id: string;
  authorName: string;
  authorAvatar?: string;
  authorUrl: string;
  rating: 1 | 2 | 3 | 4 | 5;
  text: string;
  publishedAtIso: string;
  relativeTime: string;
  verifiedGuide?: boolean;
}

export interface MultisiteBlogNode {
  blogId: number;
  domain: string;
  path: string;
  siteTitle: string;
  placeId: string;
  usesNetworkApiKey: boolean;
  cachedReviewsCount: number;
  aggregateRating: number;
  totalGoogleReviews: number;
  cacheCreatedAt: string;
  cacheExpiresAt: string;
  cacheStatus: 'valid' | 'refreshing' | 'expired';
}

export interface ApiErrorLog {
  id: string;
  timestamp: string;
  blogId: number;
  domain: string;
  placeId: string;
  errorCode: string;
  errorMessage: string;
  httpStatus: number;
  endpoint: string;
  solution?: string;
  rawPayload?: string;
}

export interface PluginFile {
  path: string;
  filename: string;
  language: 'php' | 'css' | 'javascript' | 'text';
  description: string;
  content: string;
}

