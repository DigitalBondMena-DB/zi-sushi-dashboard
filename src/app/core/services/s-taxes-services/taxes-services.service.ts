import { HttpClient } from '@angular/common/http';
import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { WEB_SITE_BASE_URL } from '../../constants/WEB_SITE_BASE_UTL';
import {
  ITaxesResponse,
  IUpdateTaxesPayload,
} from '../../Interfaces/s-taxes-services/ITaxesServices';

@Injectable({
  providedIn: 'root',
})
export class TaxesServicesService {
  private http = inject(HttpClient);

  getTaxesSettings(): Observable<ITaxesResponse> {
    return this.http.get<ITaxesResponse>(`${WEB_SITE_BASE_URL}taxes_index`);
  }

  updateTaxesSettings(
    id: number = 1,
    payload: IUpdateTaxesPayload
  ): Observable<any> {
    return this.http.post<any>(`${WEB_SITE_BASE_URL}taxes_update/${id}`, payload);
  }
}
