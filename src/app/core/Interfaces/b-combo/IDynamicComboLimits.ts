export type ComboType = 'free_choice' | 'half_mirror';

export type SortDirection = 'asc' | 'desc';

export interface IPaginationMeta {
  current_page: number;
  per_page: number;
  total: number;
  last_page: number;
}

export interface IComboSummary {
  id: number;
  en_name: string;
  ar_name?: string;
  pieces: number;
  prices?: number;
  status?: number;
  type?: ComboType | string;
  sort_order?: number | null;
}

export interface IComboUpsertPayload {
  en_name: string;
  ar_name: string;
  pieces: number;
  prices: number;
  status: 0 | 1;
  type: ComboType;
  sort_order: number;
}

// ---------- Category Limits ----------

export type CategoryLimitFilter =
  | 'all'
  | 'enabled'
  | 'unlimited'
  | 'excluded'
  | 'limited'
  | 'grouped';

export type CategoryLimitSortBy =
  | 'category_id'
  | 'en_name'
  | 'ar_name'
  | 'limit_count'
  | 'category_state'
  | 'limit_enabled';

export interface ICategoryLimitQueryParams {
  search?: string;
  filter?: CategoryLimitFilter;
  sort_by?: CategoryLimitSortBy;
  sort_dir?: SortDirection;
  page?: number;
  per_page?: number;
}

export interface ICategoryLimitRow {
  offer_id: number | null;
  category_id: number;
  en_name: string;
  ar_name: string;
  category_state: number;
  limit_enabled: boolean;
  limit_count: number | null;
  is_excluded: boolean;
  limit_group: string | null;
  is_grouped: boolean;
  read_only: boolean;
}

export interface ICategoryLimitsResponse {
  combo?: IComboSummary;
  categories?: ICategoryLimitRow[];
  limits?: ICategoryLimitRow[];
  data?: ICategoryLimitRow[];
  total?: number;
  pagination?: IPaginationMeta | null;
}

export interface ICategoryLimitSyncItem {
  category_id: number;
  limit_enabled: boolean;
  limit_count: number | null;
}

export interface ICategoryLimitsSyncPayload {
  apply_to_type: ComboType | null;
  limits: ICategoryLimitSyncItem[];
}

// ---------- Item Limits ----------

export type ItemLimitFilter =
  | 'all'
  | 'enabled'
  | 'unlimited'
  | 'excluded'
  | 'limited';

export type ItemLimitSortBy =
  | 'product_id'
  | 'en_food_name'
  | 'ar_food_name'
  | 'category_en_name'
  | 'limit_count'
  | 'limit_enabled';

export interface IItemLimitQueryParams {
  search?: string;
  category_id?: number | null;
  filter?: ItemLimitFilter;
  sort_by?: ItemLimitSortBy;
  sort_dir?: SortDirection;
  page?: number;
  per_page?: number;
}

export interface IItemLimitRow {
  offer_id?: number | null;
  product_id: number;
  en_food_name: string;
  ar_food_name: string;
  category_id?: number | null;
  category_en_name?: string;
  category_ar_name?: string;
  pieces?: (number | string)[];
  limit_enabled: boolean;
  limit_count: number | null;
  is_excluded: boolean;
}

export interface IItemLimitsResponse {
  combo?: IComboSummary;
  items?: IItemLimitRow[];
  products?: IItemLimitRow[];
  limits?: IItemLimitRow[];
  data?: IItemLimitRow[];
  total?: number;
  pagination?: IPaginationMeta | null;
}

export interface IItemLimitsAddPayload {
  apply_to_type: ComboType | null;
  product_ids: number[];
  limit_count: number;
}

export interface IItemLimitSyncItem {
  product_id: number;
  limit_enabled: boolean;
  limit_count: number | null;
}

export interface IItemLimitsSyncPayload {
  apply_to_type: ComboType | null;
  limits: IItemLimitSyncItem[];
}

// ---------- Group Limits ----------

export type GroupLimitFilter = 'all' | 'active' | 'inactive';

export type GroupLimitSortBy =
  | 'latest_id'
  | 'limit_group'
  | 'limit_count'
  | 'status';

export interface IGroupLimitQueryParams {
  search?: string;
  filter?: GroupLimitFilter;
  sort_by?: GroupLimitSortBy;
  sort_dir?: SortDirection;
  page?: number;
  per_page?: number;
}

export interface IGroupCategoryOption {
  category_id: number;
  id?: number;
  en_name: string;
  ar_name: string;
}

export interface IGroupLimitRow {
  latest_id: number;
  limit_group: string;
  limit_count: number;
  status: boolean;
  category_ids: number[];
  categories: IGroupCategoryOption[];
}

export interface IGroupLimitsResponse {
  combo?: IComboSummary;
  groups?: IGroupLimitRow[];
  data?: IGroupLimitRow[];
  available_categories?: IGroupCategoryOption[];
  total?: number;
  pagination?: IPaginationMeta | null;
}

export interface IGroupLimitAddPayload {
  apply_to_type: ComboType | null;
  limit_count: number;
  category_ids: number[];
  limit_group?: string;
}

export interface IGroupLimitSyncItem {
  limit_group: string;
  limit_count: number;
  category_ids: number[];
  status?: boolean;
}

export interface IGroupLimitsSyncPayload {
  apply_to_type: ComboType | null;
  groups: IGroupLimitSyncItem[];
}

export interface IApiMutationResponse {
  status?: boolean;
  message?: string;
}
