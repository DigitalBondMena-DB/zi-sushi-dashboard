import { CommonModule } from '@angular/common';
import { Component, ElementRef, HostListener, inject, OnInit, ViewChild } from '@angular/core';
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
import { CardModule } from 'primeng/card';
import { InputSwitchModule } from 'primeng/inputswitch';
import { InputTextModule } from 'primeng/inputtext';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { ToastrService } from 'ngx-toastr';
import { timer } from 'rxjs';
import { RouterLink } from '@angular/router';
import {
  ILimitedTimeOffersSettings,
  IUpdateLimitedTimeOffersPayload,
} from '../../../../../core/Interfaces/t-limited-time-offers/ILimitedTimeOffers';
import { LimitedTimeOffersService } from '../../../../../core/services/t-limited-time-offers/limited-time-offers.service';
import { HotBoxOffersTimingComponent } from './components/hot-box-offers-timing/hot-box-offers-timing.component';

@Component({
  selector: 'app-limited-time-offers-settings',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    CardModule,
    ButtonModule,
    InputTextModule,
    InputSwitchModule,
    ToastModule,
    TagModule,
    TooltipModule,
    RouterLink,
    HotBoxOffersTimingComponent,
  ],
  templateUrl: './limited-time-offers-settings.component.html',
  styleUrl: './limited-time-offers-settings.component.scss',
  providers: [MessageService],
})
export class LimitedTimeOffersSettingsComponent implements OnInit {
  private fb = inject(FormBuilder);
  private limitedOffersService = inject(LimitedTimeOffersService);
  private ngxSpinnerService = inject(NgxSpinnerService);
  private messageService = inject(MessageService);
  private toastrService = inject(ToastrService);

  settingsForm: FormGroup;
  isActive: boolean = false;
  isToggling: boolean = false;
  isSaving: boolean = false;
  isLoading: boolean = false;
  rawSettings: ILimitedTimeOffersSettings | null = null;
  selectedLtoDays: number[] = [25];
  isDaysDropdownOpen: boolean = false;

  @ViewChild('daysDropdownRef') daysDropdownRef?: ElementRef<HTMLElement>;

  readonly monthDays: number[] = Array.from({ length: 31 }, (_, i) => i + 1);

  constructor() {
    this.settingsForm = this.fb.group(
      {
        days_of_month: [
          [25],
          [Validators.required, this.nonEmptyDaysValidator],
        ],
        start_time: [
          '14:00',
          [
            Validators.required,
            Validators.pattern(/^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/),
          ],
        ],
        end_time: [
          '23:59',
          [
            Validators.required,
            Validators.pattern(/^([01]\d|2[0-3]):([0-5]\d)(:[0-5]\d)?$/),
          ],
        ],
        title_en: [
          '',
          [
            Validators.required,
            Validators.minLength(3),
            Validators.maxLength(100),
            this.notOnlyWhitespaceValidator,
          ],
        ],
        title_ar: [
          '',
          [
            Validators.required,
            Validators.minLength(3),
            Validators.maxLength(100),
            this.notOnlyWhitespaceValidator,
          ],
        ],
        description_en: [
          '',
          [
            Validators.required,
            Validators.minLength(5),
            Validators.maxLength(500),
            this.notOnlyWhitespaceValidator,
          ],
        ],
        description_ar: [
          '',
          [
            Validators.required,
            Validators.minLength(5),
            Validators.maxLength(500),
            this.notOnlyWhitespaceValidator,
          ],
        ],
      },
      {
        validators: this.timeRangeValidator,
      }
    );
  }

  ngOnInit(): void {
    this.loadSettings();
    this.setupRealtimeListeners();
  }

  /**
   * Setup real-time listeners for immediate cross-field validation
   */
  private setupRealtimeListeners(): void {
    this.settingsForm.get('start_time')?.valueChanges.subscribe(() => {
      this.settingsForm.updateValueAndValidity({ emitEvent: false });
    });
    this.settingsForm.get('end_time')?.valueChanges.subscribe(() => {
      this.settingsForm.updateValueAndValidity({ emitEvent: false });
    });
  }

  /**
   * Validator to ensure at least one valid day (1 - 31) is selected
   */
  nonEmptyDaysValidator(control: AbstractControl): ValidationErrors | null {
    const val = control.value;
    if (!Array.isArray(val) || val.length === 0) {
      return { emptyDays: true };
    }
    const hasInvalid = val.some((d) => {
      const num = Number(d);
      return !Number.isInteger(num) || num < 1 || num > 31;
    });
    return hasInvalid ? { invalidDayRange: true } : null;
  }

  /**
   * Normalize days array: deduplicate, convert to integers, and sort ascending
   */
  private normalizeDays(days: unknown): number[] {
    if (!Array.isArray(days)) return [];
    const valid = days
      .map((d) => Number(d))
      .filter((d) => Number.isInteger(d) && d >= 1 && d <= 31);
    return Array.from(new Set(valid)).sort((a, b) => a - b);
  }

  /**
   * Extract days_of_month from settings response, falling back to legacy day_of_month
   */
  private extractDaysOfMonth(
    data: ILimitedTimeOffersSettings | null | undefined,
    res?: any
  ): number[] {
    const fromData = this.normalizeDays(data?.days_of_month);
    if (fromData.length > 0) return fromData;

    const fromDetails = this.normalizeDays(res?.details?.days_of_month);
    if (fromDetails.length > 0) return fromDetails;

    const legacyDay = Number(data?.day_of_month ?? res?.details?.day_of_month);
    if (Number.isInteger(legacyDay) && legacyDay >= 1 && legacyDay <= 31) {
      return [legacyDay];
    }

    return [25];
  }

  /**
   * Toggle dropdown open/closed
   */
  toggleDaysDropdown(): void {
    this.isDaysDropdownOpen = !this.isDaysDropdownOpen;
    if (!this.isDaysDropdownOpen) {
      this.settingsForm.get('days_of_month')?.markAsTouched();
    }
  }

  /**
   * Close dropdown when clicking outside
   */
  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.isDaysDropdownOpen) return;
    const target = event.target as Node | null;
    if (target && !this.daysDropdownRef?.nativeElement.contains(target)) {
      this.isDaysDropdownOpen = false;
      this.settingsForm.get('days_of_month')?.markAsTouched();
    }
  }

  /**
   * Formatted display text for the dropdown input
   */
  get selectedDaysDisplay(): string {
    const days = this.selectedDays;
    return days.length > 0 ? days.join(', ') : '';
  }

  /**
   * Sorted list of currently selected days of the month
   */
  get selectedDays(): number[] {
    return this.normalizeDays(this.settingsForm.get('days_of_month')?.value);
  }

  /**
   * Check whether a specific day (1 - 31) is selected
   */
  isDaySelected(day: number): boolean {
    return this.selectedDays.includes(day);
  }

  /**
   * Toggle a day in the month-day calendar dropdown
   */
  toggleDay(day: number): void {
    const current = new Set(this.selectedDays);
    if (current.has(day)) {
      current.delete(day);
    } else {
      current.add(day);
    }
    const updated = Array.from(current).sort((a, b) => a - b);
    const control = this.settingsForm.get('days_of_month');
    control?.setValue(updated);
    control?.markAsDirty();
    control?.markAsTouched();
  }

  /**
   * Validator to ensure strings are not only empty whitespace
   */
  notOnlyWhitespaceValidator(control: AbstractControl): ValidationErrors | null {
    if (control.value && typeof control.value === 'string' && control.value.trim().length === 0) {
      return { whitespaceOnly: true };
    }
    return null;
  }

  /**
   * Cross-field validator ensuring start_time is earlier than end_time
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
   * Helper for real-time validation checks: true when field is touched or dirty and invalid
   */
  isFieldInvalid(fieldName: string): boolean {
    const control = this.settingsForm.get(fieldName);
    return !!(control && (control.dirty || control.touched) && control.invalid);
  }

  /**
   * Helper for checking specific error on a field in real-time
   */
  hasFieldError(fieldName: string, errorName: string): boolean {
    const control = this.settingsForm.get(fieldName);
    return !!(control && (control.dirty || control.touched) && control.hasError(errorName));
  }

  /**
   * Helper for real-time time order validation check
   */
  isTimeOrderInvalid(): boolean {
    const start = this.settingsForm.get('start_time');
    const end = this.settingsForm.get('end_time');
    const isDirtyOrTouched = !!(
      (start?.dirty || start?.touched) ||
      (end?.dirty || end?.touched)
    );
    return isDirtyOrTouched && this.settingsForm.hasError('timeOrderInvalid');
  }

  /**
   * Character length counter helper
   */
  getCharCount(fieldName: string): number {
    return (this.settingsForm.get(fieldName)?.value || '').length;
  }

  /**
   * Normalize time format to HH:mm for <input type="time">
   */
  private formatTime(time: string | undefined | null): string {
    if (!time) return '';
    const parts = time.split(':');
    if (parts.length >= 2) {
      return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}`;
    }
    return time;
  }

  /**
   * Fetch current settings from GET /api/limited-time-offers/settings
   */
  loadSettings(): void {
    this.isLoading = true;
    this.ngxSpinnerService.show('actionsLoader');

    this.limitedOffersService.getSettings().subscribe({
      next: (res) => {
        const data = (res?.data || res?.settings || res) as ILimitedTimeOffersSettings;
        this.rawSettings = data;

        this.isActive = Boolean(
          data?.is_active === true ||
          data?.is_active === 1 ||
          (typeof data?.is_active === 'string' && data?.is_active === '1')
        );

        const days = this.extractDaysOfMonth(data, res);
        this.selectedLtoDays = days;

        this.settingsForm.patchValue({
          days_of_month: days,
          start_time: this.formatTime(data?.start_time) || '14:00',
          end_time: this.formatTime(data?.end_time) || '23:59',
          title_en: data?.title_en || '',
          title_ar: data?.title_ar || '',
          description_en: data?.description_en || '',
          description_ar: data?.description_ar || '',
        });

        this.settingsForm.markAsPristine();
        this.isLoading = false;
        timer(200).subscribe(() =>
          this.ngxSpinnerService.hide('actionsLoader')
        );
      },
      error: (err) => {
        this.isLoading = false;
        console.error('Error fetching limited time offers settings:', err);
        const errMsg = 'Failed to load Limited Time Offers settings';
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: errMsg,
          life: 3500,
        });
        this.toastrService.error(errMsg, 'Error');
        timer(200).subscribe(() =>
          this.ngxSpinnerService.hide('actionsLoader')
        );
      },
    });
  }

  /**
   * Real-time toggle of offer status via POST /api/limited-time-offers/toggle
   * Operates immediately without submitting the form
   */
  onToggleStatus(checked: boolean): void {
    if (this.isToggling) return;

    const previousState = this.isActive;
    this.isActive = checked;
    this.isToggling = true;
    this.ngxSpinnerService.show('actionsLoader');
    this.messageService.clear();

    this.limitedOffersService.toggleStatus().subscribe({
      next: (res) => {
        // If API returns explicit is_active status in response, sync with it
        if (res && res.is_active !== undefined) {
          this.isActive = Boolean(
            res.is_active === true ||
            res.is_active === 1 ||
            String(res.is_active) === '1'
          );
        }

        const actionText = this.isActive ? 'activated' : 'deactivated';
        const msg =
          res?.message ||
          `Limited Time Offer has been ${actionText} successfully.`;

        this.messageService.add({
          severity: 'success',
          summary: 'Status Updated',
          detail: msg,
          life: 3000,
        });
        this.toastrService.success(msg, 'Success');

        this.isToggling = false;
        timer(200).subscribe(() =>
          this.ngxSpinnerService.hide('actionsLoader')
        );
      },
      error: (err) => {
        // Revert toggle state on failure
        this.isActive = previousState;
        this.isToggling = false;
        console.error('Error toggling limited time offer status:', err);

        const errorMsg =
          err?.error?.message ||
          'Failed to toggle offer status. Please try again.';
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: errorMsg,
          life: 3500,
        });
        this.toastrService.error(errorMsg, 'Error');

        timer(200).subscribe(() =>
          this.ngxSpinnerService.hide('actionsLoader')
        );
      },
    });
  }

  /**
   * Save settings form via POST /api/limited-time-offers/settings
   */
  saveSettings(): void {
    this.settingsForm.markAllAsTouched();

    if (this.settingsForm.invalid) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Please fill in all required fields correctly before saving.',
        life: 3500,
      });
      return;
    }

    const formVal = this.settingsForm.value;
    const normalizedDays = this.normalizeDays(formVal.days_of_month);
    const payload: IUpdateLimitedTimeOffersPayload = {
      days_of_month: normalizedDays,
      start_time: formVal.start_time,
      end_time: formVal.end_time,
      is_active: this.isActive,
      title_en: (formVal.title_en || '').trim(),
      title_ar: (formVal.title_ar || '').trim(),
      description_en: (formVal.description_en || '').trim(),
      description_ar: (formVal.description_ar || '').trim(),
    };

    this.isSaving = true;
    this.ngxSpinnerService.show('actionsLoader');
    this.messageService.clear();

    this.limitedOffersService.updateSettings(payload).subscribe({
      next: (res) => {
        this.isSaving = false;
        const savedData = (res?.data || res?.settings) as
          | ILimitedTimeOffersSettings
          | undefined;
        const savedDays = this.normalizeDays(savedData?.days_of_month);
        const finalDays = savedDays.length > 0 ? savedDays : normalizedDays;

        this.selectedLtoDays = finalDays;
        if (savedData) {
          this.rawSettings = {
            ...this.rawSettings,
            ...savedData,
            days_of_month: finalDays,
          };
        } else if (this.rawSettings) {
          this.rawSettings = {
            ...this.rawSettings,
            days_of_month: finalDays,
          };
        }

        this.settingsForm.patchValue(
          { days_of_month: finalDays },
          { emitEvent: false }
        );

        const successMsg =
          res?.message || 'Limited Time Offers settings saved successfully!';

        this.messageService.add({
          severity: 'success',
          summary: 'Saved',
          detail: successMsg,
          life: 3000,
        });
        this.toastrService.success(successMsg, 'Success');

        this.settingsForm.markAsPristine();
        timer(200).subscribe(() =>
          this.ngxSpinnerService.hide('actionsLoader')
        );
      },
      error: (err) => {
        this.isSaving = false;
        console.error('Error updating limited time offers settings:', err);

        const errorMsg =
          err?.error?.message ||
          'Failed to save settings. Please check your data and try again.';
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: errorMsg,
          life: 3500,
        });
        this.toastrService.error(errorMsg, 'Error');

        timer(200).subscribe(() =>
          this.ngxSpinnerService.hide('actionsLoader')
        );
      },
    });
  }

  /**
   * Reset form back to loaded values
   */
  resetForm(): void {
    if (!this.rawSettings) return;
    const days = this.extractDaysOfMonth(this.rawSettings);
    this.selectedLtoDays = days;
    this.settingsForm.patchValue({
      days_of_month: days,
      start_time: this.formatTime(this.rawSettings.start_time) || '14:00',
      end_time: this.formatTime(this.rawSettings.end_time) || '23:59',
      title_en: this.rawSettings.title_en || '',
      title_ar: this.rawSettings.title_ar || '',
      description_en: this.rawSettings.description_en || '',
      description_ar: this.rawSettings.description_ar || '',
    });
    this.settingsForm.markAsPristine();
  }
}
