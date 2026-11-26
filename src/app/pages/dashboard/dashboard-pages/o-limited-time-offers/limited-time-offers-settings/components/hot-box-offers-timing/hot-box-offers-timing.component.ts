import { CommonModule } from '@angular/common';
import { Component, inject, Input, OnInit } from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { NgxSpinnerService } from 'ngx-spinner';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CalendarModule } from 'primeng/calendar';
import { CardModule } from 'primeng/card';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { ToastrService } from 'ngx-toastr';
import { timer } from 'rxjs';
import {
  IHotBoxOffer,
  IHotBoxOffersResponse,
  IUpdateHotBoxOfferPayload,
} from '../../../../../../../core/Interfaces/t-limited-time-offers/ILimitedTimeOffers';
import { LimitedTimeOffersService } from '../../../../../../../core/services/t-limited-time-offers/limited-time-offers.service';

@Component({
  selector: 'app-hot-box-offers-timing',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    CardModule,
    ButtonModule,
    InputTextModule,
    CalendarModule,
    DialogModule,
    TagModule,
    TooltipModule,
    ToastModule,
  ],
  templateUrl: './hot-box-offers-timing.component.html',
  styleUrl: './hot-box-offers-timing.component.scss',
})
export class HotBoxOffersTimingComponent implements OnInit {
  private fb = inject(FormBuilder);
  private limitedOffersService = inject(LimitedTimeOffersService);
  private ngxSpinnerService = inject(NgxSpinnerService);
  private messageService = inject(MessageService);
  private toastrService = inject(ToastrService);

  hotBoxForm: FormGroup;
  offerId: number = 1;
  discountPercentage: number = 20;
  rawOffer: IHotBoxOffer | null = null;

  // Selected date boundaries (YYYY-MM-DD)
  fromDate: string = '';
  toDate: string = '';

  // Active dates for the calendar view
  datesList: string[] = [];
  activeDatesSet: Set<string> = new Set<string>();
  selectedDates: Date[] = [];
  defaultCalendarDate: Date = new Date();

  // Range Picker Modal
  showRangeModal: boolean = false;
  rangeDates: Date[] = [];
  excludedDates: Date[] = [];
  private ltoDaysList: number[] = [25];
  private ltoDaysSet: Set<number> = new Set([25]);

  @Input()
  set ltoDays(days: number[] | null | undefined) {
    const valid = Array.isArray(days)
      ? Array.from(
        new Set(
          days
            .map((d) => Number(d))
            .filter((d) => Number.isInteger(d) && d >= 1 && d <= 31)
        )
      ).sort((a, b) => a - b)
      : [];

    this.ltoDaysList = valid.length > 0 ? valid : [25];
    this.ltoDaysSet = new Set(this.ltoDaysList);
    this.initExcludedDates();
    this.refreshDisplayedDates();
  }

  isLoading: boolean = false;
  isSaving: boolean = false;

  constructor() {
    this.initExcludedDates();
    this.hotBoxForm = this.fb.group(
      {
        start_time: [
          '12:00',
          [
            Validators.required,
            Validators.pattern(/^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/),
          ],
        ],
        end_time: [
          '17:00',
          [
            Validators.required,
            Validators.pattern(/^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/),
          ],
        ],
      },
      {
        validators: this.timeRangeValidator,
      }
    );
  }

  ngOnInit(): void {
    this.loadHotBoxOffers();
    this.setupRealtimeListeners();
  }

  /**
   * Cross-field validation ensuring start_time is earlier than end_time
   */
  timeRangeValidator(group: AbstractControl): ValidationErrors | null {
    const start = group.get('start_time')?.value;
    const end = group.get('end_time')?.value;

    if (!start || !end) return null;

    const startDate = new Date(`1970-01-01T${start}`);
    const endDate = new Date(`1970-01-01T${end}`);

    return startDate < endDate ? null : { timeOrderInvalid: true };
  }

  /**
   * Setup real-time listeners for immediate cross-field validation
   */
  private setupRealtimeListeners(): void {
    this.hotBoxForm.get('start_time')?.valueChanges.subscribe(() => {
      this.hotBoxForm.updateValueAndValidity({ emitEvent: false });
    });
    this.hotBoxForm.get('end_time')?.valueChanges.subscribe(() => {
      this.hotBoxForm.updateValueAndValidity({ emitEvent: false });
    });
  }

  /**
   * Initialize excluded LTO days for PrimeNG disabledDates
   */
  private initExcludedDates(): void {
    const list: Date[] = [];
    for (let year = 2024; year <= 2030; year++) {
      for (let month = 0; month < 12; month++) {
        for (const day of this.ltoDaysList) {
          const d = new Date(year, month, day);
          // Skip invalid calendar dates (e.g. Feb 30/31) so they don't overflow into next month
          if (d.getMonth() === month) {
            list.push(d);
          }
        }
      }
    }
    this.excludedDates = list;
  }

  /**
   * Re-filter active dates when excluded LTO days change
   */
  private refreshDisplayedDates(): void {
    const sourceDates = this.rawOffer?.dates || this.datesList;
    if (!sourceDates || sourceDates.length === 0) return;

    this.datesList = sourceDates.filter(
      (d) => !this.isExcludedDate(this.parseDateString(d))
    );
    this.activeDatesSet = new Set(this.datesList);
    this.selectedDates = this.datesList.map((d) => this.parseDateString(d));
    if (this.datesList.length > 0) {
      this.fromDate = this.datesList[0];
      this.toDate = this.datesList[this.datesList.length - 1];
      this.defaultCalendarDate = this.selectedDates[0];
    }
  }

  /**
   * Check if a Date object is excluded (all Fridays or any configured LTO day of month)
   */
  isExcludedDate(date: Date | null | undefined): boolean {
    if (!date) return false;
    return date.getDay() === 5 || this.ltoDaysSet.has(date.getDate());
  }

  /**
   * Check if a PrimeNG calendar template date object is excluded
   */
  isExcludedDateObj(date: { year: number; month: number; day: number } | null | undefined): boolean {
    if (!date) return false;
    const d = new Date(date.year, date.month, date.day);
    return d.getDay() === 5 || this.ltoDaysSet.has(date.day);
  }

  /**
   * Reason why a date is excluded
   */
  getExcludedReason(date: { year: number; month: number; day: number }): string {
    if (!date) return '';
    const d = new Date(date.year, date.month, date.day);
    const isFriday = d.getDay() === 5;
    const isLtoDay = this.ltoDaysSet.has(date.day);
    if (isFriday && isLtoDay) return `Excluded: Friday & Limited-Time Day (${date.day})`;
    if (isFriday) return 'Excluded: Friday';
    if (isLtoDay) return `Excluded: Limited-Time Day (${date.day})`;
    return '';
  }

  /**
   * Formatted label of excluded LTO days for UI legend and hints
   */
  getExcludedDaysLabel(): string {
    if (this.ltoDaysList.length === 1) {
      return `Day ${this.ltoDaysList[0]}`;
    }
    return `Days ${this.ltoDaysList.join(', ')}`;
  }

  /**
   * Tooltip text for days in the calendar
   */
  getDateTooltip(date: { year: number; month: number; day: number }): string {
    if (this.isExcludedDateObj(date)) {
      return this.getExcludedReason(date);
    }
    if (this.isDateActive(date)) {
      const m = String(date.month + 1).padStart(2, '0');
      const d = String(date.day).padStart(2, '0');
      return `Active Hot Box Offer: ${date.year}-${m}-${d}`;
    }
    return '';
  }

  /**
   * Format time string to HH:mm
   */
  formatTime(time: string | undefined | null): string {
    if (!time) return '';
    const parts = time.split(':');
    if (parts.length >= 2) {
      return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}`;
    }
    return time;
  }

  /**
   * Parse local date from YYYY-MM-DD
   */
  parseDateString(str: string): Date {
    if (!str) return new Date();
    const parts = str.split('-');
    if (parts.length === 3) {
      const year = parseInt(parts[0], 10);
      const month = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      return new Date(year, month, day);
    }
    return new Date(str);
  }

  /**
   * Format local Date object to YYYY-MM-DD
   */
  formatDateString(date: Date): string {
    if (!date) return '';
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  /**
   * Generate an array of YYYY-MM-DD date strings between start and end inclusive,
   * strictly excluding all Fridays and the 25th of any month.
   */
  generateDatesRange(start: Date, end: Date): string[] {
    const dates: string[] = [];
    const current = new Date(start.getFullYear(), start.getMonth(), start.getDate());
    const last = new Date(end.getFullYear(), end.getMonth(), end.getDate());

    while (current <= last) {
      if (!this.isExcludedDate(current)) {
        dates.push(this.formatDateString(current));
      }
      current.setDate(current.getDate() + 1);
    }
    return dates;
  }

  /**
   * Fetch hot box offers from GET /api/hot-box-offers
   */
  loadHotBoxOffers(): void {
    this.isLoading = true;
    this.ngxSpinnerService.show('actionsLoader');

    this.limitedOffersService.getHotBoxOffers().subscribe({
      next: (res: IHotBoxOffersResponse) => {
        const offers = res?.offers || [];
        const offer = offers[0] || null;
        this.rawOffer = offer;

        if (offer) {
          this.offerId = offer.id || 1;
          this.discountPercentage = offer.discount_percentage ?? 20;

          this.hotBoxForm.patchValue({
            start_time: this.formatTime(offer.start_time) || '12:00',
            end_time: this.formatTime(offer.end_time) || '17:00',
          });

          // Filter out any Friday or 25th date that might come from API
          this.datesList = (offer.dates || []).filter(
            (d) => !this.isExcludedDate(this.parseDateString(d))
          );

          if (this.datesList.length > 0) {
            this.fromDate = this.datesList[0];
            this.toDate = this.datesList[this.datesList.length - 1];
            this.activeDatesSet = new Set(this.datesList);
            this.selectedDates = this.datesList.map((d) => this.parseDateString(d));
            this.defaultCalendarDate = this.selectedDates[0];
          }
        }

        this.hotBoxForm.markAsPristine();
        this.isLoading = false;
        timer(200).subscribe(() => this.ngxSpinnerService.hide('actionsLoader'));
      },
      error: (err: any) => {
        this.isLoading = false;
        console.error('Error fetching hot box offers:', err);

        // Fallback default setup based on hot-box-offers.json if API is unavailable during dev
        this.fallbackToDefaultMockData();

        const errMsg = 'Failed to load Hot Box Offers. Initializing with default schedule.';
        this.messageService.add({
          severity: 'warn',
          summary: 'Notice',
          detail: errMsg,
          life: 3500,
        });

        timer(200).subscribe(() => this.ngxSpinnerService.hide('actionsLoader'));
      },
    });
  }

  /**
   * Graceful fallback matching hot-box-offers.json
   */
  private fallbackToDefaultMockData(): void {
    this.offerId = 1;
    this.discountPercentage = 20;
    this.hotBoxForm.patchValue({
      start_time: '12:00',
      end_time: '17:00',
    });

    const defaultDates = [
      '2026-11-04', '2026-11-05', '2026-11-07', '2026-11-08', '2026-11-09',
      '2026-11-10', '2026-11-11', '2026-11-12', '2026-11-14', '2026-11-15',
      '2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-21',
      '2026-11-22', '2026-11-23', '2026-11-24', '2026-11-26', '2026-11-28',
      '2026-11-29', '2026-11-30',
    ];

    // Ensure all Fridays and day 25 are excluded
    const filteredDates = defaultDates.filter(
      (d) => !this.isExcludedDate(this.parseDateString(d))
    );

    this.datesList = filteredDates;
    this.fromDate = filteredDates[0];
    this.toDate = filteredDates[filteredDates.length - 1];
    this.activeDatesSet = new Set(filteredDates);
    this.selectedDates = filteredDates.map((d) => this.parseDateString(d));
    this.defaultCalendarDate = this.selectedDates[0];
    this.hotBoxForm.markAsPristine();
  }

  /**
   * Check if a specific date in PrimeNG calendar template is active
   * (never true if the date is excluded)
   */
  isDateActive(date: { year: number; month: number; day: number }): boolean {
    if (!date) return false;
    if (this.isExcludedDateObj(date)) return false;
    const month = String(date.month + 1).padStart(2, '0');
    const day = String(date.day).padStart(2, '0');
    const key = `${date.year}-${month}-${day}`;
    return this.activeDatesSet.has(key);
  }

  /**
   * Open the Date Range Selection modal
   */
  openRangeModal(): void {
    if (this.fromDate && this.toDate) {
      this.rangeDates = [
        this.parseDateString(this.fromDate),
        this.parseDateString(this.toDate),
      ];
      this.defaultCalendarDate = this.rangeDates[0];
    } else {
      this.rangeDates = [];
    }
    this.showRangeModal = true;
  }

  /**
   * Close the Date Range Selection modal
   */
  closeRangeModal(): void {
    this.showRangeModal = false;
  }

  /**
   * Check if range selection in modal is complete and start/end dates are not excluded
   */
  isRangeValid(): boolean {
    if (!this.rangeDates || !this.rangeDates[0] || !this.rangeDates[1]) return false;
    const start = this.rangeDates[0];
    const end = this.rangeDates[1];
    if (this.isExcludedDate(start) || this.isExcludedDate(end)) return false;
    return true;
  }

  /**
   * Get formatted string for range start date
   */
  getRangeStartStr(): string {
    return this.rangeDates && this.rangeDates[0]
      ? this.formatDateString(this.rangeDates[0])
      : '';
  }

  /**
   * Get formatted string for range end date
   */
  getRangeEndStr(): string {
    return this.rangeDates && this.rangeDates[1]
      ? this.formatDateString(this.rangeDates[1])
      : '';
  }

  /**
   * Calculate number of active offer days in the selected range (excluding Fridays and 25th)
   */
  getRangeDaysCount(): number {
    if (!this.rangeDates || !this.rangeDates[0] || !this.rangeDates[1]) return 0;
    return this.generateDatesRange(this.rangeDates[0], this.rangeDates[1]).length;
  }

  /**
   * Calculate number of excluded days in the selected range (Fridays and 25th)
   */
  getRangeExcludedDaysCount(): number {
    if (!this.rangeDates || !this.rangeDates[0] || !this.rangeDates[1]) return 0;
    const start = new Date(
      this.rangeDates[0].getFullYear(),
      this.rangeDates[0].getMonth(),
      this.rangeDates[0].getDate()
    );
    const end = new Date(
      this.rangeDates[1].getFullYear(),
      this.rangeDates[1].getMonth(),
      this.rangeDates[1].getDate()
    );
    const diffTime = Math.abs(end.getTime() - start.getTime());
    const totalDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24)) + 1;
    return totalDays - this.getRangeDaysCount();
  }

  /**
   * Apply selected range from modal to the component state
   */
  applyRange(): void {
    if (!this.isRangeValid()) return;

    const start = this.rangeDates[0];
    const end = this.rangeDates[1];

    this.fromDate = this.formatDateString(start);
    this.toDate = this.formatDateString(end);

    // Generate all dates in the range
    const rangeList = this.generateDatesRange(start, end);
    this.datesList = rangeList;
    this.activeDatesSet = new Set(rangeList);
    this.selectedDates = rangeList.map((d) => this.parseDateString(d));
    this.defaultCalendarDate = start;

    this.hotBoxForm.markAsDirty();
    this.showRangeModal = false;

    const msg = `Date range set from ${this.fromDate} to ${this.toDate} (${rangeList.length} days)`;
    this.messageService.add({
      severity: 'info',
      summary: 'Date Range Selected',
      detail: msg,
      life: 3000,
    });
    this.toastrService.info(msg, 'Range Updated');
  }

  /**
   * Submit the Hot Box Offer update
   * POST /api/hot-box-offers/update/:id
   */
  saveHotBoxOffer(): void {
    this.hotBoxForm.markAllAsTouched();

    if (this.hotBoxForm.invalid) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Please provide valid start and end times before saving.',
        life: 3500,
      });
      return;
    }

    if (!this.fromDate || !this.toDate) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Date Range Required',
        detail: 'Please select a valid date range on the calendar before saving.',
        life: 3500,
      });
      return;
    }

    const formVal = this.hotBoxForm.value;
    const payload: IUpdateHotBoxOfferPayload = {
      apply_to: 'hotboxes',
      discount_percentage: 20, // static as requested
      from_date: this.fromDate,
      to_date: this.toDate,
      start_time: formVal.start_time,
      end_time: formVal.end_time,
      is_active: true, // static as requested
    };

    this.isSaving = true;
    this.ngxSpinnerService.show('actionsLoader');
    this.messageService.clear();

    this.limitedOffersService.updateHotBoxOffer(this.offerId || 1, payload).subscribe({
      next: (res: any) => {
        this.isSaving = false;
        const successMsg =
          res?.message || 'Hot Box Offer timing and dates updated successfully!';

        this.messageService.add({
          severity: 'success',
          summary: 'Updated',
          detail: successMsg,
          life: 3000,
        });
        this.toastrService.success(successMsg, 'Success');

        this.hotBoxForm.markAsPristine();
        timer(200).subscribe(() => this.ngxSpinnerService.hide('actionsLoader'));
      },
      error: (err: any) => {
        this.isSaving = false;
        console.error('Error updating hot box offer:', err);

        const errorMsg =
          err?.error?.message ||
          'Failed to update Hot Box Offer timing. Please check your data and try again.';
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: errorMsg,
          life: 3500,
        });
        this.toastrService.error(errorMsg, 'Error');

        timer(200).subscribe(() => this.ngxSpinnerService.hide('actionsLoader'));
      },
    });
  }

  /**
   * Reset form back to loaded state
   */
  resetForm(): void {
    if (!this.rawOffer) {
      this.fallbackToDefaultMockData();
      return;
    }

    this.hotBoxForm.patchValue({
      start_time: this.formatTime(this.rawOffer.start_time) || '12:00',
      end_time: this.formatTime(this.rawOffer.end_time) || '17:00',
    });

    const rawDates = this.rawOffer.dates || [];
    this.datesList = rawDates.filter(
      (d) => !this.isExcludedDate(this.parseDateString(d))
    );
    if (this.datesList.length > 0) {
      this.fromDate = this.datesList[0];
      this.toDate = this.datesList[this.datesList.length - 1];
      this.activeDatesSet = new Set(this.datesList);
      this.selectedDates = this.datesList.map((d) => this.parseDateString(d));
      this.defaultCalendarDate = this.selectedDates[0];
    }

    this.hotBoxForm.markAsPristine();
  }

  /**
   * Helper for field invalidity check
   */
  isFieldInvalid(fieldName: string): boolean {
    const control = this.hotBoxForm.get(fieldName);
    return !!(control && (control.dirty || control.touched) && control.invalid);
  }

  /**
   * Helper for specific field error check
   */
  hasFieldError(fieldName: string, errorName: string): boolean {
    const control = this.hotBoxForm.get(fieldName);
    return !!(control && (control.dirty || control.touched) && control.hasError(errorName));
  }

  /**
   * Helper for time order validation error
   */
  isTimeOrderInvalid(): boolean {
    const start = this.hotBoxForm.get('start_time');
    const end = this.hotBoxForm.get('end_time');
    const isDirtyOrTouched = !!(
      (start?.dirty || start?.touched) ||
      (end?.dirty || end?.touched)
    );
    return isDirtyOrTouched && this.hotBoxForm.hasError('timeOrderInvalid');
  }
}
