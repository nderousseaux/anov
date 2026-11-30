// Types for Keystatic content

export interface HistoryContent {
  [key: string]: unknown;
  introTitle?: string;
  introText1?: string;
  introText2?: string;
  chefImage?: string | null;
  chefName?: string;
  chefText1?: string;
  chefText2?: string;
  visionTitle?: string;
  visionText1?: string;
  visionText2?: string;
  visionText3?: string;
  visionImage1?: string | null;
  visionImage2?: string | null;
  points?: Array<{
    label?: string;
    latitude?: number | null;
    longitude?: number | null;
    image?: string | null;
    title_fr?: string;
    title_en?: string;
    title_de?: string;
    description_fr?: string;
    description_en?: string;
    description_de?: string;
    url?: string;
  }>;
  besanconLabel?: string;
  besanconImage?: string | null;
  besanconUrl?: string;
  productsTitle?: string;
  productsText1?: string;
  productsText2?: string;
  teamImage?: string | null;
  teamTitle?: string;
  teamText1?: string;
  teamText2?: string;
  teamText3?: string;
  wineTitle?: string;
  wineText1?: string;
  wineText2?: string;
  wineText3?: string;
  wineImage?: string | null;
  gestureTitle?: string;
  gestureText?: string;
  engagementTitle?: string;
  engagementText1?: string;
  engagementText2?: string;
}
