import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { WEB_SITE_BASE_URL } from '../../constants/WEB_SITE_BASE_UTL';
import {
  IHotBoxOffersResponse,
  ILimitedTimeOffersResponse,
  IToggleLimitedTimeOffersResponse,
  IUpdateHotBoxOfferPayload,
  IUpdateLimitedTimeOffersPayload,
} from '../../Interfaces/t-limited-time-offers/ILimitedTimeOffers';
import { IGetProductById } from '../../Interfaces/d-products/IGetProductById';
import { IGetProductsCategories } from '../../Interfaces/d-products/IGetProductsCategories';

@Injectable({
  providedIn: 'root',
})
export class LimitedTimeOffersService {
  private http = inject(HttpClient);

  /**
   * Fetch current Limited-time Offer settings
   * GET /api/limited-time-offers/settings
   */
  getSettings(): Observable<ILimitedTimeOffersResponse> {
    return this.http.get<ILimitedTimeOffersResponse>(
      `${WEB_SITE_BASE_URL}limited-time-offers/settings`
    );
  }

  /**
   * Update Limited-time Offer settings
   * POST /api/limited-time-offers/settings
   */
  updateSettings(
    payload: IUpdateLimitedTimeOffersPayload
  ): Observable<any> {
    return this.http.post<any>(
      `${WEB_SITE_BASE_URL}limited-time-offers/settings`,
      payload
    );
  }

  /**
   * Add days incrementally to Limited-time Offer schedule
   * POST /api/limited-time-offers/days
   */
  addDays(days_of_month: number[]): Observable<any> {
    return this.http.post<any>(
      `${WEB_SITE_BASE_URL}limited-time-offers/days`,
      { days_of_month }
    );
  }

  /**
   * Remove days incrementally from Limited-time Offer schedule
   * POST /api/limited-time-offers/days/remove
   */
  removeDays(days_of_month: number[]): Observable<any> {
    return this.http.post<any>(
      `${WEB_SITE_BASE_URL}limited-time-offers/days/remove`,
      { days_of_month }
    );
  }

  /**
   * Toggle the overall active/inactive status (is_active) in real-time
   * POST /api/limited-time-offers/toggle
   */
  toggleStatus(): Observable<IToggleLimitedTimeOffersResponse> {
    return this.http.post<IToggleLimitedTimeOffersResponse>(
      `${WEB_SITE_BASE_URL}limited-time-offers/toggle`,
      {}
    );
  }

  /**
   * List Limited-time Products
   * GET /api/limited-time-offers/products?page=:page&limit=:limit
   */
  getLimitedTimeProducts(page: number = 1, limit: number = 15): Observable<any> {
    return this.http.get<any>(
      `${WEB_SITE_BASE_URL}limited-time-offers/products?page=${page}&limit=${limit}`
    );
  }

  /**
   * Create Limited-time Product
   * POST /api/limited-time-offers/products/store
   */
  createLimitedTimeProduct(formData: FormData): Observable<any> {
    return this.http.post<any>(
      `${WEB_SITE_BASE_URL}limited-time-offers/products/store`,
      formData
    );
  }

  /**
   * Get Product Details / Data by ID
   * GET /api/product_data/:id
   */
  getProductById(id: string | number): Observable<IGetProductById> {
    return this.http.get<IGetProductById>(
      `${WEB_SITE_BASE_URL}product_data/${id}`
    );
  }

  /**
   * Update Product
   * POST /api/product_update/:id
   */
  updateProduct(id: string | number, formData: FormData): Observable<any> {
    return this.http.post<any>(
      `${WEB_SITE_BASE_URL}product_update/${id}`,
      formData
    );
  }

  /**
   * Soft destroy / disable product
   * POST /api/product_destroy/:id
   */
  destroyProduct(id: string | number): Observable<any> {
    return this.http.post<any>(
      `${WEB_SITE_BASE_URL}product_destroy/${id}`,
      {}
    );
  }

  /**
   * Enable product
   * POST /api/product_enable/:id
   */
  enableProduct(id: string | number): Observable<any> {
    return this.http.post<any>(
      `${WEB_SITE_BASE_URL}product_enable/${id}`,
      {}
    );
  }

  /**
   * Get all categories (including limited time category)
   * GET /api/getcategory
   */
  getCategories(): Observable<IGetProductsCategories> {
    return this.http.get<IGetProductsCategories>(
      `${WEB_SITE_BASE_URL}getcategory`
    );
  }

  /**
   * Fetch Hot Box Offers
   * GET /api/hot-box-offers
   */
  getHotBoxOffers(): Observable<IHotBoxOffersResponse> {
    return this.http.get<IHotBoxOffersResponse>(
      `${WEB_SITE_BASE_URL}hot-box-offers`
    );
  }

  /**
   * Update Hot Box Offer timing and dates
   * POST /api/hot-box-offers/update/:id
   */
  updateHotBoxOffer(
    id: number | string = 1,
    payload: IUpdateHotBoxOfferPayload
  ): Observable<any> {
    return this.http.post<any>(
      `${WEB_SITE_BASE_URL}hot-box-offers/update/${id}`,
      payload
    );
  }
}

