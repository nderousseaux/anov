export interface BoutiqueContent {
  image?: string | null;
  title_fr?: string;
  title_en?: string;
  title_de?: string;
  subtitle_fr?: string;
  subtitle_en?: string;
  subtitle_de?: string;
  productsIntroTitle_fr?: string;
  productsIntroTitle_en?: string;
  productsIntroTitle_de?: string;
  productsIntroSubtitle_fr?: string;
  productsIntroSubtitle_en?: string;
  productsIntroSubtitle_de?: string;
  products?: readonly Product[];
  gourmetOfferIntroTitle_fr?: string;
  gourmetOfferIntroTitle_en?: string;
  gourmetOfferIntroTitle_de?: string;
  gourmetOfferIntroSubtitle_fr?: string;
  gourmetOfferIntroSubtitle_en?: string;
  gourmetOfferIntroSubtitle_de?: string;
  gourmetOffers?: readonly GourmetOffer[];
  [key: string]: unknown;
}

export interface Product {
  id?: string;
  title_fr: string;
  title_en?: string;
  title_de?: string;
  description_fr?: string;
  description_en?: string;
  description_de?: string;
  price?: number | null;
  maxOrder?: number | null;
  isDeliverable: boolean;
  image?: string | null;
  alt_fr?: string;
  alt_en?: string;
  [key: string]: unknown;
}

export interface GourmetOffer {
  id?: string;
  title_fr: string;
  title_en?: string;
  title_de?: string;
  description_fr?: string;
  description_en?: string;
  description_de?: string;
  price?: number | null;
  image?: string | null;
  alt_fr?: string;
  alt_en?: string;
  alt_de?: string;
  [key: string]: unknown;
}
