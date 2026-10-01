import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { NgxSpinnerService } from 'ngx-spinner';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CardModule } from 'primeng/card';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { InputSwitchModule } from 'primeng/inputswitch';
import { InputTextModule } from 'primeng/inputtext';
import { TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { timer } from 'rxjs';
import { OnlyNumberDirective } from '../../../../only-number.directive';
import {
  ITaxesSettings,
  IUpdateTaxesPayload,
} from '../../../../core/Interfaces/s-taxes-services/ITaxesServices';
import { TaxesServicesService } from '../../../../core/services/s-taxes-services/taxes-services.service';

export interface ITaxesTableItem {
  key: 'taxes' | 'services';
  name: string;
  arabicName: string;
  percentage: number;
  status: number;
  icon: string;
  updated_at?: string | null;
}

@Component({
  selector: 'app-n-taxes-services',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    TableModule,
    ButtonModule,
    CardModule,
    InputTextModule,
    InputSwitchModule,
    DialogModule,
    ToastModule,
    ConfirmDialogModule,
    TagModule,
    TooltipModule,
    OnlyNumberDirective,
  ],
  templateUrl: './n-taxes-services.component.html',
  styleUrl: './n-taxes-services.component.scss',
  providers: [MessageService, ConfirmationService],
})
export class NTaxesServicesComponent implements OnInit {
  private fb = inject(FormBuilder);
  private taxesServicesService = inject(TaxesServicesService);
  private ngxSpinnerService = inject(NgxSpinnerService);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);

  taxesSettings: ITaxesSettings | null = null;
  tableItems: ITaxesTableItem[] = [];

  isEditDialogVisible: boolean = false;
  settingsForm: FormGroup;
  isSaving: boolean = false;

  constructor() {
    this.settingsForm = this.fb.group({
      taxes: [
        null,
        [Validators.required, Validators.min(0), Validators.max(100)],
      ],
      tax_status: [1, [Validators.required]],
      services: [
        null,
        [Validators.required, Validators.min(0), Validators.max(100)],
      ],
      service_status: [1, [Validators.required]],
    });
  }

  ngOnInit(): void {
    this.loadSettings();
  }

  loadSettings(): void {
    this.ngxSpinnerService.show('actionsLoader');
    this.taxesServicesService.getTaxesSettings().subscribe({
      next: (res) => {
        const data = res?.taxes || res?.settings;
        if (data) {
          this.taxesSettings = data;
          this.buildTableItems(data);
          this.patchFormValues(data);
        }
        timer(200).subscribe(() => {
          this.ngxSpinnerService.hide('actionsLoader');
        });
      },
      error: (err) => {
        console.error('Error fetching taxes & services settings:', err);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to load Taxes & Services settings',
          life: 3000,
        });
        timer(200).subscribe(() => {
          this.ngxSpinnerService.hide('actionsLoader');
        });
      },
    });
  }

  private buildTableItems(data: ITaxesSettings): void {
    this.tableItems = [
      {
        key: 'taxes',
        name: 'Taxes (VAT)',
        arabicName: 'ضريبة القيمة المضافة',
        percentage: Number(data.taxes) || 0,
        status: Number(data.tax_status) === 1 ? 1 : 0,
        icon: 'pi pi-percentage',
        updated_at: data.updated_at,
      },
      {
        key: 'services',
        name: 'Services Fee',
        arabicName: 'رسوم الخدمة',
        percentage: Number(data.services) || 0,
        status: Number(data.service_status) === 1 ? 1 : 0,
        icon: 'pi pi-receipt',
        updated_at: data.updated_at,
      },
    ];
  }

  private patchFormValues(data: ITaxesSettings): void {
    this.settingsForm.patchValue({
      taxes: data.taxes,
      tax_status: Number(data.tax_status) === 1 ? 1 : 0,
      services: data.services,
      service_status: Number(data.service_status) === 1 ? 1 : 0,
    });
  }

  openEditDialog(): void {
    if (this.taxesSettings) {
      this.patchFormValues(this.taxesSettings);
    }
    this.isEditDialogVisible = true;
  }

  closeEditDialog(): void {
    this.isEditDialogVisible = false;
  }

  saveSettings(): void {
    this.settingsForm.markAllAsTouched();
    if (this.settingsForm.invalid || !this.taxesSettings) {
      return;
    }

    const payload: IUpdateTaxesPayload = {
      taxes: Number(this.settingsForm.value.taxes),
      tax_status: this.settingsForm.value.tax_status ? 1 : 0,
      services: Number(this.settingsForm.value.services),
      service_status: this.settingsForm.value.service_status ? 1 : 0,
    };

    this.isSaving = true;
    this.ngxSpinnerService.show('actionsLoader');

    const id = this.taxesSettings.id || 1;
    this.taxesServicesService.updateTaxesSettings(id, payload).subscribe({
      next: (res) => {
        this.isSaving = false;
        this.isEditDialogVisible = false;
        this.messageService.add({
          severity: 'success',
          summary: 'Success',
          detail: 'Taxes & Services settings updated successfully',
          life: 3000,
        });
        this.loadSettings();
      },
      error: (err) => {
        this.isSaving = false;
        console.error('Error updating taxes settings:', err);
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: 'Failed to update Taxes & Services settings',
          life: 3000,
        });
        timer(200).subscribe(() => {
          this.ngxSpinnerService.hide('actionsLoader');
        });
      },
    });
  }

  confirmToggleStatus(item: ITaxesTableItem, newStatus: number): void {
    if (!this.taxesSettings) return;

    const action = newStatus === 1 ? 'activate' : 'deactivate';
    const label = item.name;

    this.confirmationService.confirm({
      message: `Are you sure you want to ${action} ${label}?`,
      header: `${action === 'activate' ? 'Activation' : 'Deactivation'} Confirmation`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Yes',
      rejectLabel: 'No',
      acceptButtonStyleClass: newStatus === 1 ? 'p-button-success mx-2' : 'p-button-danger mx-2',
      rejectButtonStyleClass: 'p-button-text mx-2',
      accept: () => {
        const payload: IUpdateTaxesPayload = {
          taxes: Number(this.taxesSettings!.taxes),
          tax_status: item.key === 'taxes' ? newStatus : Number(this.taxesSettings!.tax_status),
          services: Number(this.taxesSettings!.services),
          service_status: item.key === 'services' ? newStatus : Number(this.taxesSettings!.service_status),
        };

        this.ngxSpinnerService.show('actionsLoader');
        const id = this.taxesSettings!.id || 1;

        this.taxesServicesService.updateTaxesSettings(id, payload).subscribe({
          next: () => {
            this.messageService.add({
              severity: 'success',
              summary: 'Updated',
              detail: `${label} status has been updated successfully`,
              life: 3000,
            });
            this.loadSettings();
          },
          error: (err) => {
            console.error('Error toggling status:', err);
            this.messageService.add({
              severity: 'error',
              summary: 'Error',
              detail: `Failed to update ${label} status`,
              life: 3000,
            });
            this.loadSettings(); // revert local switch state
          },
        });
      },
      reject: () => {
        // Revert switch binding
        item.status = item.status === 1 ? 0 : 1;
      },
    });
  }
}
