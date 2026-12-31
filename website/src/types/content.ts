export interface NavItem {
  label: string;
  to: string;
}

export interface FeatureItem {
  id: string;
  eyebrow: string;
  title: string;
  description: string;
  detail: string;
  mediaSrc?: string;
  mediaAlt: string;
  placeholderNote: string;
  surface: 'light' | 'dark';
}

export interface ShowcaseState {
  id: string;
  label: string;
  title: string;
  description: string;
  mediaSrc?: string;
  videoSrc?: string;
  placeholderNote: string;
}
