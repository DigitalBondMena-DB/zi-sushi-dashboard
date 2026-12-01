import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import {
  Component,
  ElementRef,
  inject,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import {
  AbstractControl,
  FormBuilder,
  FormGroup,
  ReactiveFormsModule,
  ValidationErrors,
  Validators,
} from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { NgxSpinnerService } from 'ngx-spinner';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputSwitchModule } from 'primeng/inputswitch';
import { InputTextModule } from 'primeng/inputtext';
import { InputTextareaModule } from 'primeng/inputtextarea';
import { ToastModule } from 'primeng/toast';
import { finalize, timer } from 'rxjs';
import { CustomOffersService } from '../../../../../../core/services/u-custom-offers/custom-offers.service';
import { LoadingDataBannerComponent } from '../../../../../../shared/components/loading-data-banner/loading-data-banner.component';

const ALLOWED_IMAGE_EXTENSIONS = ['jpeg', 'jpg', 'png', 'gif', 'svg', 'webp'];
const ALLOWED_IMAGE_MIME_TYPES = [
  'image/jpeg',
  'image/png',
  'image/gif',
  'image/svg+xml',
  'image/webp',
];
const MAX_IMAGE_SIZE_BYTES = 2048 * 1024; // 2048 KB per API contract

interface IInitialBannerValues {
  title_en: string;
  title_ar: string;
  text_en: string;
  text_ar: string;
  banner_enabled: boolean;
}

@Component({
  selector: 'app-c-custom-offer-banner',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    ButtonModule,
    InputTextModule,
    InputTextareaModule,
    InputSwitchModule,
    ToastModule,
    LoadingDataBannerComponent,
  ],
  templateUrl: './c-custom-offer-banner.component.html',
  styleUrl: './c-custom-offer-banner.component.scss',
  providers: [MessageService],
})
export class CCustomOfferBannerComponent implements OnInit, OnDestroy {
  private fb = inject(FormBuilder);
  private customOffersService = inject(CustomOffersService);
  private router = inject(Router);
  private ngxSpinnerService = inject(NgxSpinnerService);
  private messageService = inject(MessageService);

  @ViewChild('imageInput') imageInput?: ElementRef<HTMLInputElement>;

  bannerForm!: FormGroup;
  isLoading = true;
  isSaving = false;
  serverMessageError: string | null = null;

  existingImageUrl: string | null = null;
  selectedImageFile: File | null = null;
  previewImageUrl: string | null = null;

  private initialValues: IInitialBannerValues = {
    title_en: '',
    title_ar: '',
    text_en: '',
    text_ar: '',
    banner_enabled: false,
  };

  ngOnInit(): void {
    this.initForm();
    this.loadBanner();
  }

  ngOnDestroy(): void {
    this.revokePreviewUrl();
  }

  private initForm(): void {
    this.bannerForm = this.fb.group({
      title_en: ['', [this.notOnlyWhitespaceValidator, Validators.maxLength(255)]],
      title_ar: ['', [this.notOnlyWhitespaceValidator, Validators.maxLength(255)]],
      text_en: ['', [this.notOnlyWhitespaceValidator, Validators.maxLength(1000)]],
      text_ar: ['', [this.notOnlyWhitespaceValidator, Validators.maxLength(1000)]],
      banner_enabled: [false],
      image: [null],
    });

    Object.keys(this.bannerForm.controls).forEach((key) => {
      this.bannerForm.get(key)?.valueChanges.subscribe(() => {
        this.clearServerError(key);
        this.serverMessageError = null;
      });
    });
  }

  private loadBanner(): void {
    this.isLoading = true;
    this.customOffersService.getBanner().subscribe({
      next: (res) => {
        const banner = res.banner;
        this.initialValues = {
          title_en: (banner?.title_en ?? '').trim(),
          title_ar: (banner?.title_ar ?? '').trim(),
          text_en: (banner?.text_en ?? '').trim(),
          text_ar: (banner?.text_ar ?? '').trim(),
          banner_enabled: Boolean(res.banner_enabled),
        };
        this.existingImageUrl = banner?.image ?? null;

        this.bannerForm.patchValue({
          title_en: this.initialValues.title_en,
          title_ar: this.initialValues.title_ar,
          text_en: this.initialValues.text_en,
          text_ar: this.initialValues.text_ar,
          banner_enabled: this.initialValues.banner_enabled,
        });
        this.isLoading = false;
      },
      error: (err: HttpErrorResponse) => {
        this.isLoading = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'Failed to load banner details.',
        });
      },
    });
  }

  onImageSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.serverMessageError = null;
    const imageCtrl = this.bannerForm.get('image');
    const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
    const mimeType = file.type.toLowerCase();

    const isValidExtension = ALLOWED_IMAGE_EXTENSIONS.includes(extension);
    const isValidMime = !mimeType || ALLOWED_IMAGE_MIME_TYPES.includes(mimeType);

    if (!isValidExtension || !isValidMime) {
      this.clearSelectedFileState(input);
      imageCtrl?.setErrors({ invalidFileType: true });
      imageCtrl?.markAsTouched();
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      this.clearSelectedFileState(input);
      imageCtrl?.setErrors({ maxFileSize: true });
      imageCtrl?.markAsTouched();
      return;
    }

    this.revokePreviewUrl();
    this.selectedImageFile = file;
    this.previewImageUrl = URL.createObjectURL(file);
    imageCtrl?.setValue(file);
    imageCtrl?.setErrors(null);
    imageCtrl?.markAsDirty();
  }

  removeSelectedImage(): void {
    this.clearSelectedFileState(this.imageInput?.nativeElement);
    const imageCtrl = this.bannerForm.get('image');
    imageCtrl?.setErrors(null);
  }

  onSubmit(): void {
    this.serverMessageError = null;
    this.bannerForm.markAllAsTouched();

    if (this.bannerForm.invalid) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Please fix the highlighted fields before saving.',
      });
      return;
    }

    const { formData, hasChanges } = this.buildFormData();
    if (!hasChanges) {
      this.messageService.add({
        severity: 'info',
        summary: 'No Changes',
        detail: 'No fields were modified.',
      });
      return;
    }

    this.isSaving = true;
    this.ngxSpinnerService.show('actionsLoader');

    this.customOffersService
      .updateBanner(formData)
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
            summary: 'Updated',
            detail: res.message || 'Zi Exclusive banner updated.',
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

  private buildFormData(): { formData: FormData; hasChanges: boolean } {
    const formData = new FormData();
    let hasChanges = false;
    const raw = this.bannerForm.getRawValue();

    const textFields: Array<keyof Omit<IInitialBannerValues, 'banner_enabled'>> = [
      'title_en',
      'title_ar',
      'text_en',
      'text_ar',
    ];

    for (const field of textFields) {
      const currentVal = String(raw[field] ?? '').trim();
      if (currentVal !== this.initialValues[field]) {
        formData.append(field, currentVal);
        hasChanges = true;
      }
    }

    const currentEnabled = Boolean(raw.banner_enabled);
    if (currentEnabled !== this.initialValues.banner_enabled) {
      formData.append('banner_enabled', currentEnabled ? '1' : '0');
      hasChanges = true;
    }

    if (this.selectedImageFile) {
      formData.append('image', this.selectedImageFile);
      hasChanges = true;
    }

    return { formData, hasChanges };
  }

  private handleServerError(err: HttpErrorResponse): void {
    const body = err?.error;
    if (body?.errors && typeof body.errors === 'object') {
      Object.entries(body.errors).forEach(([field, messages]) => {
        const msg = Array.isArray(messages) ? messages[0] : String(messages);
        const ctrl = this.bannerForm.get(field);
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

  isFieldInvalid(fieldName: string): boolean {
    const ctrl = this.bannerForm.get(fieldName);
    return !!(ctrl && (ctrl.dirty || ctrl.touched) && ctrl.invalid);
  }

  getFieldError(fieldName: string): string | null {
    const ctrl = this.bannerForm.get(fieldName);
    if (!ctrl || !(ctrl.dirty || ctrl.touched) || !ctrl.errors) {
      return null;
    }

    if (ctrl.errors['serverError']) return ctrl.errors['serverError'];
    if (ctrl.errors['whitespaceOnly']) return 'Cannot contain only spaces.';
    if (ctrl.errors['maxlength']) {
      return `Maximum ${ctrl.errors['maxlength'].requiredLength} characters allowed.`;
    }

    return 'Invalid value.';
  }

  isImageInvalid(): boolean {
    const ctrl = this.bannerForm.get('image');
    return !!(ctrl && (ctrl.dirty || ctrl.touched) && ctrl.invalid);
  }

  getImageError(): string | null {
    const ctrl = this.bannerForm.get('image');
    if (!ctrl || !ctrl.errors) return null;

    if (ctrl.errors['serverError']) return ctrl.errors['serverError'];
    if (ctrl.errors['invalidFileType']) {
      return 'Invalid file type. Allowed: jpeg, png, jpg, gif, svg, webp.';
    }
    if (ctrl.errors['maxFileSize']) {
      return 'Image size must not exceed 2048 KB (2 MB).';
    }

    return 'Invalid image.';
  }

  formatFileSizeKb(bytes: number): string {
    return `${Math.round(bytes / 1024)} KB`;
  }

  private clearSelectedFileState(input?: HTMLInputElement): void {
    this.revokePreviewUrl();
    this.selectedImageFile = null;
    this.bannerForm.get('image')?.setValue(null);
    if (input) {
      input.value = '';
    }
  }

  private revokePreviewUrl(): void {
    if (this.previewImageUrl) {
      URL.revokeObjectURL(this.previewImageUrl);
      this.previewImageUrl = null;
    }
  }

  private clearServerError(fieldName: string): void {
    const ctrl = this.bannerForm.get(fieldName);
    if (ctrl?.errors?.['serverError']) {
      const { serverError, ...rest } = ctrl.errors;
      ctrl.setErrors(Object.keys(rest).length ? rest : null);
    }
  }
}
