export interface IOrderById {
  order: Order;
  orderdetails: Orderdetail[];
  order_combos?: OrderCombo[];
  pricing: Pricing;
}

export interface OrderComboInfo {
  id: number;
  pieces: number;
  prices: number;
  en_name: string;
  ar_name: string;
  status: number;
  created_at: string;
  updated_at: string;
  type: string;
  sort_order: number;
}

export interface OrderComboDetail {
  id: number;
  order_id: number;
  order_combo_id: number;
  product_id: number;
  product_piece_price_id: number | null;
  product_name: string | null;
  pieces: number | null;
  price: number;
  quantity: number;
  offer: number;
  state: number;
  en_choice_name: string | null;
  created_at: string;
  updated_at: string;
  is_limited_time?: boolean;
}

export interface OrderCombo {
  id: number;
  order_id: number;
  combo_id: number;
  combo_name: string;
  combo_value: number;
  pieces_limit: number;
  is_active: boolean;
  created_at: string;
  updated_at: string;
  combo: OrderComboInfo | null;
  details: OrderComboDetail[];
}

export interface Pricing {
  price_before_discount: number;
  discount: number;
  price_after_discount: number;
  sub_total_before_discount: number;
  sub_total_after_discount: number;
  taxes_value: number;
  taxes_money: number;
  service_value: number;
  service_money: number;
  delivry_value: number;
  combo: any | null;
  discounts: PricingDiscounts;
  applied_discounts: any[];
}

export interface PricingDiscounts {
  promo_code: {
    applied: boolean;
    id: number | null;
    name: string | null;
    amount: number;
  };
  voucher: {
    applied: boolean;
    id: number | null;
    amount: number;
  };
  happy_hours: {
    applied: boolean;
    amount: number;
  };
  zi_points: {
    applied: boolean;
    applied_points: number;
    amount: number;
  };
  app_discount: {
    applied: boolean;
    amount: number;
  };
}

export interface OrderDetailPricing {
  catalog_unit_price: number;
  unit_price: number;
  unit_price_after_discount: number;
  quantity: number;
  line_before_offer: number;
  offer_discount: number;
  price_before_discount: number;
  order_discount_share: number;
  discount: number;
  price_after_discount: number;
  tax_value: number;
  tax_money: number;
  price_after_discount_with_tax: number;
}

export interface Orderdetail {
  id: number;
  order_id: number;
  product_id: number;
  product_piece_price_id: number | null;
  product_name: string | null;
  pieces: null | number;
  price: number;
  quantity: number;
  offer: number;
  state: number;
  en_choice_name: string | null;
  created_at: string;
  updated_at: string;
  line_total?: number;
  pricing?: OrderDetailPricing;
  is_limited_time?: boolean;
}

export interface Order {
  id: number;
  user_id: number;
  branch_id: number;
  address_id: number;
  address_information: string | null;
  location_id: number | null;
  location_title: string | null;
  sub_location_id: number;
  promo_code_value: number;
  taxes_money: number;
  sub_location_title: string;
  total_price: number;
  taxes_value: number;
  delivry_value: number;
  zi_points_discount: string;
  happy_hours_discount: string;
  app_discount: string;
  zi_applied_points: number;
  zi_earned_points?: number;
  zi_final_spend?: number;
  voucher_id?: number | null;
  voucher_discount?: number;
  service_value: number;
  service_money: number;
  sub_total: number;
  confirmed_by_user: number;
  status: string;
  combo_id: number | null;
  combo_value: string | number;
  combo_name: string | null;
  promo_code_id: number | null;
  promo_code_name?: string | null;
  order_date: string;
  order_time: string | null;
  created_at: string;
  updated_at: string;
  date: string;
  time: string;
  can_reorder?: boolean;
  has_limited_time_offer?: boolean;
  has_limited_time_product?: boolean;
  is_limited_time?: boolean;
  user: User;
  sublocationinfo: Sublocationinfo;
  addressinfo: Addressinfo;
  promo: Promo | null;
  combo?: OrderComboInfo | null;
  order_combos?: OrderCombo[];
  note_text?: string | null;
}

export interface Promo {
  id: number;
  code: string;
  percentage: number;
  status: number;
  counter_use: number;
  created_at: string;
  updated_at: string;
}

export interface Addressinfo {
  id: number;
  user_id: number;
  location_id: number;
  sub_location_id: number;
  phone: string | null;
  address_type: string | null;
  address?: string;
  active_status?: number;
  created_at: string;
  updated_at: string;
}

export interface Sublocationinfo {
  id: number;
  en_sub_location: string;
  ar_sub_location: string;
  location_id: number;
  price: number;
  branch_id: number;
  status: number;
  created_at: string;
  updated_at: string;
}

export interface User {
  id: number;
  name: string;
  phone: string;
  email: string;
  email_verified_at: string | null;
  role: string;
  branch_id: number | null;
  google_id: string | null;
  apple_id: string | null;
  device_token: string | null;
  admin_status: number;
  deactive_status: number;
  delete_status: number;
  forget_code: string | null;
  verify_code: number | null;
  verify_status: string | null;
  created_at: string;
  updated_at: string;
}
