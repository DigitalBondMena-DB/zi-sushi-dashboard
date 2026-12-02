import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { WEB_SITE_BASE_URL } from '../../constants/WEB_SITE_BASE_UTL';
import { IGetAllProducts } from '../../Interfaces/d-products/IGetAllProducts';
import { IGetProductsCategories } from '../../Interfaces/d-products/IGetProductsCategories';
import {
  ICustomOfferBannerResponse,
  ICustomOfferDetailsResponse,
  ICustomOfferMutationResponse,
  ICustomOfferPayload,
  ICustomOffersListResponse,
  IDeleteCustomOfferResponse,
  IToggleCustomOfferBannerResponse,
  IToggleCustomOfferResponse,
  IToggleZiExclusiveResponse,
} from '../../Interfaces/u-custom-offers/ICustomOffers';

export interface IProductsQueryParams {
  categoryId: number;
  page: number;
  limit: number;
  search?: string;
}

@Injectable({
  providedIn: 'root',
})
export class CustomOffersService {
  private http = inject(HttpClient);

  getOffers(): Observable<ICustomOffersListResponse> {
    return this.http.get<ICustomOffersListResponse>(
      `${WEB_SITE_BASE_URL}zi-exclusive/offers`
    );
  }

  getOfferById(id: string | number): Observable<ICustomOfferDetailsResponse> {
    return this.http.get<ICustomOfferDetailsResponse>(
      `${WEB_SITE_BASE_URL}zi-exclusive/offers/${id}`
    );
  }

  createOffer(
    payload: ICustomOfferPayload
  ): Observable<ICustomOfferMutationResponse> {
    return this.http.post<ICustomOfferMutationResponse>(
      `${WEB_SITE_BASE_URL}zi-exclusive/offers`,
      payload
    );
  }

  updateOffer(
    id: string | number,
    payload: ICustomOfferPayload
  ): Observable<ICustomOfferMutationResponse> {
    return this.http.post<ICustomOfferMutationResponse>(
      `${WEB_SITE_BASE_URL}zi-exclusive/offers/update/${id}`,
      payload
    );
  }

  toggleOfferStatus(
    id: string | number
  ): Observable<IToggleCustomOfferResponse> {
    return this.http.post<IToggleCustomOfferResponse>(
      `${WEB_SITE_BASE_URL}zi-exclusive/offers/toggle/${id}`,
      {}
    );
  }

  deleteOffer(
    id: string | number
  ): Observable<IDeleteCustomOfferResponse> {
    return this.http.post<IDeleteCustomOfferResponse>(
      `${WEB_SITE_BASE_URL}zi-exclusive/offers/destroy/${id}`,
      {}
    );
  }

  toggleMasterStatus(): Observable<IToggleZiExclusiveResponse> {
    return this.http.post<IToggleZiExclusiveResponse>(
      `${WEB_SITE_BASE_URL}zi-exclusive/toggle`,
      {}
    );
  }

  getBanner(): Observable<ICustomOfferBannerResponse> {
    return this.http.get<ICustomOfferBannerResponse>(
      `${WEB_SITE_BASE_URL}zi-exclusive/banner`
    );
  }

  updateBanner(formData: FormData): Observable<ICustomOfferBannerResponse> {
    return this.http.post<ICustomOfferBannerResponse>(
      `${WEB_SITE_BASE_URL}zi-exclusive/banner`,
      formData
    );
  }

  toggleBannerStatus(): Observable<IToggleCustomOfferBannerResponse> {
    return this.http.post<IToggleCustomOfferBannerResponse>(
      `${WEB_SITE_BASE_URL}zi-exclusive/banner/toggle`,
      {}
    );
  }

  getCategories(): Observable<IGetProductsCategories> {
    return this.http.get<IGetProductsCategories>(
      `${WEB_SITE_BASE_URL}getcategory`
    );
  }

  getProductsByCategory(
    queryParams: IProductsQueryParams
  ): Observable<IGetAllProducts> {
    const params = new HttpParams()
      .set('category_ids', String(queryParams.categoryId))
      .set('page', String(queryParams.page))
      .set('limit', String(queryParams.limit))
      .set('search', (queryParams.search ?? '').trim());

    return this.http.get<IGetAllProducts>(
      `${WEB_SITE_BASE_URL}getallproducts`,
      { params }
    );
  }
}
