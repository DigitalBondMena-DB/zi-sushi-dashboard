import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { WEB_SITE_BASE_URL } from '../../constants/WEB_SITE_BASE_UTL';
import { IGetAllComboProducts } from '../../Interfaces/b-combo/IGetAllComboProducts';
import { IGetProductsCategories } from '../../Interfaces/d-products/IGetProductsCategories';
import {
  ICustomOfferDetailsResponse,
  ICustomOfferMutationResponse,
  ICustomOfferPayload,
  ICustomOffersListResponse,
  IDeleteCustomOfferResponse,
  IToggleCustomOfferResponse,
  IToggleZiExclusiveResponse,
} from '../../Interfaces/u-custom-offers/ICustomOffers';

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

  getCategories(): Observable<IGetProductsCategories> {
    return this.http.get<IGetProductsCategories>(
      `${WEB_SITE_BASE_URL}getcategory`
    );
  }

  getProductsByCategories(
    categoryIds: number[]
  ): Observable<IGetAllComboProducts> {
    const query = categoryIds.length > 0 ? `?category_ids=${categoryIds.join(',')}` : '';
    return this.http.get<IGetAllComboProducts>(
      `${WEB_SITE_BASE_URL}getallproducts${query}`
    );
  }
}
