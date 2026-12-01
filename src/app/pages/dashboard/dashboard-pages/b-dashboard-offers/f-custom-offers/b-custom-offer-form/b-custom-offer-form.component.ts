import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnInit } from '@angular/core';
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
import { finalize, forkJoin, of, timer } from 'rxjs';
import { Product } from '../../../../../../core/Interfaces/b-combo/IGetAllComboProducts';
import { Category } from '../../../../../../core/Interfaces/d-products/IGetProductsCategories';
import {
  CustomOfferScheduleType,
  ICustomOffer,
  ICustomOfferPayload,
} from '../../../../../../core/Interfaces/u-custom-offers/ICustomOffers';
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
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private ngxSpinnerService = inject(NgxSpinnerService);
  private messageService = inject(MessageService);

  offerForm!: FormGroup;
  isEditMode = false;
  offerId: string | null = null;
  isLoading = true;
  isSaving = false;
  serverMessageError: string | null = null;

  categories: Category[] = [];
  categorySearchTerm = '';
  productSearchTerm = '';
  activeCategoryId: number | null = null;

  private productsByCategory = new Map<number, Product[]>();
  private excludedProductCategoryMap = new Map<number, number>();
  private loadingCategoryIds = new Set<number>();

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
          null,
          [Validators.required, Validators.min(1), Validators.max(100)],
        ],
        schedule_type: ['weekdays' as CustomOfferScheduleType, Validators.required],
        days: [[] as number[]],
        day_of_month: [null as number | null],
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
        is_active: [true, Validators.required],
        apply_tax: [true, Validators.required],
        apply_service: [false, Validators.required],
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
      offerRes: offerRequest,
    }).subscribe({
      next: ({ categoriesRes, offerRes }) => {
        this.categories = categoriesRes?.categories || [];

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
      this.excludedProductCategoryMap.set(p.product_id, p.category_id);
      return p.product_id;
    });

    this.applyScheduleValidators(offer.schedule_type);

    this.offerForm.patchValue({
      title_en: offer.title_en ?? '',
      title_ar: offer.title_ar ?? '',
      discount_percentage: offer.discount_percentage ?? null,
      schedule_type: offer.schedule_type ?? 'weekdays',
      days: Array.isArray(offer.days) ? [...offer.days] : [],
      day_of_month: offer.day_of_month ?? null,
      start_date: offer.start_date ?? '',
      end_date: offer.end_date ?? '',
      start_time: this.formatTimeToHHmm(offer.start_time) || '00:00',
      end_time: this.formatTimeToHHmm(offer.end_time) || '23:59',
      category_ids: categoryIds,
      excluded_product_ids: excludedProductIds,
      is_active: Boolean(offer.is_active),
      apply_tax: Boolean(offer.apply_tax),
      apply_service: Boolean(offer.apply_service),
    });

    if (categoryIds.length > 0) {
      this.activeCategoryId = categoryIds[0];
      this.fetchProductsForCategories(categoryIds);
    }

    this.offerForm.markAsPristine();
  }

  private applyScheduleValidators(mode: CustomOfferScheduleType): void {
    const daysCtrl = this.offerForm.get('days');
    const dayOfMonthCtrl = this.offerForm.get('day_of_month');
    const startDateCtrl = this.offerForm.get('start_date');
    const endDateCtrl = this.offerForm.get('end_date');

    daysCtrl?.clearValidators();
    dayOfMonthCtrl?.clearValidators();
    startDateCtrl?.clearValidators();
    endDateCtrl?.clearValidators();

    if (mode === 'weekdays') {
      daysCtrl?.setValidators([this.nonEmptyArrayValidator]);
    } else if (mode === 'month_day') {
      dayOfMonthCtrl?.setValidators([
        Validators.required,
        Validators.min(1),
        Validators.max(31),
      ]);
    } else if (mode === 'date') {
      startDateCtrl?.setValidators([Validators.required]);
    } else if (mode === 'range') {
      startDateCtrl?.setValidators([Validators.required]);
      endDateCtrl?.setValidators([Validators.required]);
    }

    daysCtrl?.updateValueAndValidity({ emitEvent: false });
    dayOfMonthCtrl?.updateValueAndValidity({ emitEvent: false });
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

  get selectedWeekdays(): number[] {
    return (this.offerForm.get('days')?.value as number[]) || [];
  }

  isWeekdaySelected(dayValue: number): boolean {
    return this.selectedWeekdays.includes(dayValue);
  }

  toggleWeekday(dayValue: number): void {
    const current = new Set(this.selectedWeekdays);
    if (current.has(dayValue)) {
      current.delete(dayValue);
    } else {
      current.add(dayValue);
    }
    const sorted = Array.from(current).sort((a, b) => a - b);
    const ctrl = this.offerForm.get('days');
    ctrl?.setValue(sorted);
    ctrl?.markAsDirty();
    ctrl?.markAsTouched();
    this.clearServerError('days');
  }

  get selectedMonthDay(): number | null {
    return this.offerForm.get('day_of_month')?.value ?? null;
  }

  selectMonthDay(day: number): void {
    const ctrl = this.offerForm.get('day_of_month');
    ctrl?.setValue(day);
    ctrl?.markAsDirty();
    ctrl?.markAsTouched();
    this.clearServerError('day_of_month');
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

  get isActiveCategoryProductsLoading(): boolean {
    return (
      this.activeCategoryId !== null &&
      this.loadingCategoryIds.has(this.activeCategoryId)
    );
  }

  get activeCategoryProducts(): Product[] {
    if (this.activeCategoryId === null) return [];
    const list = this.productsByCategory.get(this.activeCategoryId) || [];
    const query = this.productSearchTerm.trim().toLowerCase();
    if (!query) return list;
    return list.filter(
      (product) =>
        product.en_food_name.toLowerCase().includes(query) ||
        product.ar_food_name.toLowerCase().includes(query)
    );
  }

  isCategorySelected(categoryId: number): boolean {
    return this.selectedCategoryIds.includes(categoryId);
  }

  onCategoryCheckboxChange(category: Category, checked: boolean): void {
    const selected = new Set(this.selectedCategoryIds);

    if (checked) {
      selected.add(category.id);
      this.activeCategoryId = category.id;
      this.productSearchTerm = '';
      if (!this.productsByCategory.has(category.id)) {
        this.fetchProductsForCategories([category.id]);
      }
    } else {
      selected.delete(category.id);
      this.removeExcludedProductsForCategory(category.id);
      if (this.activeCategoryId === category.id) {
        const remaining = Array.from(selected);
        this.activeCategoryId = remaining.length > 0 ? remaining[0] : null;
      }
    }

    const ctrl = this.offerForm.get('category_ids');
    ctrl?.setValue(Array.from(selected));
    ctrl?.markAsDirty();
    ctrl?.markAsTouched();
    this.clearServerError('category_ids');
    this.serverMessageError = null;
  }

  focusCategory(category: Category): void {
    if (!this.isCategorySelected(category.id)) {
      this.onCategoryCheckboxChange(category, true);
      return;
    }
    this.activeCategoryId = category.id;
    this.productSearchTerm = '';
    if (!this.productsByCategory.has(category.id)) {
      this.fetchProductsForCategories([category.id]);
    }
  }

  toggleSelectAllCategories(): void {
    const ctrl = this.offerForm.get('category_ids');
    if (this.selectedCategoryIds.length === this.categories.length) {
      ctrl?.setValue([]);
      this.offerForm.get('excluded_product_ids')?.setValue([]);
      this.activeCategoryId = null;
    } else {
      const allIds = this.categories.map((c) => c.id);
      ctrl?.setValue(allIds);
      if (allIds.length > 0) {
        this.activeCategoryId = this.activeCategoryId ?? allIds[0];
        const missingIds = allIds.filter((id) => !this.productsByCategory.has(id));
        if (missingIds.length > 0) {
          this.fetchProductsForCategories(missingIds);
        }
      }
    }
    ctrl?.markAsDirty();
    ctrl?.markAsTouched();
    this.clearServerError('category_ids');
    this.serverMessageError = null;
  }

  private fetchProductsForCategories(categoryIds: number[]): void {
    const toFetch = categoryIds.filter(
      (id) => !this.productsByCategory.has(id) && !this.loadingCategoryIds.has(id)
    );
    if (toFetch.length === 0) return;

    toFetch.forEach((id) => this.loadingCategoryIds.add(id));

    this.customOffersService
      .getProductsByCategories(toFetch)
      .pipe(
        finalize(() => {
          toFetch.forEach((id) => this.loadingCategoryIds.delete(id));
        })
      )
      .subscribe({
        next: (res) => {
          const allFetched = res?.products || [];
          toFetch.forEach((catId) => {
            this.productsByCategory.set(
              catId,
              allFetched.filter((p) => Number(p.category_id) === Number(catId))
            );
          });
        },
        error: () => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: 'Failed to load category products.',
          });
        },
      });
  }

  private removeExcludedProductsForCategory(categoryId: number): void {
    const products = this.productsByCategory.get(categoryId) || [];
    const categoryProductIds = new Set(products.map((p) => p.id));
    const filteredExcluded = this.excludedProductIds.filter((id) => {
      if (categoryProductIds.has(id)) return false;
      if (this.excludedProductCategoryMap.get(id) === categoryId) return false;
      return true;
    });
    this.offerForm.get('excluded_product_ids')?.setValue(filteredExcluded);
  }

  getExcludedCountForCategory(categoryId: number): number {
    const products = this.productsByCategory.get(categoryId);
    const excludedSet = new Set(this.excludedProductIds);
    if (!products) {
      let count = 0;
      excludedSet.forEach((id) => {
        if (this.excludedProductCategoryMap.get(id) === categoryId) count++;
      });
      return count;
    }
    return products.filter((p) => excludedSet.has(p.id)).length;
  }

  isProductExcluded(productId: number): boolean {
    return this.excludedProductIds.includes(productId);
  }

  onProductExcludeChange(productId: number, excluded: boolean): void {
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

    // Filter excluded products to only those belonging to selected categories when cached
    const selectedSet = new Set<number>(val.category_ids || []);
    const validExcluded = (val.excluded_product_ids || []).filter((prodId: number) => {
      for (const [catId, products] of this.productsByCategory.entries()) {
        if (products.some((p) => p.id === prodId)) {
          return selectedSet.has(catId);
        }
      }
      return true;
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
      include_half_mirror: false,
      category_ids: val.category_ids || [],
      excluded_product_ids: validExcluded,
    };

    if (scheduleType === 'weekdays') {
      payload.days = val.days || [];
    } else if (scheduleType === 'month_day') {
      payload.day_of_month = Number(val.day_of_month);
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
