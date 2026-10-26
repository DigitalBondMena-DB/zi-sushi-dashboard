import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { WEB_SITE_BASE_URL } from '../../constants/WEB_SITE_BASE_UTL';
import {
  ILimitedTimeOffersResponse,
  IToggleLimitedTimeOffersResponse,
  IUpdateLimitedTimeOffersPayload,
} from '../../Interfaces/t-limited-time-offers/ILimitedTimeOffers';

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
   * Toggle the overall active/inactive status (is_active) in real-time
   * POST /api/limited-time-offers/toggle
   */
  toggleStatus(): Observable<IToggleLimitedTimeOffersResponse> {
    return this.http.post<IToggleLimitedTimeOffersResponse>(
      `${WEB_SITE_BASE_URL}limited-time-offers/toggle`,
      {}
    );
  }
}
