import { HttpClient, HttpContext } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { WEB_SITE_BASE_URL } from '../../constants/WEB_SITE_BASE_UTL';
import { SKIP_RETRY } from '../../interceptors/is-stable.interceptor';

export type DisplayOrderPlace = 'combos' | 'hotboxes' | 'products';

export interface IDisplayOrderPayload {
  place: DisplayOrderPlace;
  id: number;
  sort_order: number;
}

export interface IDisplayOrderResponse {
  status?: boolean;
  message?: string;
  [key: string]: unknown;
}

@Injectable({
  providedIn: 'root',
})
export class DisplayOrderService {
  private http = inject(HttpClient);

  /** Updates the display sort order for an item in the given section. */
  updateDisplayOrder(payload: IDisplayOrderPayload): Observable<IDisplayOrderResponse> {
    return this.http.post<IDisplayOrderResponse>(
      `${WEB_SITE_BASE_URL}display-order`,
      payload,
      {
        context: new HttpContext().set(SKIP_RETRY, true),
      }
    );
  }
}
