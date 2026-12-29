import { CommonModule, CurrencyPipe } from '@angular/common';
import { ChangeDetectorRef, Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import {
  FormBuilder,
  FormGroup,
  FormsModule,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { Router } from '@angular/router';
import { NgxSpinnerService } from 'ngx-spinner';
import { MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { Dropdown, DropdownModule } from 'primeng/dropdown';
import { InputSwitchModule } from 'primeng/inputswitch';
import { InputTextModule } from 'primeng/inputtext';
import { Table, TableModule, TablePageEvent } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { debounceTime, distinctUntilChanged, finalize, Subject, timer } from 'rxjs';
import { ComboData } from '../../../../../../core/Interfaces/b-combo/IGetAllComboOffers';
import {
  ComboType,
  IComboUpsertPayload,
} from '../../../../../../core/Interfaces/b-combo/IDynamicComboLimits';
import { ISelectOptions } from '../../../../../../core/Interfaces/core/ISelectOptions';
import { ComboService } from '../../../../../../core/services/b-combo/combo.service';
import { LoadingDataBannerComponent } from '../../../../../../shared/components/loading-data-banner/loading-data-banner.component';
import { NoDataFoundBannerComponent } from '../../../../../../shared/components/no-data-found-banner/no-data-found-banner.component';
import { OrderInputComponent } from '../../../../../../shared/components/order-input/order-input.component';
import {
  extractApiErrorMessage,
  formatComboTypeLabel,
  normalizeComboType,
} from '../shared/combo-limits-utils';

export type LimitRouteSegment = 'category-limits' | 'item-limits' | 'group-limits';

@Component({
  selector: 'app-a-combos-all',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    CurrencyPipe,
    ButtonModule,
    DialogModule,
    DropdownModule,
    InputSwitchModule,
    InputTextModule,
    TableModule,
    TagModule,
    ToastModule,
    TooltipModule,
    LoadingDataBannerComponent,
    NoDataFoundBannerComponent,
    OrderInputComponent,
  ],
  templateUrl: './a-combos-all.component.html',
  styleUrl: './a-combos-all.component.scss',
  providers: [MessageService],
})
export class ACombosAllComponent implements OnInit {
  private readonly comboService = inject(ComboService);
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  private readonly messageService = inject(MessageService);
  private readonly ngxSpinnerService = inject(NgxSpinnerService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);

  combos: ComboData[] = [];
  filteredCombos: ComboData[] = [];

  // Pagination state
  totalRecords = 0;
  currentPage = 1;
  rowsPerPage = 10;
  first = 0;
  paginationOptions: number[] = [10];
  private sortField = '';
  private sortOrder = 1;

  isInitialLoading = true;
  isTableLoading = false;
  loadError: string | null = null;

  // Filters
  searchTerm = '';
  selectedStatus: string | null = null;
  selectedType: string | null = null;
  private readonly searchInput$ = new Subject<string>();

  statusOptions: ISelectOptions[] = [
    { label: 'Active', value: '1' },
    { label: 'Inactive', value: '0' },
  ];

  typeOptions: ISelectOptions[] = [
    { label: 'Free Choice', value: 'free_choice' },
    { label: 'Half Mirror', value: 'half_mirror' },
  ];

  limitsOptions: { label: string; value: LimitRouteSegment }[] = [
    { label: 'Category Limit', value: 'category-limits' },
    { label: 'Item Limit', value: 'item-limits' },
    { label: 'Group Limit', value: 'group-limits' },
  ];

  // Per-row toggle lock to prevent duplicate concurrent toggle requests
  private readonly togglingIds = new Set<number>();

  // Add / Edit Dialog state
  isDialogVisible = false;
  isEditing = false;
  editingComboId: number | null = null;
  isSaving = false;
  formError: string | null = null;
  comboForm!: FormGroup;

  ngOnInit(): void {
    this.initForm();

    this.searchInput$
      .pipe(debounceTime(250), distinctUntilChanged(), takeUntilDestroyed(this.destroyRef))
      .subscribe((term) => {
        this.searchTerm = term;
        this.applyFilters();
      });

    this.fetchCombos(true);
  }

  private initForm(): void {
    this.comboForm = this.fb.group({
      en_name: ['', [Validators.required, Validators.maxLength(60)]],
      ar_name: ['', [Validators.required, Validators.maxLength(60)]],
      pieces: [null, [Validators.required, Validators.min(1), Validators.pattern(/^[1-9]\d*$/)]],
      prices: [null, [Validators.required, Validators.min(1), Validators.pattern(/^[1-9]\d*$/)]],
      type: ['free_choice' as ComboType, [Validators.required]],
      sort_order: [0, [Validators.min(0), Validators.pattern(/^\d+$/)]],
      status: [1, [Validators.required]],
    });
  }

  fetchCombos(initial = false): void {
    if (initial) {
      this.isInitialLoading = true;
    } else {
      this.isTableLoading = true;
    }
    this.loadError = null;

    this.comboService
      .getAllComboOffers(this.currentPage, this.rowsPerPage)
      .pipe(
        finalize(() => {
          this.isInitialLoading = false;
          this.isTableLoading = false;
          this.cdr.markForCheck();
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (response) => {
          this.combos = response?.combos?.data ?? [];

          const apiTotal = Number(response?.combos?.total);
          this.totalRecords =
            Number.isFinite(apiTotal) && apiTotal >= 0
              ? Math.floor(apiTotal)
              : this.combos.length;

          const apiCurrentPage = Number(response?.combos?.current_page);
          this.currentPage =
            Number.isFinite(apiCurrentPage) && apiCurrentPage >= 1
              ? Math.floor(apiCurrentPage)
              : this.currentPage;

          this.updatePaginationOptions();
          this.applyFilters();
          this.cdr.markForCheck();
        },
        error: (err) => {
          this.loadError = extractApiErrorMessage(err, 'Failed to load combos. Please try again.');
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: this.loadError,
          });
          this.cdr.markForCheck();
        },
      });
  }

  onPageChange(event: TablePageEvent): void {
    const nextFirst = event.first ?? 0;
    const nextRows = event.rows ?? this.rowsPerPage;
    const nextPage = Math.floor(nextFirst / nextRows) + 1;

    if (
      nextFirst === this.first &&
      nextRows === this.rowsPerPage &&
      nextPage === this.currentPage
    ) {
      return;
    }

    this.first = nextFirst;
    this.rowsPerPage = nextRows;
    this.currentPage = nextPage;
    this.fetchCombos(false);
  }

  onSort(event: { field?: string; order?: number }): void {
    this.sortField = event.field ?? '';
    this.sortOrder = event.order ?? 1;
    this.sortFilteredCombos();
  }

  private updatePaginationOptions(): void {
    if (this.totalRecords <= 0) {
      this.rowsPerPage = 10;
      this.currentPage = 1;
      this.first = 0;
      this.paginationOptions = [10];
      return;
    }

    if (this.rowsPerPage <= 0) {
      this.rowsPerPage = Math.min(10, this.totalRecords);
    } else if (this.rowsPerPage > this.totalRecords) {
      this.rowsPerPage = this.totalRecords;
    }

    const maxPage = Math.max(1, Math.ceil(this.totalRecords / this.rowsPerPage));
    if (this.currentPage > maxPage) {
      this.currentPage = maxPage;
    }
    this.first = (this.currentPage - 1) * this.rowsPerPage;

    this.paginationOptions = this.buildPaginationOptions(this.totalRecords, this.rowsPerPage);
  }

  private buildPaginationOptions(total: number, activeRows: number): number[] {
    if (total <= 0) {
      return [10];
    }

    const standardSteps = [10, 50, 100, 200, 500, 1000];
    const optionsSet = new Set<number>(standardSteps.filter((step) => step < total));

    let nextStep = 2000;
    while (nextStep < total) {
      optionsSet.add(nextStep);
      nextStep = nextStep === 2000 ? 5000 : nextStep * 2;
    }

    if (activeRows > 0 && activeRows < total) {
      optionsSet.add(activeRows);
    }

    const options = Array.from(optionsSet).sort((a, b) => a - b);
    options.push(total);
    return options;
  }

  private sortFilteredCombos(): void {
    if (!this.sortField) {
      return;
    }

    const field = this.sortField as keyof ComboData;
    this.filteredCombos.sort((a, b) => {
      const valueA = a[field];
      const valueB = b[field];

      if (valueA == null && valueB == null) return 0;
      if (valueA == null) return this.sortOrder;
      if (valueB == null) return -this.sortOrder;

      if (typeof valueA === 'number' && typeof valueB === 'number') {
        return this.sortOrder === 1 ? valueA - valueB : valueB - valueA;
      }

      return this.sortOrder === 1
        ? String(valueA).localeCompare(String(valueB))
        : String(valueB).localeCompare(String(valueA));
    });
  }

  onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value ?? '';
    this.searchInput$.next(value);
  }

  onFilterChange(table?: Table): void {
    this.applyFilters(table);
  }

  clearFilters(searchInput?: HTMLInputElement, table?: Table): void {
    this.searchTerm = '';
    this.selectedStatus = null;
    this.selectedType = null;
    if (searchInput) {
      searchInput.value = '';
    }
    this.applyFilters(table);
  }

  hasActiveFilters(): boolean {
    return Boolean(
      this.searchTerm.trim() || this.selectedStatus !== null || this.selectedType !== null
    );
  }

  applyFilters(_table?: Table): void {
    const query = this.searchTerm.trim().toLowerCase();

    this.filteredCombos = this.combos.filter((combo) => {
      if (this.selectedStatus !== null && String(combo.status) !== this.selectedStatus) {
        return false;
      }

      if (this.selectedType !== null && normalizeComboType(combo.type) !== this.selectedType) {
        return false;
      }

      if (!query) {
        return true;
      }

      return (
        String(combo.id).includes(query) ||
        (combo.en_name ?? '').toLowerCase().includes(query) ||
        (combo.ar_name ?? '').toLowerCase().includes(query) ||
        String(combo.pieces).includes(query) ||
        String(combo.prices).includes(query)
      );
    });

    this.sortFilteredCombos();
  }

  getComboTypeLabel(type?: string | null): string {
    return formatComboTypeLabel(type);
  }

  onSelectLimitOption(
    combo: ComboData,
    segment: LimitRouteSegment | null,
    dropdown?: Dropdown
  ): void {
    if (!segment) {
      return;
    }

    if (dropdown) {
      dropdown.writeValue(null);
    }

    this.router.navigate(['/dashboard/offers/combos', combo.id, segment]);
  }

  openCreateDialog(): void {
    this.isEditing = false;
    this.editingComboId = null;
    this.formError = null;
    const defaultType: ComboType =
      this.selectedType === 'half_mirror' ? 'half_mirror' : 'free_choice';

    this.comboForm.reset({
      en_name: '',
      ar_name: '',
      pieces: null,
      prices: null,
      type: defaultType,
      sort_order: 0,
      status: 1,
    });
    this.isDialogVisible = true;
  }

  openEditDialog(combo: ComboData): void {
    this.isEditing = true;
    this.editingComboId = combo.id;
    this.formError = null;

    this.comboForm.reset({
      en_name: combo.en_name ?? '',
      ar_name: combo.ar_name ?? '',
      pieces: combo.pieces ?? null,
      prices: combo.prices ?? null,
      type: normalizeComboType(combo.type),
      sort_order: combo.sort_order ?? 0,
      status: Number(combo.status) === 1 ? 1 : 0,
    });
    this.isDialogVisible = true;
  }

  closeDialog(): void {
    if (this.isSaving) {
      return;
    }
    this.isDialogVisible = false;
    this.formError = null;
  }

  saveCombo(): void {
    this.comboForm.markAllAsTouched();
    this.formError = null;

    if (this.comboForm.invalid || this.isSaving) {
      return;
    }

    const raw = this.comboForm.value;
    const payload: IComboUpsertPayload = {
      en_name: String(raw.en_name).trim(),
      ar_name: String(raw.ar_name).trim(),
      pieces: Number(raw.pieces),
      prices: Number(raw.prices),
      type: normalizeComboType(raw.type),
      sort_order: raw.sort_order !== null && raw.sort_order !== '' ? Number(raw.sort_order) : 0,
      status: Number(raw.status) === 1 ? 1 : 0,
    };

    if (!payload.en_name || !payload.ar_name) {
      this.formError = 'English Name and Arabic Name cannot be blank.';
      return;
    }

    this.isSaving = true;
    this.ngxSpinnerService.show('actionsLoader');

    const request$ =
      this.isEditing && this.editingComboId !== null
        ? this.comboService.updateComboOffer(this.editingComboId, payload)
        : this.comboService.addComboOffer(payload);

    request$
      .pipe(
        finalize(() => {
          this.isSaving = false;
          timer(150).subscribe(() => this.ngxSpinnerService.hide('actionsLoader'));
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: () => {
          this.isDialogVisible = false;
          this.messageService.add({
            severity: 'success',
            summary: this.isEditing ? 'Updated' : 'Created',
            detail: this.isEditing
              ? 'Combo updated successfully.'
              : 'Combo created successfully.',
          });

          if (!this.isEditing && this.totalRecords > 0 && this.rowsPerPage === this.totalRecords) {
            this.rowsPerPage = this.totalRecords + 1;
            this.currentPage = 1;
            this.first = 0;
          }

          this.fetchCombos(false);
        },
        error: (err) => {
          this.formError = extractApiErrorMessage(
            err,
            this.isEditing ? 'Failed to update combo.' : 'Failed to create combo.'
          );
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: this.formError,
          });
        },
      });
  }

  isComboToggling(comboId: number): boolean {
    return this.togglingIds.has(comboId);
  }

  toggleComboStatus(combo: ComboData): void {
    if (this.togglingIds.has(combo.id)) {
      return;
    }

    const previousStatus = Number(combo.status) === 1 ? 1 : 0;
    const nextStatus = previousStatus === 1 ? 0 : 1;

    this.togglingIds.add(combo.id);
    this.ngxSpinnerService.show('actionsLoader');

    const request$ =
      nextStatus === 1
        ? this.comboService.enableComboOffer(combo.id)
        : this.comboService.disableComboOffer(combo.id);

    request$
      .pipe(
        finalize(() => {
          this.togglingIds.delete(combo.id);
          timer(150).subscribe(() => this.ngxSpinnerService.hide('actionsLoader'));
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: () => {
          combo.status = nextStatus;
          this.applyFilters();
          this.messageService.add({
            severity: 'success',
            summary: 'Updated',
            detail: `Combo ${nextStatus === 1 ? 'enabled' : 'disabled'} successfully.`,
          });
        },
        error: (err) => {
          combo.status = previousStatus;
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: extractApiErrorMessage(err, 'Failed to update combo status.'),
          });
        },
      });
  }

  onNumericKeydown(event: KeyboardEvent, allowDecimal = false): void {
    const allowedKeys = [
      'Backspace',
      'Delete',
      'Tab',
      'Escape',
      'Enter',
      'ArrowLeft',
      'ArrowRight',
      'ArrowUp',
      'ArrowDown',
      'Home',
      'End',
    ];

    if (allowedKeys.includes(event.key) || event.ctrlKey || event.metaKey) {
      return;
    }

    if (allowDecimal && event.key === '.') {
      const input = event.target as HTMLInputElement;
      const start = input.selectionStart ?? input.value.length;
      const end = input.selectionEnd ?? input.value.length;
      const remaining = input.value.slice(0, start) + input.value.slice(end);
      if (!remaining.includes('.')) {
        return;
      }
      event.preventDefault();
      return;
    }

    if (!/^\d$/.test(event.key)) {
      event.preventDefault();
    }
  }

  onNumericInput(event: Event, controlName: 'pieces' | 'prices', allowDecimal = false): void {
    const input = event.target as HTMLInputElement;
    let sanitized: string;

    if (allowDecimal) {
      sanitized = input.value.replace(/[^0-9.]/g, '');
      const firstDotIndex = sanitized.indexOf('.');
      if (firstDotIndex !== -1) {
        sanitized =
          sanitized.slice(0, firstDotIndex + 1) +
          sanitized.slice(firstDotIndex + 1).replace(/\./g, '');
      }
    } else {
      sanitized = input.value.replace(/\D+/g, '');
    }

    if (input.value !== sanitized) {
      input.value = sanitized;
      this.comboForm.get(controlName)?.setValue(sanitized === '' ? null : sanitized);
    }
  }

  trackByComboId(_index: number, combo: ComboData): number {
    return combo.id;
  }
}
