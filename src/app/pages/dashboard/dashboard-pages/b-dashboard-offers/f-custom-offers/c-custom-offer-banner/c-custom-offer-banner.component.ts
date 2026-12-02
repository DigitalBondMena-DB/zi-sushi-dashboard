import { CommonModule } from '@angular/common';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, OnDestroy, OnInit } from '@angular/core';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { NgxSpinnerService } from 'ngx-spinner';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { InputSwitchModule } from 'primeng/inputswitch';
import { ToastModule } from 'primeng/toast';
import { finalize, timer } from 'rxjs';
import { WEB_SITE_IMG_URL } from '../../../../../../core/constants/WEB_SITE_BASE_UTL';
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

export type BannerImageField = 'banner_image_en' | 'banner_image_ar';

interface BannerImageState {
  existingUrl: string | null;
  selectedFile: File | null;
  previewUrl: string | null;
}

@Component({
  selector: 'app-c-custom-offer-banner',
  standalone: true,
  imports: [
    CommonModule,
    ReactiveFormsModule,
    RouterLink,
    ButtonModule,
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

  readonly imageFields: ReadonlyArray<{
    key: BannerImageField;
    label: string;
    emptyText: string;
  }> = [
    {
      key: 'banner_image_en',
      label: 'Banner Image (English)',
      emptyText: 'Click to select English banner image',
    },
    {
      key: 'banner_image_ar',
      label: 'Banner Image (Arabic)',
      emptyText: 'Click to select Arabic banner image',
    },
  ];

  bannerForm!: FormGroup;
  isLoading = true;
  isSaving = false;
  serverMessageError: string | null = null;

  bannerImages: Record<BannerImageField, BannerImageState> = {
    banner_image_en: { existingUrl: null, selectedFile: null, previewUrl: null },
    banner_image_ar: { existingUrl: null, selectedFile: null, previewUrl: null },
  };

  private initialBannerEnabled = false;

  ngOnInit(): void {
    this.initForm();
    this.loadBanner();
  }

  ngOnDestroy(): void {
    this.imageFields.forEach(({ key }) => this.revokePreviewUrl(key));
  }

  private initForm(): void {
    this.bannerForm = this.fb.group({
      banner_enabled: [false],
      banner_image_en: [null],
      banner_image_ar: [null],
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
        this.initialBannerEnabled = Boolean(res.banner_enabled);
        this.bannerImages.banner_image_en.existingUrl = this.resolveImageUrl(
          res.banner?.image_en ?? res.banner?.banner_image_en ?? null
        );
        this.bannerImages.banner_image_ar.existingUrl = this.resolveImageUrl(
          res.banner?.image_ar ?? res.banner?.banner_image_ar ?? null
        );

        this.bannerForm.patchValue({
          banner_enabled: this.initialBannerEnabled,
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

  onImageSelected(event: Event, field: BannerImageField): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.serverMessageError = null;
    const imageCtrl = this.bannerForm.get(field);
    const extension = file.name.split('.').pop()?.toLowerCase() ?? '';
    const mimeType = file.type.toLowerCase();

    const isValidExtension = ALLOWED_IMAGE_EXTENSIONS.includes(extension);
    const isValidMime = !mimeType || ALLOWED_IMAGE_MIME_TYPES.includes(mimeType);

    if (!isValidExtension || !isValidMime) {
      this.clearSelectedFileState(field, input);
      imageCtrl?.setErrors({ invalidFileType: true });
      imageCtrl?.markAsTouched();
      return;
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      this.clearSelectedFileState(field, input);
      imageCtrl?.setErrors({ maxFileSize: true });
      imageCtrl?.markAsTouched();
      return;
    }

    this.revokePreviewUrl(field);
    this.bannerImages[field].selectedFile = file;
    this.bannerImages[field].previewUrl = URL.createObjectURL(file);
    imageCtrl?.setValue(file);
    imageCtrl?.setErrors(null);
    imageCtrl?.markAsDirty();
  }

  removeSelectedImage(field: BannerImageField, input?: HTMLInputElement): void {
    this.clearSelectedFileState(field, input);
    this.bannerForm.get(field)?.setErrors(null);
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

    const currentEnabled = Boolean(raw.banner_enabled);
    if (currentEnabled !== this.initialBannerEnabled) {
      formData.append('banner_enabled', currentEnabled ? '1' : '0');
      hasChanges = true;
    }

    for (const { key } of this.imageFields) {
      const file = this.bannerImages[key].selectedFile;
      if (file) {
        formData.append(key, file);
        hasChanges = true;
      }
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

  isImageInvalid(field: BannerImageField): boolean {
    const ctrl = this.bannerForm.get(field);
    return !!(ctrl && (ctrl.dirty || ctrl.touched) && ctrl.invalid);
  }

  getImageError(field: BannerImageField): string | null {
    const ctrl = this.bannerForm.get(field);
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

  private clearSelectedFileState(
    field: BannerImageField,
    input?: HTMLInputElement
  ): void {
    this.revokePreviewUrl(field);
    this.bannerImages[field].selectedFile = null;
    this.bannerForm.get(field)?.setValue(null);
    if (input) {
      input.value = '';
    }
  }

  private revokePreviewUrl(field: BannerImageField): void {
    const url = this.bannerImages[field].previewUrl;
    if (url) {
      URL.revokeObjectURL(url);
      this.bannerImages[field].previewUrl = null;
    }
  }

  private clearServerError(fieldName: string): void {
    const ctrl = this.bannerForm.get(fieldName);
    if (ctrl?.errors?.['serverError']) {
      const { serverError, ...rest } = ctrl.errors;
      ctrl.setErrors(Object.keys(rest).length ? rest : null);
    }
  }

  private resolveImageUrl(path: string | null): string | null {
    if (!path) return null;
    if (/^(https?:|data:|blob:)/i.test(path)) return path;
    return `${WEB_SITE_IMG_URL}${path.replace(/^\/+/, '')}`;
  }
}
