import { HttpErrorResponse } from '@angular/common/http';
import { HttpClientTestingModule } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { ActivatedRoute, convertToParamMap, Router } from '@angular/router';
import { NgxSpinnerService } from 'ngx-spinner';
import { of, Subject, throwError } from 'rxjs';
import { ComboService } from '../../../../../../core/services/b-combo/combo.service';
import { CategoriesService } from '../../../../../../core/services/h-category/categories.service';
import { IAddComboResponse } from '../../../../../../core/Interfaces/b-combo/IAddComboResponse';
import { IGetAllComboOffers } from '../../../../../../core/Interfaces/b-combo/IGetAllComboOffers';
import { Getproduct } from '../../../../../../core/Interfaces/b-combo/IGetComboOfferById';
import { IAllCategory } from '../../../../../../core/Interfaces/h-category/IAllCategory';
import { ACombosAllComponent } from '../a-combos-all/a-combos-all.component';
import { BCategoryLimitsComponent } from '../b-category-limits/b-category-limits.component';
import { CItemLimitsComponent } from '../c-item-limits/c-item-limits.component';
import { DGroupLimitsComponent } from '../d-group-limits/d-group-limits.component';
import {
  extractApiErrorMessage,
  LIMIT_GREATER_THAN_ZERO_ERROR,
  parseStrictNonNegativeInt,
  parseStrictPositiveInt,
  sanitizePositiveIntInput,
} from './combo-limits-utils';

describe('Dynamic Combo Limits Utilities & Components', () => {
  describe('combo-limits-utils', () => {
    it('parses strict non-negative and positive integers correctly', () => {
      expect(parseStrictNonNegativeInt('0')).toBe(0);
      expect(parseStrictNonNegativeInt(5)).toBe(5);
      expect(parseStrictNonNegativeInt('-1')).toBeNull();
      expect(parseStrictNonNegativeInt('1.5')).toBeNull();
      expect(parseStrictNonNegativeInt('')).toBeNull();

      expect(parseStrictPositiveInt('0')).toBeNull();
      expect(parseStrictPositiveInt('1')).toBe(1);
      expect(parseStrictPositiveInt(10)).toBe(10);
      expect(parseStrictPositiveInt('-3')).toBeNull();

      expect(sanitizePositiveIntInput('00abc12-3.4!@#')).toBe('1234');
      expect(sanitizePositiveIntInput('0')).toBe('');
      expect(sanitizePositiveIntInput('e+-.')).toBe('');
    });

    it('extracts Laravel 422 validation errors and network errors cleanly', () => {
      const netErr = new HttpErrorResponse({ status: 0 });
      expect(extractApiErrorMessage(netErr, 'fallback')).toContain('Network connection error');

      const valErr = new HttpErrorResponse({
        status: 422,
        error: {
          message: 'Validation error',
          errors: {
            category_ids: ['Category 24 already belongs to another group.'],
          },
        },
      });
      expect(extractApiErrorMessage(valErr, 'fallback')).toBe(
        'Category 24 already belongs to another group.'
      );
    });
  });

  describe('ACombosAllComponent', () => {
    let fixture: ComponentFixture<ACombosAllComponent>;
    let component: ACombosAllComponent;
    let comboServiceSpy: jasmine.SpyObj<ComboService>;
    let routerSpy: jasmine.SpyObj<Router>;
    let spinnerSpy: jasmine.SpyObj<NgxSpinnerService>;

    beforeEach(async () => {
      comboServiceSpy = jasmine.createSpyObj('ComboService', [
        'getAllComboOffers',
        'addComboOffer',
        'updateComboOffer',
        'enableComboOffer',
        'disableComboOffer',
      ]);
      routerSpy = jasmine.createSpyObj('Router', ['navigate', 'navigateByUrl']);
      spinnerSpy = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);

      comboServiceSpy.getAllComboOffers.and.returnValue(
        of({
          combos: {
            current_page: 1,
            data: [
              {
                id: 27,
                en_name: 'Half Mirror 15+8',
                ar_name: 'هاف ميرور',
                pieces: 23,
                prices: 450,
                status: 1,
                type: 'half_mirror',
                sort_order: 1,
                created_at: '',
                updated_at: '',
                limits: [],
              },
              {
                id: 28,
                en_name: 'Free Choice 20',
                ar_name: 'اختيار حر',
                pieces: 20,
                prices: 390,
                status: 0,
                type: 'free_choice',
                sort_order: 2,
                created_at: '',
                updated_at: '',
                limits: [],
              },
            ],
            first_page_url: '',
            from: 1,
            last_page: 1,
            last_page_url: '',
            next_page_url: null,
            path: '',
            per_page: 1000,
            prev_page_url: null,
            to: 2,
            total: 2,
          },
        })
      );

      await TestBed.configureTestingModule({
        imports: [ACombosAllComponent, NoopAnimationsModule, HttpClientTestingModule],
        providers: [
          { provide: ComboService, useValue: comboServiceSpy },
          { provide: Router, useValue: routerSpy },
          { provide: NgxSpinnerService, useValue: spinnerSpy },
        ],
      }).compileComponents();

      fixture = TestBed.createComponent(ACombosAllComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
    });

    it('loads combos and filters them cleanly', () => {
      expect(component.combos.length).toBe(2);
      expect(component.filteredCombos.length).toBe(2);

      component.selectedType = 'half_mirror';
      component.applyFilters();
      expect(component.filteredCombos.length).toBe(1);
      expect(component.filteredCombos[0].id).toBe(27);
    });

    it('provides the 3 Limits dropdown options and navigates to exact targets', () => {
      expect(component.limitsOptions.map((i) => i.label)).toEqual([
        'Category Limit',
        'Item Limit',
        'Group Limit',
      ]);

      const mockDd = jasmine.createSpyObj('Dropdown', ['writeValue']);
      component.onSelectLimitOption(component.combos[0], 'category-limits', mockDd);
      expect(mockDd.writeValue).toHaveBeenCalledWith(null);
      expect(routerSpy.navigate).toHaveBeenCalledWith([
        '/dashboard/offers/combos',
        27,
        'category-limits',
      ]);

      component.onSelectLimitOption(component.combos[0], 'item-limits', mockDd);
      expect(routerSpy.navigate).toHaveBeenCalledWith([
        '/dashboard/offers/combos',
        27,
        'item-limits',
      ]);

      component.onSelectLimitOption(component.combos[0], 'group-limits', mockDd);
      expect(routerSpy.navigate).toHaveBeenCalledWith([
        '/dashboard/offers/combos',
        27,
        'group-limits',
      ]);
    });

    it('reverts combo status if toggle API fails', () => {
      comboServiceSpy.disableComboOffer.and.returnValue(
        throwError(() => new HttpErrorResponse({ status: 500 }))
      );

      const combo = component.combos[0];
      expect(combo.status).toBe(1);
      component.toggleComboStatus(combo);
      expect(combo.status).toBe(1);
    });

    it('validates and submits new combo payload via Add Combo dialog', () => {
      comboServiceSpy.addComboOffer.and.returnValue(of({} as unknown as IAddComboResponse));
      component.openCreateDialog();

      component.comboForm.patchValue({
        en_name: 'Test Combo 20',
        ar_name: 'كومبو تيست 20',
        pieces: 20,
        prices: 399,
        type: 'half_mirror',
        sort_order: 3,
        status: 1,
      });

      component.saveCombo();

      expect(comboServiceSpy.addComboOffer).toHaveBeenCalledWith({
        en_name: 'Test Combo 20',
        ar_name: 'كومبو تيست 20',
        pieces: 20,
        prices: 399,
        type: 'half_mirror',
        sort_order: 3,
        status: 1,
      });
    });

    it('clamps rowsPerPage to total when total < 10 and renders the selected limit label immediately', async () => {
      await fixture.whenStable();
      fixture.detectChanges();

      expect(component.totalRecords).toBe(2);
      expect(component.rowsPerPage).toBe(2);
      expect(component.paginationOptions).toEqual([2]);

      const labelEl = fixture.nativeElement.querySelector(
        '.p-paginator-rpp-options .p-dropdown-label'
      ) as HTMLElement | null;
      expect(labelEl).not.toBeNull();
      expect(labelEl?.textContent?.trim()).toBe('2');
      expect(labelEl?.classList.contains('p-dropdown-label-empty')).toBeFalse();
    });

    it('builds 10, 50, 100, ... options ending with total and displays the initial value after async load', async () => {
      const makeResponse = (total: number | string): IGetAllComboOffers => ({
        combos: {
          current_page: 1,
          data: [
            {
              id: 27,
              en_name: 'Half Mirror 15+8',
              ar_name: 'هاف ميرور',
              pieces: 23,
              prices: 450,
              status: 1,
              type: 'half_mirror',
              sort_order: 1,
              created_at: '',
              updated_at: '',
              limits: [],
            },
          ],
          first_page_url: '',
          from: 1,
          last_page: 1,
          last_page_url: '',
          next_page_url: null,
          path: '',
          per_page: 10,
          prev_page_url: null,
          to: 1,
          total: total as number,
        },
      });

      const cases: Array<{ total: number | string; expectedOptions: number[]; expectedRows: number }> = [
        { total: 6, expectedOptions: [6], expectedRows: 6 },
        { total: 25, expectedOptions: [10, 25], expectedRows: 10 },
        { total: '75', expectedOptions: [10, 50, 75], expectedRows: 10 },
        { total: 120, expectedOptions: [10, 50, 100, 120], expectedRows: 10 },
        { total: 650, expectedOptions: [10, 50, 100, 200, 500, 650], expectedRows: 10 },
        { total: 2500, expectedOptions: [10, 50, 100, 200, 500, 1000, 2000, 2500], expectedRows: 10 },
      ];

      for (const testCase of cases) {
        const response$ = new Subject<IGetAllComboOffers>();
        comboServiceSpy.getAllComboOffers.and.returnValue(response$.asObservable());

        const asyncFixture = TestBed.createComponent(ACombosAllComponent);
        const asyncComp = asyncFixture.componentInstance;
        asyncFixture.detectChanges();

        response$.next(makeResponse(testCase.total));
        response$.complete();

        asyncFixture.detectChanges();
        await asyncFixture.whenStable();
        asyncFixture.detectChanges();

        expect(asyncComp.paginationOptions).toEqual(testCase.expectedOptions);
        expect(asyncComp.rowsPerPage).toBe(testCase.expectedRows);

        const labelEl = asyncFixture.nativeElement.querySelector(
          '.p-paginator-rpp-options .p-dropdown-label'
        ) as HTMLElement | null;
        expect(labelEl).not.toBeNull();
        expect(labelEl?.textContent?.trim()).toBe(String(testCase.expectedRows));
        expect(labelEl?.classList.contains('p-dropdown-label-empty')).toBeFalse();

        asyncFixture.destroy();
      }
    });
  });

  describe('BCategoryLimitsComponent', () => {
    let fixture: ComponentFixture<BCategoryLimitsComponent>;
    let component: BCategoryLimitsComponent;
    let comboServiceSpy: jasmine.SpyObj<ComboService>;
    let routerSpy: jasmine.SpyObj<Router>;
    let spinnerSpy: jasmine.SpyObj<NgxSpinnerService>;

    beforeEach(async () => {
      comboServiceSpy = jasmine.createSpyObj('ComboService', [
        'getCategoryLimits',
        'syncCategoryLimits',
        'getComboOfferById',
      ]);
      routerSpy = jasmine.createSpyObj('Router', ['navigate', 'navigateByUrl']);
      spinnerSpy = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);

      comboServiceSpy.getComboOfferById.and.returnValue(
        of({
          combo: {
            id: 27,
            en_name: 'Half Mirror 23',
            ar_name: 'هاف ميرور',
            pieces: 23,
            prices: 450,
            status: 1,
            type: 'half_mirror',
            created_at: '',
            updated_at: '',
            limits: [],
            getproduct: {} as unknown as Getproduct,
          },
        })
      );

      comboServiceSpy.getCategoryLimits.and.returnValue(
        of({
          categories: [
            {
              offer_id: null,
              category_id: 1,
              en_name: 'Maki',
              ar_name: 'ماكي',
              category_state: 1,
              limit_enabled: false,
              limit_count: null,
              is_excluded: false,
              limit_group: null,
              is_grouped: false,
              read_only: false,
            },
            {
              offer_id: 1215,
              category_id: 24,
              en_name: 'Nigiri',
              ar_name: 'نيجيري',
              category_state: 1,
              limit_enabled: true,
              limit_count: 1,
              is_excluded: false,
              limit_group: 'nigiri_group',
              is_grouped: true,
              read_only: true,
            },
          ],
          pagination: { current_page: 1, per_page: 10, total: 2, last_page: 1 },
        })
      );

      comboServiceSpy.syncCategoryLimits.and.returnValue(of({ status: true }));

      await TestBed.configureTestingModule({
        imports: [BCategoryLimitsComponent, NoopAnimationsModule],
        providers: [
          { provide: ComboService, useValue: comboServiceSpy },
          { provide: Router, useValue: routerSpy },
          { provide: NgxSpinnerService, useValue: spinnerSpy },
          {
            provide: ActivatedRoute,
            useValue: { paramMap: of(convertToParamMap({ id: '27' })) },
          },
        ],
      }).compileComponents();

      fixture = TestBed.createComponent(BCategoryLimitsComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
    });

    it('defaults limit_count to 1 when toggled ON and clears when toggled OFF', () => {
      const maki = component.rows[0];
      expect(maki.limit_enabled).toBeFalse();
      expect(maki.limit_count).toBeNull();

      component.onToggleLimit(maki, true);
      expect(maki.limit_enabled).toBeTrue();
      expect(maki.limit_count).toBe(1);
      expect(maki.limit_input).toBe('1');
      expect(maki.is_excluded).toBeFalse();
      expect(component.pendingChangesCount).toBe(1);

      component.onToggleLimit(maki, false);
      expect(maki.limit_enabled).toBeFalse();
      expect(maki.limit_count).toBeNull();
      // Reverted back to server snapshot -> no pending changes
      expect(component.pendingChangesCount).toBe(0);
    });

    it('keeps grouped categories strictly read-only', () => {
      const nigiri = component.rows[1];
      expect(component.isRowReadOnly(nigiri)).toBeTrue();

      component.onToggleLimit(nigiri, false);
      expect(nigiri.limit_enabled).toBeTrue();
      expect(nigiri.limit_count).toBe(1);
      expect(component.pendingChangesCount).toBe(0);
    });

    it('syncs modified limits with apply_to_type when checked', () => {
      const maki = component.rows[0];
      component.onToggleLimit(maki, true);
      component.onLimitInputChange(maki, '0');
      expect(maki.validation_error).toBe(LIMIT_GREATER_THAN_ZERO_ERROR);

      component.onLimitInputChange(maki, '6');
      component.applyToType = true;

      component.saveChanges();

      expect(comboServiceSpy.syncCategoryLimits).toHaveBeenCalledWith('27', {
        apply_to_type: 'half_mirror',
        limits: [{ category_id: 1, limit_enabled: true, limit_count: 6 }],
      });
    });
  });

  describe('CItemLimitsComponent', () => {
    let fixture: ComponentFixture<CItemLimitsComponent>;
    let component: CItemLimitsComponent;
    let comboServiceSpy: jasmine.SpyObj<ComboService>;
    let categoriesServiceSpy: jasmine.SpyObj<CategoriesService>;
    let routerSpy: jasmine.SpyObj<Router>;
    let spinnerSpy: jasmine.SpyObj<NgxSpinnerService>;

    beforeEach(async () => {
      comboServiceSpy = jasmine.createSpyObj('ComboService', [
        'getItemLimits',
        'addItemLimits',
        'syncItemLimits',
        'getAllComboProducts',
        'getComboOfferById',
      ]);
      categoriesServiceSpy = jasmine.createSpyObj('CategoriesService', ['getAllCategories']);
      routerSpy = jasmine.createSpyObj('Router', ['navigate', 'navigateByUrl']);
      spinnerSpy = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);

      comboServiceSpy.getComboOfferById.and.returnValue(
        of({
          combo: {
            id: 27,
            en_name: 'Half Mirror 23',
            ar_name: 'هاف ميرور',
            pieces: 23,
            prices: 450,
            status: 1,
            type: 'half_mirror',
            created_at: '',
            updated_at: '',
            limits: [],
            getproduct: {} as unknown as Getproduct,
          },
        })
      );
      categoriesServiceSpy.getAllCategories.and.returnValue(
        of({ categories: { data: [] } } as unknown as IAllCategory)
      );
      comboServiceSpy.getItemLimits.and.returnValue(
        of({
          items: [
            {
              product_id: 498,
              en_food_name: 'Salmon Roll',
              ar_food_name: 'سلمون رول',
              category_en_name: 'Maki',
              pieces: [4, 8],
              limit_enabled: false,
              limit_count: null,
              is_excluded: false,
            },
          ],
          pagination: { current_page: 1, per_page: 10, total: 1, last_page: 1 },
        })
      );
      comboServiceSpy.addItemLimits.and.returnValue(of({ status: true }));

      await TestBed.configureTestingModule({
        imports: [CItemLimitsComponent, NoopAnimationsModule],
        providers: [
          { provide: ComboService, useValue: comboServiceSpy },
          { provide: CategoriesService, useValue: categoriesServiceSpy },
          { provide: Router, useValue: routerSpy },
          { provide: NgxSpinnerService, useValue: spinnerSpy },
          {
            provide: ActivatedRoute,
            useValue: { paramMap: of(convertToParamMap({ id: '27' })) },
          },
        ],
      }).compileComponents();

      fixture = TestBed.createComponent(CItemLimitsComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
    });

    it('renders pieces array, loads popup items, and submits per-item limit payload', () => {
      expect(component.rows[0].display_pieces).toEqual(['4', '8']);

      const item = component.rows[0];
      component.onToggleLimit(item, true);
      expect(item.limit_count).toBe(1);
      expect(item.limit_input).toBe('1');
      component.onLimitInputChange(item, '0');
      expect(item.validation_error).toBe(LIMIT_GREATER_THAN_ZERO_ERROR);
      expect(component.hasInvalidPendingRows).toBeTrue();

      component.openAddItemsPopup();
      expect(comboServiceSpy.getItemLimits).toHaveBeenCalledWith('27', {
        page: 1,
        per_page: 1000,
      });
      expect(component.allProductOptions.length).toBe(1);
      expect(component.allProductOptions[0].id).toBe(498);

      component.selectedProductIds = [498, 501];
      component.popupLimitInput = '0';
      component.submitAddItems();
      expect(component.popupError).toBe(LIMIT_GREATER_THAN_ZERO_ERROR);
      expect(comboServiceSpy.addItemLimits).not.toHaveBeenCalled();

      component.popupLimitInput = '2';
      component.popupApplyToType = false;
      component.submitAddItems();

      expect(comboServiceSpy.addItemLimits).toHaveBeenCalledWith('27', {
        apply_to_type: null,
        product_ids: [498, 501],
        limit_count: 2,
      });
    });

    it('clamps rowsPerPage to total when total < 10 and renders the selected limit label immediately', async () => {
      await fixture.whenStable();
      fixture.detectChanges();

      expect(component.totalRecords).toBe(1);
      expect(component.rowsPerPage).toBe(1);
      expect(component.paginationOptions).toEqual([1]);

      const labelEl = fixture.nativeElement.querySelector(
        '.p-paginator-rpp-options .p-dropdown-label'
      ) as HTMLElement | null;
      expect(labelEl).not.toBeNull();
      expect(labelEl?.textContent?.trim()).toBe('1');
      expect(labelEl?.classList.contains('p-dropdown-label-empty')).toBeFalse();
    });

    it('builds 10, 50, 100, ... options ending with total and displays initial value after async load', async () => {
      const cases: Array<{ total: number | string; expectedOptions: number[]; expectedRows: number }> = [
        { total: 6, expectedOptions: [6], expectedRows: 6 },
        { total: 25, expectedOptions: [10, 25], expectedRows: 10 },
        { total: '75', expectedOptions: [10, 50, 75], expectedRows: 10 },
        { total: 120, expectedOptions: [10, 50, 100, 120], expectedRows: 10 },
        { total: 650, expectedOptions: [10, 50, 100, 200, 500, 650], expectedRows: 10 },
      ];

      for (const testCase of cases) {
        const response$ = new Subject<any>();
        comboServiceSpy.getItemLimits.and.returnValue(response$.asObservable());

        const asyncFixture = TestBed.createComponent(CItemLimitsComponent);
        const asyncComp = asyncFixture.componentInstance;
        asyncFixture.detectChanges();

        response$.next({
          items: [
            {
              product_id: 498,
              en_food_name: 'Salmon Roll',
              ar_food_name: 'سلمون رول',
              category_en_name: 'Maki',
              pieces: [4, 8],
              limit_enabled: false,
              limit_count: null,
              is_excluded: false,
            },
          ],
          pagination: { current_page: 1, per_page: 10, total: testCase.total, last_page: 1 },
        });
        response$.complete();

        asyncFixture.detectChanges();
        await asyncFixture.whenStable();
        asyncFixture.detectChanges();

        expect(asyncComp.paginationOptions).toEqual(testCase.expectedOptions);
        expect(asyncComp.rowsPerPage).toBe(testCase.expectedRows);

        const labelEl = asyncFixture.nativeElement.querySelector(
          '.p-paginator-rpp-options .p-dropdown-label'
        ) as HTMLElement | null;
        expect(labelEl).not.toBeNull();
        expect(labelEl?.textContent?.trim()).toBe(String(testCase.expectedRows));
        expect(labelEl?.classList.contains('p-dropdown-label-empty')).toBeFalse();

        asyncFixture.destroy();
      }
    });

    it('selects the dynamic last pagination option for large totals without RangeError', async () => {
      const dynamicTotal = 302;
      const makeRows = (count: number) =>
        Array.from({ length: count }, (_, i) => ({
          product_id: i + 1,
          en_food_name: `Roll ${i + 1}`,
          ar_food_name: `رول ${i + 1}`,
          category_en_name: 'Maki',
          pieces: [4, 8],
          limit_enabled: false,
          limit_count: null,
          is_excluded: false,
        }));

      comboServiceSpy.getItemLimits.and.callFake((_id, params) => {
        const perPage = params?.per_page ?? 10;
        return of({
          items: makeRows(Math.min(perPage, dynamicTotal)),
          pagination: {
            current_page: 1,
            per_page: perPage,
            total: dynamicTotal,
            last_page: Math.ceil(dynamicTotal / perPage),
          },
        });
      });

      const f = TestBed.createComponent(CItemLimitsComponent);
      const comp = f.componentInstance;
      f.detectChanges();
      await f.whenStable();
      f.detectChanges();

      expect(comp.paginationOptions).toEqual([10, 50, 100, 200, dynamicTotal]);

      const dd = f.nativeElement.querySelector('.p-paginator-rpp-options') as HTMLElement;
      dd.click();
      f.detectChanges();
      await f.whenStable();
      f.detectChanges();

      const items = Array.from(document.body.querySelectorAll('.p-dropdown-panel .p-dropdown-item')) as HTMLElement[];
      const lastItem = items.find((el) => el.textContent?.trim() === String(dynamicTotal));
      expect(lastItem).toBeDefined();
      lastItem!.click();
      f.detectChanges();
      await f.whenStable();
      f.detectChanges();

      expect(comp.rowsPerPage).toBe(dynamicTotal);
      expect(comp.rows.length).toBe(dynamicTotal);
      f.destroy();
    });
  });

  describe('DGroupLimitsComponent', () => {
    let fixture: ComponentFixture<DGroupLimitsComponent>;
    let component: DGroupLimitsComponent;
    let comboServiceSpy: jasmine.SpyObj<ComboService>;
    let routerSpy: jasmine.SpyObj<Router>;
    let spinnerSpy: jasmine.SpyObj<NgxSpinnerService>;

    beforeEach(async () => {
      comboServiceSpy = jasmine.createSpyObj('ComboService', [
        'getGroupLimits',
        'addGroupLimit',
        'syncGroupLimits',
        'getComboOfferById',
      ]);
      routerSpy = jasmine.createSpyObj('Router', ['navigate', 'navigateByUrl']);
      spinnerSpy = jasmine.createSpyObj('NgxSpinnerService', ['show', 'hide']);

      comboServiceSpy.getComboOfferById.and.returnValue(
        of({
          combo: {
            id: 27,
            en_name: 'Half Mirror 23',
            ar_name: 'هاف ميرور',
            pieces: 23,
            prices: 450,
            status: 1,
            type: 'half_mirror',
            created_at: '',
            updated_at: '',
            limits: [],
            getproduct: {} as unknown as Getproduct,
          },
        })
      );

      comboServiceSpy.getGroupLimits.and.returnValue(
        of({
          groups: [
            {
              latest_id: 1220,
              limit_group: 'nigiri_group',
              limit_count: 1,
              status: true,
              category_ids: [23, 24],
              categories: [
                { category_id: 23, en_name: 'Fried Nigiri', ar_name: 'نيجيري مقلى' },
                { category_id: 24, en_name: 'Nigiri', ar_name: 'نيجيري' },
              ],
            },
          ],
          available_categories: [
            { category_id: 30, en_name: 'Sashimi', ar_name: 'ساشيمي' },
          ],
          total: 1,
          pagination: null,
        })
      );

      comboServiceSpy.addGroupLimit.and.returnValue(of({ status: true }));

      await TestBed.configureTestingModule({
        imports: [DGroupLimitsComponent, NoopAnimationsModule],
        providers: [
          { provide: ComboService, useValue: comboServiceSpy },
          { provide: Router, useValue: routerSpy },
          { provide: NgxSpinnerService, useValue: spinnerSpy },
          {
            provide: ActivatedRoute,
            useValue: { paramMap: of(convertToParamMap({ id: '27' })) },
          },
        ],
      }).compileComponents();

      fixture = TestBed.createComponent(DGroupLimitsComponent);
      component = fixture.componentInstance;
      fixture.detectChanges();
    });

    it('defaults to newest first (latest_id desc) and rejects 0 as group limit', () => {
      expect(component.sortBy).toBe('latest_id');
      expect(component.sortDir).toBe('desc');

      component.popupCategoryIds = [30];
      component.popupLimitInput = '0';
      component.submitAddGroup();

      expect(component.popupError).toBe(LIMIT_GREATER_THAN_ZERO_ERROR);
      expect(comboServiceSpy.addGroupLimit).not.toHaveBeenCalled();

      component.popupLimitInput = '2';
      component.submitAddGroup();

      expect(comboServiceSpy.addGroupLimit).toHaveBeenCalledWith('27', {
        apply_to_type: null,
        limit_count: 2,
        category_ids: [30],
      });
    });

    it('rejects 0 in inline group limit edit and marks invalid state', () => {
      const row = component.rows[0];
      component.onLimitInputChange(row, '0');
      expect(row.validation_error).toBe(LIMIT_GREATER_THAN_ZERO_ERROR);
      expect(component.hasInvalidPendingRows).toBeTrue();

      component.onLimitInputChange(row, '3');
      expect(row.validation_error).toBeNull();
      expect(row.limit_count).toBe(3);
      expect(component.hasInvalidPendingRows).toBeFalse();
    });

    it('enforces 1:many category rule in Edit Categories dialog', () => {
      const row = component.rows[0];
      component.openEditCategoriesDialog(row);
      const optionIds = component.editingCategoriesOptions.map((c) => c.category_id);
      // Should include own categories (23, 24) + unassigned available category (30)
      expect(optionIds).toContain(23);
      expect(optionIds).toContain(24);
      expect(optionIds).toContain(30);
    });

    it('allows editing a group down to 1 category and rejects 0 categories', () => {
      const row = component.rows[0];
      component.openEditCategoriesDialog(row);

      component.editingCategoriesSelectedIds = [];
      component.applyEditedCategories();
      expect(component.editingCategoriesError).toContain('at least 1 category');
      expect(component.isEditCategoriesDialogVisible).toBeTrue();

      component.editingCategoriesSelectedIds = [23];
      component.applyEditedCategories();
      expect(component.isEditCategoriesDialogVisible).toBeFalse();
      expect(row.category_ids).toEqual([23]);
      expect(component.pendingChangesCount).toBe(1);
    });

    it('does not leak categories cached from other groups into Edit Categories dialog', () => {
      // Simulate a category that was previously loaded on another page and belongs to another group
      const internal = component as unknown as {
        categoryDirectory: Map<number, { category_id: number; en_name: string; ar_name: string; searchLabel: string }>;
      };
      internal.categoryDirectory.set(99, {
        category_id: 99,
        en_name: 'Other Page Group Cat',
        ar_name: 'فئة أخرى',
        searchLabel: 'Other Page Group Cat 99',
      });

      const row = component.rows[0];
      component.openEditCategoriesDialog(row);
      const optionIds = component.editingCategoriesOptions.map((c) => c.category_id);
      expect(optionIds).not.toContain(99);
    });

    it('hides unsaved assigned categories from other groups and Add Group until save', () => {
      comboServiceSpy.syncGroupLimits.and.returnValue(of({ status: true }));
      comboServiceSpy.getGroupLimits.and.returnValue(
        of({
          groups: [
            {
              latest_id: 1220,
              limit_group: 'Group 1',
              limit_count: 1,
              status: true,
              category_ids: [23, 24],
              categories: [
                { category_id: 23, en_name: 'Fried Nigiri', ar_name: 'نيجيري مقلى' },
                { category_id: 24, en_name: 'Nigiri', ar_name: 'نيجيري' },
              ],
            },
            {
              latest_id: 1219,
              limit_group: 'Group 2',
              limit_count: 2,
              status: true,
              category_ids: [25, 26],
              categories: [
                { category_id: 25, en_name: 'Maki', ar_name: 'ماكي' },
                { category_id: 26, en_name: 'Hoso', ar_name: 'هوسو' },
              ],
            },
          ],
          available_categories: [
            { category_id: 30, en_name: 'Sashimi', ar_name: 'ساشيمي' },
            { category_id: 31, en_name: 'Gunkan', ar_name: 'جونكان' },
          ],
          total: 2,
          pagination: { current_page: 1, per_page: 10, total: 2, last_page: 1 },
        })
      );

      component.retryLoad();

      // Edit Group 1 and assign category 30 without saving
      const group1 = component.rows[0];
      const group2 = component.rows[1];
      component.openEditCategoriesDialog(group1);
      component.editingCategoriesSelectedIds = [23, 24, 30];
      component.applyEditedCategories();

      expect(component.pendingAssignedCategoryIds).toContain(30);

      // Category 30 must be hidden in Add New Group
      expect(component.addGroupAvailableCategories.map((c) => c.category_id)).toEqual([31]);

      // Category 30 must be hidden in Edit Categories for Group 2
      component.openEditCategoriesDialog(group2);
      const group2OptionIds = component.editingCategoriesOptions.map((c) => c.category_id);
      expect(group2OptionIds).not.toContain(30);
      expect(group2OptionIds).toContain(31);

      // Save clears pendingAssignedCategoryIds
      component.saveChanges();
      expect(component.pendingAssignedCategoryIds).toEqual([]);
    });

    it('syncs only modified groups without refetching all pages', () => {
      comboServiceSpy.syncGroupLimits.and.returnValue(of({ status: true }));
      comboServiceSpy.getGroupLimits.and.returnValue(
        of({
          groups: [
            {
              latest_id: 1220,
              limit_group: 'nigiri_group',
              limit_count: 1,
              status: true,
              category_ids: [23, 24],
              categories: [
                { category_id: 23, en_name: 'Fried Nigiri', ar_name: 'نيجيري مقلى' },
                { category_id: 24, en_name: 'Nigiri', ar_name: 'نيجيري' },
              ],
            },
            {
              latest_id: 1219,
              limit_group: 'maki_group',
              limit_count: 2,
              status: true,
              category_ids: [10, 11],
              categories: [
                { category_id: 10, en_name: 'Maki', ar_name: 'ماكي' },
                { category_id: 11, en_name: 'Hoso Maki', ar_name: 'هوسو ماكي' },
              ],
            },
          ],
          available_categories: [],
          total: 5,
          pagination: { current_page: 1, per_page: 10, total: 5, last_page: 1 },
        })
      );

      component.retryLoad();
      comboServiceSpy.getGroupLimits.calls.reset();

      // Modify only the first group; table reports total=5 > rows.length=2 (simulates pagination)
      component.onLimitInputChange(component.rows[0], '4');
      component.saveChanges();

      expect(comboServiceSpy.syncGroupLimits).toHaveBeenCalledWith('27', {
        apply_to_type: null,
        groups: [
          {
            limit_group: 'nigiri_group',
            limit_count: 4,
            category_ids: [23, 24],
            status: true,
          },
        ],
      });
      // Only the post-save reload call should happen (no pre-save full list fetch)
      expect(comboServiceSpy.getGroupLimits.calls.count()).toBe(1);
    });

    it('warns when the backend ignores a status toggle after save', () => {
      const msgService = fixture.debugElement.injector.get(
        (component as unknown as { messageService: { constructor: new () => unknown } }).messageService
          .constructor as new () => { add: (msg: unknown) => void }
      );
      const addSpy = spyOn(msgService, 'add');

      comboServiceSpy.syncGroupLimits.and.returnValue(of({ status: true }));
      const row = component.rows[0];
      component.onToggleStatus(row, false);
      component.saveChanges();

      expect(addSpy).toHaveBeenCalledWith(
        jasmine.objectContaining({
          severity: 'warn',
          summary: 'Status Not Saved by Server',
        })
      );
    });

    it('builds rowsPerPageOptions with 10, 50, 100... capped at total', () => {
      component.totalRecords = 0;
      expect(component.rowsPerPageOptions).toEqual([10]);

      component.totalRecords = 2;
      expect(component.rowsPerPageOptions).toEqual([2]);

      component.totalRecords = 75;
      expect(component.rowsPerPageOptions).toEqual([10, 50, 75]);

      component.totalRecords = 150;
      expect(component.rowsPerPageOptions).toEqual([10, 50, 100, 150]);

      // When server returns total smaller than current rowsPerPage, clamp rowsPerPage to total
      comboServiceSpy.getGroupLimits.and.returnValue(
        of({
          groups: [
            {
              latest_id: 1,
              limit_group: 'Group 1',
              limit_count: 1,
              status: true,
              category_ids: [1],
              categories: [{ category_id: 1, en_name: 'Cat 1', ar_name: 'فئة 1' }],
            },
          ],
          available_categories: [],
          total: 1,
          pagination: { current_page: 1, per_page: 10, total: 1, last_page: 1 },
        })
      );

      component.retryLoad();
      expect(component.rowsPerPage).toBe(1);
      expect(component.rowsPerPageOptions).toEqual([1]);
    });
  });
});
