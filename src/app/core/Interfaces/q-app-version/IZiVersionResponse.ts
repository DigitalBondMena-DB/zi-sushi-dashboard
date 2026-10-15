export interface IZiVersion {
  id: number;
  apple_version: string;
  android_version: string;
  android_under_review?: number;
  ios_under_review?: number;
  importance_status: number;
  created_at: string;
  updated_at: string;
}

export interface IZiVersionResponse {
  ZiVersion: IZiVersion;
}
