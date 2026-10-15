import { Component, inject, OnInit } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { NgxSpinnerService } from 'ngx-spinner';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { InputTextModule } from 'primeng/inputtext';
import { InputSwitchModule } from 'primeng/inputswitch';
import { ToastModule } from 'primeng/toast';
import { ToastrService } from 'ngx-toastr';
import { CommonModule } from '@angular/common';
import { timer } from 'rxjs';
import { AppVersionService } from '../../../../core/services/q-app-version/app-version.service';
import { IZiVersionUpdatePayload } from '../../../../core/Interfaces/q-app-version/IZiVersionUpdatePayload';

@Component({
  selector: 'app-m-app-version',
  standalone: true,
  imports: [
    ButtonModule,
    CardModule,
    InputTextModule,
    InputSwitchModule,
    FormsModule,
    ReactiveFormsModule,
    ToastModule,
    CommonModule,
  ],
  templateUrl: './m-app-version.component.html',
  styleUrl: './m-app-version.component.scss',
  providers: [MessageService],
})
export class MAppVersionComponent implements OnInit {
  versionForm: FormGroup;

  currentReviewStatus: {
    android_under_review: number;
    ios_under_review: number;
  } = {
    android_under_review: 0,
    ios_under_review: 0,
  };

  private fb = inject(FormBuilder);
  private appVersionService = inject(AppVersionService);
  private ngxSpinnerService = inject(NgxSpinnerService);
  private messageService = inject(MessageService);
  private toastrService = inject(ToastrService);

  constructor() {
    this.versionForm = this.fb.group({
      apple_version: [
        '',
        [
          Validators.required,
          Validators.pattern(/^\d+\.\d+\.\d+$/),
        ],
      ],
      android_version: [
        '',
        [
          Validators.required,
          Validators.pattern(/^\d+\.\d+\.\d+$/),
        ],
      ],
      android_under_review: [0],
      ios_under_review: [0],
    });
  }

  ngOnInit(): void {
    this.loadAppVersion();
  }

  loadAppVersion(): void {
    this.ngxSpinnerService.show('actionsLoader');
    this.appVersionService.getVersion().subscribe({
      next: (res) => {
        if (res && res.ZiVersion) {
          const androidReview =
            Number(res.ZiVersion.android_under_review) === 1 ? 1 : 0;
          const iosReview =
            Number(res.ZiVersion.ios_under_review) === 1 ? 1 : 0;

          this.currentReviewStatus = {
            android_under_review: androidReview,
            ios_under_review: iosReview,
          };

          this.versionForm.patchValue({
            apple_version: res.ZiVersion.apple_version,
            android_version: res.ZiVersion.android_version,
            android_under_review: androidReview,
            ios_under_review: iosReview,
          });
        }
        timer(200).subscribe(() =>
          this.ngxSpinnerService.hide('actionsLoader')
        );
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load app version settings',
          life: 3000,
        });
        this.toastrService.error(
          'Failed to load app version settings',
          'Error'
        );
        timer(200).subscribe(() =>
          this.ngxSpinnerService.hide('actionsLoader')
        );
      },
    });
  }

  onUnderReviewChange(
    field: 'android_under_review' | 'ios_under_review',
    value: number
  ): void {
    const numericValue = Number(value) === 1 ? 1 : 0;
    if (this.currentReviewStatus[field] === numericValue) {
      return;
    }

    const previousValue = this.currentReviewStatus[field];
    this.versionForm.get(field)?.setValue(numericValue);

    this.ngxSpinnerService.show('actionsLoader');
    this.messageService.clear();

    const payload: IZiVersionUpdatePayload = {
      apple_version: this.versionForm.get('apple_version')?.value,
      android_version: this.versionForm.get('android_version')?.value,
      android_under_review: Number(
        this.versionForm.get('android_under_review')?.value ?? 0
      ),
      ios_under_review: Number(
        this.versionForm.get('ios_under_review')?.value ?? 0
      ),
    };
    payload[field] = numericValue;

    this.appVersionService.updateVersion(payload).subscribe({
      next: () => {
        this.currentReviewStatus[field] = numericValue;
        const platform = field === 'android_under_review' ? 'Android' : 'iOS';
        const statusText = numericValue === 1 ? 'Under Review (True)' : 'Live (False)';
        const detailMsg = `${platform} status updated to ${statusText} successfully`;

        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: detailMsg,
          life: 3000,
        });
        this.toastrService.success(detailMsg, 'Success');

        timer(200).subscribe(() =>
          this.ngxSpinnerService.hide('actionsLoader')
        );
      },
      error: () => {
        this.versionForm.get(field)?.setValue(previousValue);
        const platform = field === 'android_under_review' ? 'Android' : 'iOS';
        const errorMsg = `Failed to update ${platform} review status`;

        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: errorMsg,
          life: 3000,
        });
        this.toastrService.error(errorMsg, 'Error');

        timer(200).subscribe(() =>
          this.ngxSpinnerService.hide('actionsLoader')
        );
      },
    });
  }

  saveAppVersion(): void {
    this.versionForm.markAllAsTouched();
    if (this.versionForm.invalid) return;

    this.ngxSpinnerService.show('actionsLoader');
    this.messageService.clear();
    const payload: IZiVersionUpdatePayload = {
      apple_version: this.versionForm.value.apple_version,
      android_version: this.versionForm.value.android_version,
      android_under_review: Number(
        this.versionForm.value.android_under_review ?? 0
      ),
      ios_under_review: Number(
        this.versionForm.value.ios_under_review ?? 0
      ),
    };

    this.appVersionService.updateVersion(payload).subscribe({
      next: () => {
        this.currentReviewStatus = {
          android_under_review: payload.android_under_review ?? 0,
          ios_under_review: payload.ios_under_review ?? 0,
        };
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'App versions updated successfully',
          life: 3000,
        });
        this.toastrService.success(
          'App versions updated successfully',
          'Success'
        );
        timer(200).subscribe(() =>
          this.ngxSpinnerService.hide('actionsLoader')
        );
      },
      error: () => {
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to update app versions',
          life: 3000,
        });
        this.toastrService.error('Failed to update app versions', 'Error');
        timer(200).subscribe(() =>
          this.ngxSpinnerService.hide('actionsLoader')
        );
      },
    });
  }
}
