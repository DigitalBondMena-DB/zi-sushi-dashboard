export interface ILimitedTimeOffersSettings {
  id?: number;
  day_of_month: number;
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
  data?: ILimitedTimeOffersSettings;
  settings?: ILimitedTimeOffersSettings;
  day_of_month?: number;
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
  day_of_month: number;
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
