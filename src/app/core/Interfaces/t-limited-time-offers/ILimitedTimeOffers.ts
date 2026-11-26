export interface ILimitedTimeOffersSettings {
  id?: number;
  day_of_month?: number;
  days_of_month?: number[];
  start_time: string;
  end_time: string;
  is_active: boolean | number | string;
  title_en: string;
  title_ar: string;
  description_en: string;
  description_ar: string;
  banner_image?: string | null;
  countdown_seconds?: number | null;
  category_id?: number | null;
  created_at?: string | null;
  updated_at?: string | null;
}

export interface ILimitedTimeOffersResponse {
  success?: boolean;
  data?: ILimitedTimeOffersSettings;
  settings?: ILimitedTimeOffersSettings;
  details?: ILimitedTimeOffersSettings;
  day_of_month?: number;
  days_of_month?: number[];
  start_time?: string;
  end_time?: string;
  is_active?: boolean | number | string;
  title_en?: string;
  title_ar?: string;
  description_en?: string;
  description_ar?: string;
  [key: string]: any;
}

export interface IUpdateLimitedTimeOffersPayload {
  days_of_month: number[];
  day_of_month?: number;
  start_time: string;
  end_time: string;
  is_active: boolean | number | string;
  title_en: string;
  title_ar: string;
  description_en: string;
  description_ar: string;
  [key: string]: any;
}

export interface IToggleLimitedTimeOffersResponse {
  message?: string;
  is_active?: boolean | number | string;
  data?: any;
  status?: boolean | string;
  [key: string]: any;
}

export interface IHotBoxOffer {
  id: number;
  discount_percentage: number;
  start_time: string;
  end_time: string;
  is_active: boolean | number;
  title_en: string | null;
  title_ar: string | null;
  dates: string[];
  [key: string]: any;
}

export interface IHotBoxOffersResponse {
  success: boolean;
  offers: IHotBoxOffer[];
  message?: string;
  [key: string]: any;
}

export interface IUpdateHotBoxOfferPayload {
  apply_to: string;
  discount_percentage: number;
  from_date: string;
  to_date: string;
  start_time: string;
  end_time: string;
  is_active: boolean;
}
