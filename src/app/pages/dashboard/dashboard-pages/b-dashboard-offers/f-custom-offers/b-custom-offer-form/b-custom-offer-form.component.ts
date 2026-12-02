import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  DestroyRef,
  ElementRef,
  inject,
  OnInit,
  ViewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { NgxSpinnerService } from 'ngx-spinner';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { InputTextModule } from 'primeng/inputtext';
import { RadioButtonModule } from 'primeng/radiobutton';
import { ToastModule } from 'primeng/toast';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  EMPTY,
  finalize,
  forkJoin,
  map,
  of,
  Subject,
  switchMap,
  tap,
  timer,
} from 'rxjs';
import { ComboData } from '../../../../../../core/Interfaces/b-combo/IGetAllComboOffers';
import { productsData } from '../../../../../../core/Interfaces/d-products/IGetAllProducts';
import { Category } from '../../../../../../core/Interfaces/d-products/IGetProductsCategories';
import {
  CustomOfferScheduleType,
  ICustomOffer,
  ICustomOfferCombo,
  ICustomOfferPayload,
} from '../../../../../../core/Interfaces/u-custom-offers/ICustomOffers';
import { ComboService } from '../../../../../../core/services/b-combo/combo.service';
import { CustomOffersService } from '../../../../../../core/services/u-custom-offers/custom-offers.service';
import { LoadingDataBannerComponent } from '../../../../../../shared/components/loading-data-banner/loading-data-banner.component';

interface WeekdayOption {
  label: string;
  short: string;
  value: number;
}

interface ScheduleModeOption {
  label: string;
  value: CustomOfferScheduleType;
  icon: string;
}

interface ICategoryProductsCache {
  items: productsData[];
  currentPage: number;
  lastPage: number;
  total: number;
}

interface IProductsFetchQuery {
  categoryId: number;
  page: number;
  search: string;
  append: boolean;
}

interface ISearchTrigger {
  categoryId: number;
  search: string;
}

@Component({
  selector: 'app-b-custom-offer-form',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    ButtonModule,
    InputTextModule,
    CheckboxModule,
    RadioButtonModule,
    ToastModule,
    LoadingDataBannerComponent,
  ],
  templateUrl: './b-custom-offer-form.component.html',
  styleUrl: './b-custom-offer-form.component.scss',
  providers: [MessageService],
})
export class BCustomOfferFormComponent implements OnInit {
  private fb = inject(FormBuilder);
  private customOffersService = inject(CustomOffersService);
  private comboService = inject(ComboService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private ngxSpinnerService = inject(NgxSpinnerService);
  private messageService = inject(MessageService);
  private destroyRef = inject(DestroyRef);

  @ViewChild('productsScrollContainer')
  productsScrollContainer?: ElementRef<HTMLElement>;

  offerForm!: FormGroup;
  isEditMode = false;
  offerId: string | null = null;
  isLoading = true;
  isSaving = false;
  isAllDay = false;
  serverMessageError: string | null = null;

  categories: Category[] = [];
  combos: ComboData[] = [];
  categorySearchTerm = '';
  comboSearchTerm = '';
  productSearchTerm = '';
  activeCategoryId: number | null = null;

  readonly productsLimit = 15;
  activeProducts: productsData[] = [];
  currentPage = 1;
  lastPage = 1;
  totalProducts = 0;
  isLoadingProducts = false;
  isLoadingMoreProducts = false;
  productsLoadError: string | null = null;
  private lastFailedQuery: IProductsFetchQuery | null = null;

  private categoryProductsCache = new Map<number, ICategoryProductsCache>();
  private productCategoryMap = new Map<number, number>();
  private productsQuery$ = new Subject<IProductsFetchQuery | null>();
  private searchSubject$ = new Subject<ISearchTrigger>();

  readonly scheduleModes: ScheduleModeOption[] = [
    { label: 'Weekdays', value: 'weekdays', icon: 'pi pi-calendar' },
    { label: 'Day of Month', value: 'month_day', icon: 'pi pi-calendar-plus' },
    { label: 'Single Date', value: 'date', icon: 'pi pi-calendar-minus' },
    { label: 'Date Range', value: 'range', icon: 'pi pi-sliders-h' },
  ];

  readonly weekdays: WeekdayOption[] = [
    { label: 'Sunday', short: 'Sun', value: 0 },
    { label: 'Monday', short: 'Mon', value: 1 },
    { label: 'Tuesday', short: 'Tue', value: 2 },
    { label: 'Wednesday', short: 'Wed', value: 3 },
    { label: 'Thursday', short: 'Thu', value: 4 },
    { label: 'Friday', short: 'Fri', value: 5 },
    { label: 'Saturday', short: 'Sat', value: 6 },
  ];

  readonly monthDays: number[] = Array.from({ length: 31 }, (_, i) => i + 1);

  ngOnInit(): void {
    this.initForm();
    this.setupProductsStreams();
    this.offerId = this.route.snapshot.paramMap.get('id');
    this.isEditMode = Boolean(this.offerId);
    this.loadInitialData();
  }

  private initForm(): void {
    this.offerForm = this.fb.group(
      {
        title_en: [
          '',
          [
            Validators.required,
            Validators.minLength(2),
            Validators.maxLength(100),
            this.notOnlyWhitespaceValidator,
          ],
        ],
        title_ar: [
          '',
          [
            Validators.required,
            Validators.minLength(2),
            Validators.maxLength(100),
            this.notOnlyWhitespaceValidator,
          ],
        ],
        discount_percentage: [
          0,
          [Validators.required, Validators.min(0), Validators.max(100)],
        ],
        schedule_type: ['weekdays' as CustomOfferScheduleType, Validators.required],
        days: [[] as number[]],
        days_of_month: [[] as number[]],
        start_date: [''],
        end_date: [''],
        start_time: [
          '00:00',
          [Validators.required, Validators.pattern(/^([01]\d|2[0-3]):([0-5]\d)$/)],
        ],
        end_time: [
          '23:59',
          [Validators.required, Validators.pattern(/^([01]\d|2[0-3]):([0-5]\d)$/)],
        ],
        category_ids: [[] as number[], [this.nonEmptyArrayValidator]],
        excluded_product_ids: [[] as number[]],
        combo_ids: [[] as number[]],
        is_active: [true, Validators.required],
        apply_tax: [true, Validators.required],
        apply_service: [false, Validators.required],
        show_on_home: [false, Validators.required],
      },
      {
        validators: [this.timeRangeValidator, this.dateRangeValidator],
      }
    );

    this.applyScheduleValidators('weekdays');

    this.offerForm.get('schedule_type')?.valueChanges.subscribe((mode) => {
      this.applyScheduleValidators(mode);
    });

    this.offerForm.get('start_time')?.valueChanges.subscribe(() => {
      this.clearServerError('start_time');
      this.offerForm.updateValueAndValidity({ emitEvent: false });
    });

    this.offerForm.get('end_time')?.valueChanges.subscribe(() => {
      this.clearServerError('end_time');
      this.offerForm.updateValueAndValidity({ emitEvent: false });
    });

    this.offerForm.get('start_date')?.valueChanges.subscribe(() => {
      this.clearServerError('start_date');
      this.offerForm.updateValueAndValidity({ emitEvent: false });
    });

    this.offerForm.get('end_date')?.valueChanges.subscribe(() => {
      this.clearServerError('end_date');
      this.offerForm.updateValueAndValidity({ emitEvent: false });
    });
  }

  private loadInitialData(): void {
    this.isLoading = true;
    const offerRequest =
      this.isEditMode && this.offerId
        ? this.customOffersService.getOfferById(this.offerId)
        : of(null);

    forkJoin({
      categoriesRes: this.customOffersService.getCategories(),
      combosRes: this.comboService
        .getAllComboOffers(1, 100)
        .pipe(catchError(() => of(null))),
      offerRes: offerRequest,
    }).subscribe({
      next: ({ categoriesRes, combosRes, offerRes }) => {
        this.categories = categoriesRes?.categories || [];
        this.combos = combosRes?.combos?.data || [];

        if (this.isEditMode) {
          const offer = offerRes?.offer;
          if (!offer) {
            this.messageService.add({
              severity: 'error',
              summary: 'Not Found',
              detail: offerRes?.message || 'Offer not found.',
            });
            this.router.navigate(['/dashboard/offers/custom-offers/custom-offers-index']);
            return;
          }
          this.patchOfferData(offer);
        }

        this.isLoading = false;
      },
      error: (err) => {
        this.isLoading = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'Failed to load form data.',
        });
        if (this.isEditMode) {
          this.router.navigate(['/dashboard/offers/custom-offers/custom-offers-index']);
        }
      },
    });
  }

  private patchOfferData(offer: ICustomOffer): void {
    const categoryIds = (offer.categories || []).map((c) => c.category_id);
    const excludedProductIds = (offer.excluded_products || []).map((p) => {
      this.productCategoryMap.set(p.product_id, p.category_id);
      return p.product_id;
    });
    const rawCombos = offer.combos ?? offer.compos ?? offer.combo_ids;
    const comboIds = Array.isArray(rawCombos)
      ? rawCombos
        .map((item: ICustomOfferCombo | number | string) =>
          typeof item === 'object' && item !== null
            ? Number(item.combo_id ?? item.id)
            : Number(item)
        )
        .filter((id) => Number.isFinite(id))
      : [];

    this.applyScheduleValidators(offer.schedule_type);

    const monthDays = Array.isArray(offer.days_of_month)
      ? [...offer.days_of_month]
      : Array.isArray(offer.day_of_month)
        ? [...offer.day_of_month]
        : typeof offer.day_of_month === 'number'
          ? [offer.day_of_month]
          : [];

    const startTime = this.formatTimeToHHmm(offer.start_time) || '00:00';
    const endTime = this.formatTimeToHHmm(offer.end_time) || '23:59';

    this.offerForm.patchValue({
      title_en: offer.title_en ?? '',
      title_ar: offer.title_ar ?? '',
      discount_percentage: offer.discount_percentage ?? null,
      schedule_type: offer.schedule_type ?? 'weekdays',
      days: Array.isArray(offer.days) ? [...offer.days] : [],
      days_of_month: monthDays,
      start_date: offer.start_date ?? '',
      end_date: offer.end_date ?? '',
      start_time: startTime,
      end_time: endTime,
      category_ids: categoryIds,
      excluded_product_ids: excludedProductIds,
      combo_ids: comboIds,
      is_active: Boolean(offer.is_active),
      apply_tax: Boolean(offer.apply_tax),
      apply_service: Boolean(offer.apply_service),
      show_on_home: Boolean(offer.show_on_home),
    });

    this.setAllDayState(startTime === '00:00' && endTime === '23:59');

    if (categoryIds.length > 0) {
      this.switchActiveCategory(categoryIds[0]);
    }

    this.offerForm.markAsPristine();
  }

  private applyScheduleValidators(mode: CustomOfferScheduleType): void {
    const daysCtrl = this.offerForm.get('days');
    const daysOfMonthCtrl = this.offerForm.get('days_of_month');
    const startDateCtrl = this.offerForm.get('start_date');
    const endDateCtrl = this.offerForm.get('end_date');

    daysCtrl?.clearValidators();
    daysOfMonthCtrl?.clearValidators();
    startDateCtrl?.clearValidators();
    endDateCtrl?.clearValidators();

    if (mode === 'weekdays') {
      daysCtrl?.setValidators([this.nonEmptyArrayValidator]);
    } else if (mode === 'month_day') {
      daysOfMonthCtrl?.setValidators([this.nonEmptyArrayValidator]);
    } else if (mode === 'date') {
      startDateCtrl?.setValidators([Validators.required]);
    } else if (mode === 'range') {
      startDateCtrl?.setValidators([Validators.required]);
      endDateCtrl?.setValidators([Validators.required]);
    }

    daysCtrl?.updateValueAndValidity({ emitEvent: false });
    daysOfMonthCtrl?.updateValueAndValidity({ emitEvent: false });
    startDateCtrl?.updateValueAndValidity({ emitEvent: false });
    endDateCtrl?.updateValueAndValidity({ emitEvent: false });
    this.offerForm.updateValueAndValidity({ emitEvent: false });
  }

  // Schedule helpers
  get currentScheduleType(): CustomOfferScheduleType {
    return this.offerForm.get('schedule_type')?.value as CustomOfferScheduleType;
  }

  selectScheduleMode(mode: CustomOfferScheduleType): void {
    this.offerForm.get('schedule_type')?.setValue(mode);
    this.serverMessageError = null;
  }

  onAllDayToggle(checked: boolean): void {
    this.setAllDayState(checked);
    this.offerForm.markAsDirty();
    this.serverMessageError = null;
  }

  private setAllDayState(checked: boolean): void {
    this.isAllDay = checked;
    const startCtrl = this.offerForm.get('start_time');
    const endCtrl = this.offerForm.get('end_time');

    if (checked) {
      startCtrl?.setValue('00:00', { emitEvent: false });
      endCtrl?.setValue('23:59', { emitEvent: false });
      startCtrl?.disable({ emitEvent: false });
      endCtrl?.disable({ emitEvent: false });
      this.clearServerError('start_time');
      this.clearServerError('end_time');
    } else {
      startCtrl?.enable({ emitEvent: false });
      endCtrl?.enable({ emitEvent: false });
    }

    this.offerForm.updateValueAndValidity({ emitEvent: false });
  }

  get selectedWeekdays(): number[] {
    return (this.offerForm.get('days')?.value as number[]) || [];
  }

  isWeekdaySelected(dayValue: number): boolean {
    return this.selectedWeekdays.includes(dayValue);
  }

  toggleWeekday(dayValue: number): void {
    this.toggleNumericControlValue('days', dayValue);
  }

  get selectedMonthDays(): number[] {
    return (this.offerForm.get('days_of_month')?.value as number[]) || [];
  }

  isMonthDaySelected(day: number): boolean {
    return this.selectedMonthDays.includes(day);
  }

  toggleMonthDay(day: number): void {
    this.toggleNumericControlValue('days_of_month', day);
  }

  private toggleNumericControlValue(
    controlName: 'days' | 'days_of_month',
    value: number
  ): void {
    const ctrl = this.offerForm.get(controlName);
    const current = new Set((ctrl?.value as number[]) || []);
    if (current.has(value)) {
      current.delete(value);
    } else {
      current.add(value);
    }
    const sorted = Array.from(current).sort((a, b) => a - b);
    ctrl?.setValue(sorted);
    ctrl?.markAsDirty();
    ctrl?.markAsTouched();
    this.clearServerError(controlName);
  }

  // Categories & Excluded Products helpers
  get selectedCategoryIds(): number[] {
    return (this.offerForm.get('category_ids')?.value as number[]) || [];
  }

  get excludedProductIds(): number[] {
    return (this.offerForm.get('excluded_product_ids')?.value as number[]) || [];
  }

  get filteredCategories(): Category[] {
    const query = this.categorySearchTerm.trim().toLowerCase();
    if (!query) return this.categories;
    return this.categories.filter(
      (cat) =>
        cat.en_name.toLowerCase().includes(query) ||
        cat.ar_name.toLowerCase().includes(query)
    );
  }

  get activeCategory(): Category | null {
    if (this.activeCategoryId === null) return null;
    return this.categories.find((c) => c.id === this.activeCategoryId) || null;
  }

  get hasMoreProducts(): boolean {
    return this.currentPage < this.lastPage;
  }

  private setupProductsStreams(): void {
    this.productsQuery$
      .pipe(
        tap((query) => {
          this.productsLoadError = null;
          if (!query) {
            this.isLoadingProducts = false;
            this.isLoadingMoreProducts = false;
            return;
          }
          if (query.append) {
            this.isLoadingMoreProducts = true;
          } else {
            this.isLoadingProducts = true;
          }
        }),
        switchMap((query) => {
          if (!query) {
            return EMPTY;
          }
          return this.customOffersService
            .getProductsByCategory({
              categoryId: query.categoryId,
              page: query.page,
              limit: this.productsLimit,
              search: query.search,
            })
            .pipe(
              map((res) => ({ res, query, error: null as unknown })),
              catchError((err) => of({ res: null, query, error: err }))
            );
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(({ res, query, error }) => {
        this.isLoadingProducts = false;
        this.isLoadingMoreProducts = false;

        if (error || !res?.products) {
          this.lastFailedQuery = query;
          this.productsLoadError = 'Failed to load products. Please try again.';
          return;
        }

        this.lastFailedQuery = null;
        const pageData = res.products;
        const incoming = Array.isArray(pageData.data) ? pageData.data : [];

        incoming.forEach((product) => {
          this.productCategoryMap.set(
            product.id,
            Number(product.category_id ?? query.categoryId)
          );
        });

        if (query.append) {
          const existingIds = new Set(this.activeProducts.map((p) => p.id));
          const uniqueIncoming = incoming.filter((p) => !existingIds.has(p.id));
          this.activeProducts = [...this.activeProducts, ...uniqueIncoming];
        } else {
          this.activeProducts = incoming;
        }

        this.currentPage = Number(pageData.current_page || query.page);
        this.lastPage = Number(pageData.last_page || this.currentPage);
        this.totalProducts = Number(pageData.total ?? this.activeProducts.length);

        if (!query.search.trim()) {
          this.categoryProductsCache.set(query.categoryId, {
            items: this.activeProducts,
            currentPage: this.currentPage,
            lastPage: this.lastPage,
            total: this.totalProducts,
          });
        }
      });

    this.searchSubject$
      .pipe(
        debounceTime(350),
        distinctUntilChanged(
          (a, b) => a.categoryId === b.categoryId && a.search === b.search
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe(({ categoryId, search }) => {
        if (this.activeCategoryId !== categoryId) return;
        this.resetScrollPosition();

        if (!search) {
          const cached = this.categoryProductsCache.get(categoryId);
          if (cached) {
            this.restoreFromCache(cached);
            this.productsQuery$.next(null);
            return;
          }
        }

        this.activeProducts = [];
        this.currentPage = 1;
        this.lastPage = 1;
        this.totalProducts = 0;
        this.productsQuery$.next({
          categoryId,
          page: 1,
          search,
          append: false,
        });
      });
  }

  isCategorySelected(categoryId: number): boolean {
    return this.selectedCategoryIds.includes(categoryId);
  }

  onCategoryCheckboxChange(category: Category, checked: boolean): void {
    const selected = new Set(this.selectedCategoryIds);
    let nextActiveCategoryId = this.activeCategoryId;

    if (checked) {
      selected.add(category.id);
      nextActiveCategoryId = category.id;
    } else {
      selected.delete(category.id);
      this.removeExcludedProductsForCategory(category.id);
      if (this.activeCategoryId === category.id) {
        const remaining = Array.from(selected);
        nextActiveCategoryId = remaining.length > 0 ? remaining[0] : null;
      }
    }

    const ctrl = this.offerForm.get('category_ids');
    ctrl?.setValue(Array.from(selected));
    ctrl?.markAsDirty();
    ctrl?.markAsTouched();
    this.clearServerError('category_ids');
    this.serverMessageError = null;

    if (checked || this.activeCategoryId !== nextActiveCategoryId) {
      this.switchActiveCategory(nextActiveCategoryId);
    }
  }

  focusCategory(category: Category): void {
    if (!this.isCategorySelected(category.id)) {
      this.onCategoryCheckboxChange(category, true);
      return;
    }
    if (this.activeCategoryId === category.id) return;
    this.switchActiveCategory(category.id);
  }

  toggleSelectAllCategories(): void {
    const ctrl = this.offerForm.get('category_ids');
    if (this.selectedCategoryIds.length === this.categories.length) {
      ctrl?.setValue([]);
      this.offerForm.get('excluded_product_ids')?.setValue([]);
      this.switchActiveCategory(null);
    } else {
      const allIds = this.categories.map((c) => c.id);
      ctrl?.setValue(allIds);
      if (allIds.length > 0 && this.activeCategoryId === null) {
        this.switchActiveCategory(allIds[0]);
      }
    }
    ctrl?.markAsDirty();
    ctrl?.markAsTouched();
    this.clearServerError('category_ids');
    this.serverMessageError = null;
  }

  // Half Mirror (Combos) helpers
  get selectedComboIds(): number[] {
    return (this.offerForm.get('combo_ids')?.value as number[]) || [];
  }

  get filteredCombos(): ComboData[] {
    const query = this.comboSearchTerm.trim().toLowerCase();
    if (!query) return this.combos;
    return this.combos.filter(
      (combo) =>
        combo.en_name.toLowerCase().includes(query) ||
        combo.ar_name.toLowerCase().includes(query) ||
        String(combo.id).includes(query)
    );
  }

  isComboSelected(comboId: number): boolean {
    return this.selectedComboIds.includes(comboId);
  }

  onComboCheckboxChange(comboId: number, checked: boolean): void {
    const selected = new Set(this.selectedComboIds);
    if (checked) {
      selected.add(comboId);
    } else {
      selected.delete(comboId);
    }

    const ctrl = this.offerForm.get('combo_ids');
    ctrl?.setValue(Array.from(selected));
    ctrl?.markAsDirty();
    ctrl?.markAsTouched();
    this.clearServerError('combo_ids');
    this.serverMessageError = null;
  }

  toggleSelectAllCombos(): void {
    const ctrl = this.offerForm.get('combo_ids');
    if (this.selectedComboIds.length === this.combos.length) {
      ctrl?.setValue([]);
    } else {
      ctrl?.setValue(this.combos.map((c) => c.id));
    }
    ctrl?.markAsDirty();
    ctrl?.markAsTouched();
    this.clearServerError('combo_ids');
    this.serverMessageError = null;
  }

  private switchActiveCategory(categoryId: number | null): void {
    this.activeCategoryId = categoryId;
    this.productSearchTerm = '';
    this.productsLoadError = null;
    this.lastFailedQuery = null;
    this.resetScrollPosition();

    if (categoryId === null) {
      this.activeProducts = [];
      this.currentPage = 1;
      this.lastPage = 1;
      this.totalProducts = 0;
      this.productsQuery$.next(null);
      return;
    }

    const cached = this.categoryProductsCache.get(categoryId);
    if (cached) {
      this.restoreFromCache(cached);
      this.productsQuery$.next(null);
      return;
    }

    this.activeProducts = [];
    this.currentPage = 1;
    this.lastPage = 1;
    this.totalProducts = 0;
    this.productsQuery$.next({
      categoryId,
      page: 1,
      search: '',
      append: false,
    });
  }

  private restoreFromCache(cached: ICategoryProductsCache): void {
    this.activeProducts = [...cached.items];
    this.currentPage = cached.currentPage;
    this.lastPage = cached.lastPage;
    this.totalProducts = cached.total;
    this.productsLoadError = null;
  }

  onProductSearchChange(term: string): void {
    this.productSearchTerm = term;
    if (this.activeCategoryId === null) return;
    this.searchSubject$.next({
      categoryId: this.activeCategoryId,
      search: term.trim(),
    });
  }

  onProductsScroll(event: Event): void {
    if (
      this.activeCategoryId === null ||
      this.isLoadingProducts ||
      this.isLoadingMoreProducts ||
      !this.hasMoreProducts ||
      this.productsLoadError
    ) {
      return;
    }

    const el = event.target as HTMLElement;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    if (distanceFromBottom <= 60) {
      this.loadNextProductsPage();
    }
  }

  loadNextProductsPage(): void {
    if (
      this.activeCategoryId === null ||
      this.isLoadingProducts ||
      this.isLoadingMoreProducts ||
      !this.hasMoreProducts
    ) {
      return;
    }

    this.productsQuery$.next({
      categoryId: this.activeCategoryId,
      page: this.currentPage + 1,
      search: this.productSearchTerm.trim(),
      append: true,
    });
  }

  retryLoadProducts(): void {
    if (this.lastFailedQuery) {
      this.productsQuery$.next({ ...this.lastFailedQuery });
      return;
    }
    if (this.activeCategoryId !== null) {
      this.productsQuery$.next({
        categoryId: this.activeCategoryId,
        page: 1,
        search: this.productSearchTerm.trim(),
        append: false,
      });
    }
  }

  private resetScrollPosition(): void {
    if (this.productsScrollContainer?.nativeElement) {
      this.productsScrollContainer.nativeElement.scrollTop = 0;
    }
  }

  private removeExcludedProductsForCategory(categoryId: number): void {
    const filteredExcluded = this.excludedProductIds.filter(
      (id) => this.productCategoryMap.get(id) !== categoryId
    );
    this.offerForm.get('excluded_product_ids')?.setValue(filteredExcluded);
  }

  getExcludedCountForCategory(categoryId: number): number {
    let count = 0;
    this.excludedProductIds.forEach((id) => {
      if (this.productCategoryMap.get(id) === categoryId) {
        count++;
      }
    });
    return count;
  }

  isProductExcluded(productId: number): boolean {
    return this.excludedProductIds.includes(productId);
  }

  onProductExcludeChange(productId: number, excluded: boolean): void {
    if (this.activeCategoryId !== null && !this.productCategoryMap.has(productId)) {
      this.productCategoryMap.set(productId, this.activeCategoryId);
    }
    const current = new Set(this.excludedProductIds);
    if (excluded) {
      current.add(productId);
    } else {
      current.delete(productId);
    }
    const ctrl = this.offerForm.get('excluded_product_ids');
    ctrl?.setValue(Array.from(current));
    ctrl?.markAsDirty();
    this.clearServerError('excluded_product_ids');
  }

  // Submit
  onSubmit(): void {
    this.serverMessageError = null;
    this.offerForm.markAllAsTouched();

    if (this.offerForm.invalid) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Please check the highlighted fields before saving.',
      });
      return;
    }

    const payload = this.buildPayload();
    this.isSaving = true;
    this.ngxSpinnerService.show('actionsLoader');

    const request$ =
      this.isEditMode && this.offerId
        ? this.customOffersService.updateOffer(this.offerId, payload)
        : this.customOffersService.createOffer(payload);

    request$
      .pipe(
        finalize(() => {
          this.isSaving = false;
          timer(200).subscribe(() =>
            this.ngxSpinnerService.hide('actionsLoader')
          );
        })
      )
      .subscribe({
        next: (res) => {
          this.messageService.add({
            severity: 'success',
            summary: this.isEditMode ? 'Updated' : 'Created',
            detail:
              res.message ||
              `Offer ${this.isEditMode ? 'updated' : 'created'} successfully.`,
          });
          this.router.navigate([
            '/dashboard/offers/custom-offers/custom-offers-index',
          ]);
        },
        error: (err: HttpErrorResponse) => {
          this.handleServerError(err);
        },
      });
  }

  private buildPayload(): ICustomOfferPayload {
    const val = this.offerForm.getRawValue();
    const scheduleType = val.schedule_type as CustomOfferScheduleType;

    // Filter excluded products to only those belonging to selected categories
    const selectedSet = new Set<number>(val.category_ids || []);
    const validExcluded = (val.excluded_product_ids || []).filter((prodId: number) => {
      const catId = this.productCategoryMap.get(prodId);
      return catId === undefined || selectedSet.has(catId);
    });

    const payload: ICustomOfferPayload = {
      title_en: String(val.title_en || '').trim(),
      title_ar: String(val.title_ar || '').trim(),
      discount_percentage: Number(val.discount_percentage),
      schedule_type: scheduleType,
      start_time: this.formatTimeToHHmm(val.start_time),
      end_time: this.formatTimeToHHmm(val.end_time),
      is_active: Boolean(val.is_active),
      apply_tax: Boolean(val.apply_tax),
      apply_service: Boolean(val.apply_service),
      show_on_home: Boolean(val.show_on_home),
      include_half_mirror: false,
      category_ids: val.category_ids || [],
      excluded_product_ids: validExcluded,
      combo_ids: val.combo_ids || [],
    };

    if (scheduleType === 'weekdays') {
      payload.days = val.days || [];
    } else if (scheduleType === 'month_day') {
      payload.days_of_month = val.days_of_month || [];
    } else if (scheduleType === 'date') {
      payload.start_date = val.start_date;
    } else if (scheduleType === 'range') {
      payload.start_date = val.start_date;
      payload.end_date = val.end_date;
    }

    return payload;
  }

  private handleServerError(err: HttpErrorResponse): void {
    const body = err?.error;
    if (body?.errors && typeof body.errors === 'object') {
      Object.entries(body.errors).forEach(([field, messages]) => {
        const msg = Array.isArray(messages) ? messages[0] : String(messages);
        const ctrl = this.offerForm.get(field);
        if (ctrl) {
          ctrl.setErrors({ ...(ctrl.errors || {}), serverError: msg });
          ctrl.markAsTouched();
        }
      });
    }

    const message =
      body?.message || 'Validation failed. Please review your entries.';
    this.serverMessageError = message;
    this.messageService.add({
      severity: 'error',
      summary: 'Error',
      detail: message,
    });
  }

  // Validators & UI helpers
  notOnlyWhitespaceValidator(control: AbstractControl): ValidationErrors | null {
    if (
      typeof control.value === 'string' &&
      control.value.length > 0 &&
      control.value.trim().length === 0
    ) {
      return { whitespaceOnly: true };
    }
    return null;
  }

  nonEmptyArrayValidator(control: AbstractControl): ValidationErrors | null {
    return Array.isArray(control.value) && control.value.length > 0
      ? null
      : { emptyArray: true };
  }

  timeRangeValidator(group: AbstractControl): ValidationErrors | null {
    const start = group.get('start_time')?.value;
    const end = group.get('end_time')?.value;
    if (!start || !end) return null;

    return start < end ? null : { timeOrderInvalid: true };
  }

  dateRangeValidator(group: AbstractControl): ValidationErrors | null {
    const mode = group.get('schedule_type')?.value;
    if (mode !== 'range') return null;

    const startDate = group.get('start_date')?.value;
    const endDate = group.get('end_date')?.value;
    if (!startDate || !endDate) return null;

    return endDate >= startDate ? null : { dateOrderInvalid: true };
  }

  isFieldInvalid(fieldName: string): boolean {
    const ctrl = this.offerForm.get(fieldName);
    return !!(ctrl && (ctrl.dirty || ctrl.touched) && ctrl.invalid);
  }

  getFieldError(fieldName: string): string | null {
    const ctrl = this.offerForm.get(fieldName);
    if (!ctrl || !(ctrl.dirty || ctrl.touched) || !ctrl.errors) {
      return null;
    }

    if (ctrl.errors['serverError']) return ctrl.errors['serverError'];
    if (ctrl.errors['required']) return 'This field is required.';
    if (ctrl.errors['whitespaceOnly']) return 'Cannot contain only spaces.';
    if (ctrl.errors['minlength']) {
      return `Minimum ${ctrl.errors['minlength'].requiredLength} characters required.`;
    }
    if (ctrl.errors['maxlength']) {
      return `Maximum ${ctrl.errors['maxlength'].requiredLength} characters allowed.`;
    }
    if (ctrl.errors['min']) return `Value must be at least ${ctrl.errors['min'].min}.`;
    if (ctrl.errors['max']) return `Value cannot exceed ${ctrl.errors['max'].max}.`;
    if (ctrl.errors['pattern']) return 'Invalid format (use HH:mm).';
    if (ctrl.errors['emptyArray']) return 'Please make at least one selection.';

    return 'Invalid value.';
  }

  isTimeOrderInvalid(): boolean {
    const start = this.offerForm.get('start_time');
    const end = this.offerForm.get('end_time');
    const interacted = !!(
      start?.dirty ||
      start?.touched ||
      end?.dirty ||
      end?.touched
    );
    return interacted && this.offerForm.hasError('timeOrderInvalid');
  }

  isDateOrderInvalid(): boolean {
    const start = this.offerForm.get('start_date');
    const end = this.offerForm.get('end_date');
    const interacted = !!(
      start?.dirty ||
      start?.touched ||
      end?.dirty ||
      end?.touched
    );
    return interacted && this.offerForm.hasError('dateOrderInvalid');
  }

  private clearServerError(fieldName: string): void {
    const ctrl = this.offerForm.get(fieldName);
    if (ctrl?.errors?.['serverError']) {
      const { serverError, ...rest } = ctrl.errors;
      ctrl.setErrors(Object.keys(rest).length ? rest : null);
    }
  }

  private formatTimeToHHmm(time: string | null | undefined): string {
    if (!time) return '';
    const parts = time.split(':');
    if (parts.length >= 2) {
      return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}`;
    }
    return time;
  }
}
