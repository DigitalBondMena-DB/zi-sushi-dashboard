import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { WEB_SITE_BASE_URL } from '../../constants/WEB_SITE_BASE_UTL';
import { ComboService } from './combo.service';

describe('ComboService (Dynamic Combo Limits)', () => {
  let service: ComboService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [HttpClientTestingModule],
      providers: [ComboService],
    });

    service = TestBed.inject(ComboService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('calls GET category-limits with non-empty query params', () => {
    service
      .getCategoryLimits(27, {
        search: 'nigiri',
        filter: 'grouped',
        sort_by: 'en_name',
        sort_dir: 'asc',
        page: 2,
        per_page: 25,
      })
      .subscribe();

    const req = httpMock.expectOne((r) => r.url === `${WEB_SITE_BASE_URL}combos/27/category-limits`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('search')).toBe('nigiri');
    expect(req.request.params.get('filter')).toBe('grouped');
    expect(req.request.params.get('sort_by')).toBe('en_name');
    expect(req.request.params.get('sort_dir')).toBe('asc');
    expect(req.request.params.get('page')).toBe('2');
    expect(req.request.params.get('per_page')).toBe('25');
    req.flush({ categories: [], total: 0 });
  });

  it('calls POST category-limits/sync with expected payload', () => {
    const payload = {
      apply_to_type: 'half_mirror' as const,
      limits: [
        { category_id: 1, limit_enabled: true, limit_count: 0 },
        { category_id: 7, limit_enabled: false, limit_count: null },
      ],
    };

    service.syncCategoryLimits(27, payload).subscribe();

    const req = httpMock.expectOne(`${WEB_SITE_BASE_URL}combos/27/category-limits/sync`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush({ status: true });
  });

  it('calls GET item-limits with category_id and filters', () => {
    service
      .getItemLimits(15, {
        search: 'salmon',
        category_id: 5,
        filter: 'limited',
        sort_by: 'limit_count',
        sort_dir: 'desc',
        page: 1,
        per_page: 10,
      })
      .subscribe();

    const req = httpMock.expectOne((r) => r.url === `${WEB_SITE_BASE_URL}combos/15/item-limits`);
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('category_id')).toBe('5');
    expect(req.request.params.get('filter')).toBe('limited');
    expect(req.request.params.get('sort_dir')).toBe('desc');
    req.flush({ items: [], total: 0 });
  });

  it('calls POST item-limits for popup bulk per-item creation', () => {
    const payload = {
      apply_to_type: null,
      product_ids: [498, 501],
      limit_count: 2,
    };

    service.addItemLimits(15, payload).subscribe();

    const req = httpMock.expectOne(`${WEB_SITE_BASE_URL}combos/15/item-limits`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush({ status: true });
  });

  it('calls POST item-limits/sync with expected payload', () => {
    const payload = {
      apply_to_type: null,
      limits: [{ product_id: 498, limit_enabled: true, limit_count: 0 }],
    };

    service.syncItemLimits(15, payload).subscribe();

    const req = httpMock.expectOne(`${WEB_SITE_BASE_URL}combos/15/item-limits/sync`);
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual(payload);
    req.flush({ status: true });
  });

  it('calls GET group-limits and POST group-limits + sync', () => {
    service
      .getGroupLimits(27, { sort_by: 'latest_id', sort_dir: 'desc', filter: 'active' })
      .subscribe();

    const getReq = httpMock.expectOne((r) => r.url === `${WEB_SITE_BASE_URL}combos/27/group-limits`);
    expect(getReq.request.method).toBe('GET');
    expect(getReq.request.params.get('sort_by')).toBe('latest_id');
    expect(getReq.request.params.get('sort_dir')).toBe('desc');
    getReq.flush({ groups: [], available_categories: [] });

    service
      .addGroupLimit(27, {
        apply_to_type: 'half_mirror',
        limit_count: 1,
        category_ids: [23, 24],
      })
      .subscribe();

    const addReq = httpMock.expectOne(`${WEB_SITE_BASE_URL}combos/27/group-limits`);
    expect(addReq.request.method).toBe('POST');
    expect(addReq.request.body.limit_group).toBeUndefined();
    expect(addReq.request.body.category_ids).toEqual([23, 24]);
    addReq.flush({ status: true });

    service
      .syncGroupLimits(27, {
        apply_to_type: 'half_mirror',
        groups: [{ limit_group: 'nigiri_group', limit_count: 2, category_ids: [23, 24], status: true }],
      })
      .subscribe();

    const syncReq = httpMock.expectOne(`${WEB_SITE_BASE_URL}combos/27/group-limits/sync`);
    expect(syncReq.request.method).toBe('POST');
    expect(syncReq.request.body.groups.length).toBe(1);
    syncReq.flush({ status: true });
  });
});
