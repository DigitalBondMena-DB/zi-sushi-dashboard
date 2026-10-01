export interface ITaxesSettings {
  id: number;
  taxes: number;
  tax_status: number; // 1 | 0
  services: number;
  service_status: number; // 1 | 0
  created_at?: string | null;
  updated_at?: string | null;
}

export interface ITaxesResponse {
  taxes?: ITaxesSettings;
  settings?: ITaxesSettings;
}

export interface IUpdateTaxesPayload {
  taxes: number;
  tax_status: number; // 1 | 0
  services: number;
  service_status: number; // 1 | 0
}
