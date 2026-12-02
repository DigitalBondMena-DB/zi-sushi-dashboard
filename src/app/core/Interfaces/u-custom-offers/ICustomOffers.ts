export type CustomOfferScheduleType = 'weekdays' | 'month_day' | 'date' | 'range';

export interface ICustomOfferCategory {
  category_id: number;
  en_name: string;
  ar_name: string;
}

export interface ICustomOfferExcludedProduct {
  product_id: number;
  en_food_name: string;
  ar_food_name: string;
  category_id: number;
}

export interface ICustomOfferCombo {
  id?: number;
  combo_id?: number;
  en_name?: string;
  ar_name?: string;
  pieces?: number;
  prices?: number;
}

export interface ICustomOffer {
  id: number;
  title_en: string;
  title_ar: string;
  discount_percentage: number;
  schedule_type: CustomOfferScheduleType;
  days: number[] | null;
  days_of_month?: number[] | null;
  day_of_month?: number[] | number | null;
  start_date: string | null;
  end_date: string | null;
  start_time: string;
  end_time: string;
  is_active: boolean;
  apply_tax: boolean;
  apply_service: boolean;
  show_on_home?: boolean;
  include_half_mirror: boolean;
  categories: ICustomOfferCategory[];
  excluded_products: ICustomOfferExcludedProduct[];
  combos?: Array<ICustomOfferCombo | number>;
  compos?: Array<ICustomOfferCombo | number>;
  combo_ids?: number[];
}

export interface ICustomOffersListResponse {
  success: boolean;
  is_enabled: boolean;
  banner_enabled: boolean;
  offers: ICustomOffer[];
}

export interface ICustomOfferDetailsResponse {
  success: boolean;
  message?: string;
  offer?: ICustomOffer;
}

export interface ICustomOfferPayload {
  title_en: string;
  title_ar: string;
  discount_percentage: number;
  schedule_type: CustomOfferScheduleType;
  days?: number[];
  days_of_month?: number[];
  start_date?: string;
  end_date?: string;
  start_time: string;
  end_time: string;
  is_active: boolean;
  apply_tax: boolean;
  apply_service: boolean;
  show_on_home: boolean;
  include_half_mirror: boolean;
  category_ids: number[];
  excluded_product_ids?: number[];
  combo_ids?: number[];
}

export interface ICustomOfferMutationResponse {
  success: boolean;
  message: string;
  offer: ICustomOffer;
}

export interface IToggleCustomOfferResponse {
  success: boolean;
  message: string;
  is_active: boolean;
  offer: {
    id: number;
    is_active: boolean;
  };
}

export interface IToggleZiExclusiveResponse {
  success: boolean;
  message: string;
  is_enabled: boolean;
}

export interface IDeleteCustomOfferResponse {
  success: boolean;
  message: string;
}

export interface ICustomOfferBanner {
  image_en: string | null;
  image_ar: string | null;
  banner_image_en?: string | null;
  banner_image_ar?: string | null;
  image?: string | null;
  title_en?: string | null;
  title_ar?: string | null;
  text_en?: string | null;
  text_ar?: string | null;
}

export interface ICustomOfferBannerResponse {
  success: boolean;
  message?: string;
  is_enabled: boolean;
  banner_enabled: boolean;
  banner: ICustomOfferBanner | null;
}

export interface IToggleCustomOfferBannerResponse {
  success: boolean;
  message?: string;
  banner_enabled: boolean;
  banner: ICustomOfferBanner | null;
}
