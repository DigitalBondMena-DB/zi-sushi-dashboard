import { HttpClient, HttpParams } from "@angular/common/http";
import { inject, Injectable } from "@angular/core";
import { WEB_SITE_BASE_URL } from "../../constants/WEB_SITE_BASE_UTL";
import { IAddComboResponse } from "../../Interfaces/b-combo/IAddComboResponse";
import { IAddNewLimitResponse } from "../../Interfaces/b-combo/IAddNewLimitResponse";
import { IGetAllComboOffers } from "../../Interfaces/b-combo/IGetAllComboOffers";
import { IGetComboOfferById } from "../../Interfaces/b-combo/IGetComboOfferById";
import { IToggleComboOffer } from "../../Interfaces/b-combo/IToggleComboOffer";
import { IUpdateComboResponse } from "../../Interfaces/b-combo/IUpdateComboResponse";
import { IUpdateLimitResponse } from "../../Interfaces/b-combo/IUpdateLimitResponse";
import { IGetAllComboProducts } from "../../Interfaces/b-combo/IGetAllComboProducts";
import { ICombosActiveTypeResponse } from "../../Interfaces/b-combo/ICombosActiveTypeResponse";
import {
  IApiMutationResponse,
  ICategoryLimitQueryParams,
  ICategoryLimitsResponse,
  ICategoryLimitsSyncPayload,
  IGroupLimitAddPayload,
  IGroupLimitQueryParams,
  IGroupLimitsResponse,
  IGroupLimitsSyncPayload,
  IItemLimitQueryParams,
  IItemLimitsAddPayload,
  IItemLimitsResponse,
  IItemLimitsSyncPayload,
} from "../../Interfaces/b-combo/IDynamicComboLimits";

@Injectable({
  providedIn: "root",
})
export class ComboService {
  private http = inject(HttpClient);

  private buildQueryParams(params?: object): HttpParams {
    let httpParams = new HttpParams();
    if (!params) {
      return httpParams;
    }

    Object.entries(params as Record<string, string | number | boolean | null | undefined>).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== "") {
        httpParams = httpParams.set(key, String(value));
      }
    });

    return httpParams;
  }

  getCombosActiveType() {
    return this.http.get<ICombosActiveTypeResponse>(`${WEB_SITE_BASE_URL}combos/active-type`);
  }

  getAllComboOffers(page: number = 1, perPage: number = 10) {
    return this.http.get<IGetAllComboOffers>(`${WEB_SITE_BASE_URL}combo_index?page=${page}&limit=${perPage}`);
  }

  getAllComboProducts() {
    return this.http.get<IGetAllComboProducts>(`${WEB_SITE_BASE_URL}getallproducts`);
  }

  updateComboOffer(comboId: string | number, comboData: object) {
    return this.http.post<IUpdateComboResponse>(`${WEB_SITE_BASE_URL}combo_update/${comboId}`, comboData);
  }

  getComboOfferById(comboId: string | number) {
    return this.http.get<IGetComboOfferById>(`${WEB_SITE_BASE_URL}combo_data/${comboId}`);
  }

  addComboOffer(comboData: object) {
    return this.http.post<IAddComboResponse>(`${WEB_SITE_BASE_URL}combo_store`, comboData);
  }
  enableComboOffer(comboId: string | number) {
    return this.http.post<IToggleComboOffer>(`${WEB_SITE_BASE_URL}combo_enable/${comboId}`, {});
  }
  disableComboOffer(comboId: string | number) {
    return this.http.post<IToggleComboOffer>(`${WEB_SITE_BASE_URL}combo_destroy/${comboId}`, {});
  }

  addNewLimit(comboId: string, limitData: {}) {
    return this.http.post<IAddNewLimitResponse>(`${WEB_SITE_BASE_URL}addnewlimit`, limitData);
  }
  updateLimit(comboId: string, limitData: {}) {
    return this.http.post<IUpdateLimitResponse>(`${WEB_SITE_BASE_URL}updatelimit/${comboId}`, limitData);
  }

  // ---------- Dynamic Combo Limits APIs ----------

  getCategoryLimits(comboId: string | number, params?: ICategoryLimitQueryParams) {
    return this.http.get<ICategoryLimitsResponse>(
      `${WEB_SITE_BASE_URL}combos/${comboId}/category-limits`,
      { params: this.buildQueryParams(params) }
    );
  }

  syncCategoryLimits(comboId: string | number, payload: ICategoryLimitsSyncPayload) {
    return this.http.post<IApiMutationResponse>(
      `${WEB_SITE_BASE_URL}combos/${comboId}/category-limits/sync`,
      payload
    );
  }

  getItemLimits(comboId: string | number, params?: IItemLimitQueryParams) {
    return this.http.get<IItemLimitsResponse>(
      `${WEB_SITE_BASE_URL}combos/${comboId}/item-limits`,
      { params: this.buildQueryParams(params) }
    );
  }

  addItemLimits(comboId: string | number, payload: IItemLimitsAddPayload) {
    return this.http.post<IApiMutationResponse>(
      `${WEB_SITE_BASE_URL}combos/${comboId}/item-limits`,
      payload
    );
  }

  syncItemLimits(comboId: string | number, payload: IItemLimitsSyncPayload) {
    return this.http.post<IApiMutationResponse>(
      `${WEB_SITE_BASE_URL}combos/${comboId}/item-limits/sync`,
      payload
    );
  }

  getGroupLimits(comboId: string | number, params?: IGroupLimitQueryParams) {
    return this.http.get<IGroupLimitsResponse>(
      `${WEB_SITE_BASE_URL}combos/${comboId}/group-limits`,
      { params: this.buildQueryParams(params) }
    );
  }

  addGroupLimit(comboId: string | number, payload: IGroupLimitAddPayload) {
    return this.http.post<IApiMutationResponse>(
      `${WEB_SITE_BASE_URL}combos/${comboId}/group-limits`,
      payload
    );
  }

  syncGroupLimits(comboId: string | number, payload: IGroupLimitsSyncPayload) {
    return this.http.post<IApiMutationResponse>(
      `${WEB_SITE_BASE_URL}combos/${comboId}/group-limits/sync`,
      payload
    );
  }
}
