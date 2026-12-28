import { CommonModule } from '@angular/common';
import { Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { NgxSpinnerService } from 'ngx-spinner';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DropdownModule } from 'primeng/dropdown';
import { InputSwitchModule } from 'primeng/inputswitch';
import { InputTextModule } from 'primeng/inputtext';
import { TableLazyLoadEvent, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import {
  catchError,
  debounceTime,
  distinctUntilChanged,
  EMPTY,
  finalize,
  Subject,
  switchMap,
  tap,
  timer,
} from 'rxjs';
import {
  CategoryLimitFilter,
  CategoryLimitSortBy,
  ICategoryLimitQueryParams,
  ICategoryLimitRow,
  ICategoryLimitSyncItem,
  IComboSummary,
  SortDirection,
} from '../../../../../../core/Interfaces/b-combo/IDynamicComboLimits';
import { ComboService } from '../../../../../../core/services/b-combo/combo.service';
import { LoadingDataBannerComponent } from '../../../../../../shared/components/loading-data-banner/loading-data-banner.component';
import { NoDataFoundBannerComponent } from '../../../../../../shared/components/no-data-found-banner/no-data-found-banner.component';
import { ComboLimitsHeaderComponent } from '../shared/combo-limits-header/combo-limits-header.component';
import {
  extractApiErrorMessage,
  formatComboTypeLabel,
  handlePositiveIntKeyDown,
  LIMIT_GREATER_THAN_ZERO_ERROR,
  normalizeComboType,
  parseStrictPositiveInt,
  sanitizePositiveIntInput,
} from '../shared/combo-limits-utils';

interface CategoryEditRow extends ICategoryLimitRow {
  limit_input: string;
  validation_error: string | null;
}

interface PendingCategoryChange {
  limit_enabled: boolean;
  limit_count: number | null;
  limit_input: string;
  validation_error: string | null;
}

@Component({
  selector: 'app-b-category-limits',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    CheckboxModule,
    ConfirmDialogModule,
    DropdownModule,
    InputSwitchModule,
    InputTextModule,
    TableModule,
    TagModule,
    ToastModule,
    TooltipModule,
    LoadingDataBannerComponent,
    NoDataFoundBannerComponent,
    ComboLimitsHeaderComponent,
  ],
  templateUrl: './b-category-limits.component.html',
  styleUrl: './b-category-limits.component.scss',
  providers: [MessageService, ConfirmationService],
})
export class BCategoryLimitsComponent implements OnInit {
  private readonly comboService = inject(ComboService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly ngxSpinnerService = inject(NgxSpinnerService);
  private readonly destroyRef = inject(DestroyRef);

  comboId = '';
  combo: IComboSummary | null = null;

  rows: CategoryEditRow[] = [];
  totalRecords = 0;

  isInitialLoading = true;
  isTableLoading = false;
  isSaving = false;
  loadError: string | null = null;

  // Query state
  searchTerm = '';
  selectedFilter: CategoryLimitFilter = 'all';
  sortBy: CategoryLimitSortBy = 'category_id';
  sortDir: SortDirection = 'asc';
  currentPage = 1;
  rowsPerPage = 10;
  tableFirst = 0;
  paginationOptions: number[] = [10];

  // Optional bulk apply flag
  applyToType = false;

  // Unsaved edits preserved across pagination / filtering / sorting
  private readonly originalSnapshots = new Map<
    number,
    { limit_enabled: boolean; limit_count: number | null }
  >();
  private readonly pendingChanges = new Map<number, PendingCategoryChange>();

  private readonly searchInput$ = new Subject<string>();
  private readonly loadTrigger$ = new Subject<void>();

  filterOptions: { label: string; value: CategoryLimitFilter }[] = [
    { label: 'All Categories', value: 'all' },
    { label: 'Limit Enabled', value: 'enabled' },
    { label: 'Unlimited (OFF)', value: 'unlimited' },
    { label: 'Excluded (0)', value: 'excluded' },
    { label: 'Limited (>= 1)', value: 'limited' },
    { label: 'Grouped (Read-only)', value: 'grouped' },
  ];

  ngOnInit(): void {
    this.setupReactiveStreams();

    this.route.paramMap
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((params) => {
        const nextId = params.get('id') ?? '';
        if (!nextId) {
          this.router.navigate(['/dashboard/offers/combos']);
          return;
        }
        this.comboId = nextId;
        this.resetStateForCombo();
        this.fetchComboFallback();
        this.loadTrigger$.next();
      });
  }

  private resetStateForCombo(): void {
    this.combo = null;
    this.rows = [];
    this.totalRecords = 0;
    this.currentPage = 1;
    this.rowsPerPage = 10;
    this.tableFirst = 0;
    this.paginationOptions = [10];
    this.searchTerm = '';
    this.selectedFilter = 'all';
    this.sortBy = 'category_id';
    this.sortDir = 'asc';
    this.applyToType = false;
    this.originalSnapshots.clear();
    this.pendingChanges.clear();
    this.isInitialLoading = true;
    this.loadError = null;
  }

  private setupReactiveStreams(): void {
    this.searchInput$
      .pipe(
        debounceTime(350),
        distinctUntilChanged(),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((value) => {
        this.searchTerm = value.trim();
        this.currentPage = 1;
        this.tableFirst = 0;
        this.loadTrigger$.next();
      });

    this.loadTrigger$
      .pipe(
        tap(() => {
          this.isTableLoading = true;
          this.loadError = null;
        }),
        switchMap(() =>
          this.comboService
            .getCategoryLimits(this.comboId, this.buildQueryParams())
            .pipe(
              catchError((err) => {
                this.loadError = extractApiErrorMessage(
                  err,
                  'Failed to load category limits. Please try again.'
                );
                this.isInitialLoading = false;
                this.isTableLoading = false;
                this.messageService.add({
                  severity: 'error',
                  summary: 'Error',
                  detail: this.loadError,
                });
                return EMPTY;
              })
            )
        ),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((response) => {
        this.isInitialLoading = false;
        this.isTableLoading = false;
        this.loadError = null;

        if (response.combo) {
          this.combo = { ...(this.combo ?? {}), ...response.combo };
        }

        const rawRows =
          response.categories ?? response.limits ?? response.data ?? [];
        this.totalRecords =
          response.pagination?.total ?? response.total ?? rawRows.length;

        const apiPerPage = Number(response.pagination?.per_page);
        if (Number.isFinite(apiPerPage) && apiPerPage > 0) {
          this.rowsPerPage =
            this.totalRecords > 0
              ? Math.min(apiPerPage, this.totalRecords)
              : apiPerPage;
        }
        this.updatePaginationOptions();

        this.rows = rawRows.map((row) => this.hydrateRow(row));
      });
  }

  private fetchComboFallback(): void {
    this.comboService
      .getComboOfferById(this.comboId)
      .pipe(
        catchError(() => EMPTY),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((res) => {
        if (res?.combo) {
          this.combo = {
            id: res.combo.id,
            en_name: res.combo.en_name,
            ar_name: res.combo.ar_name,
            pieces: res.combo.pieces,
            prices: res.combo.prices,
            status: res.combo.status,
            type: res.combo.type,
          };
        }
      });
  }

  private updatePaginationOptions(): void {
    if (this.totalRecords <= 0) {
      this.paginationOptions = [this.rowsPerPage > 0 ? this.rowsPerPage : 10];
      return;
    }

    const baseOptions = [10, 50, 100];
    const optionsSet = new Set<number>(
      baseOptions.filter((opt) => opt < this.totalRecords)
    );

    if (this.rowsPerPage > 0 && this.rowsPerPage < this.totalRecords) {
      optionsSet.add(this.rowsPerPage);
    }

    const sortedOptions = Array.from(optionsSet).sort((a, b) => a - b);
    sortedOptions.push(this.totalRecords);
    this.paginationOptions = sortedOptions;
  }

  private buildQueryParams(): ICategoryLimitQueryParams {
    return {
      search: this.searchTerm || undefined,
      filter: this.selectedFilter,
      sort_by: this.sortBy,
      sort_dir: this.sortDir,
      page: this.currentPage,
      per_page: this.rowsPerPage,
    };
  }

  private hydrateRow(row: ICategoryLimitRow): CategoryEditRow {
    const normalizedEnabled = Boolean(row.limit_enabled);
    const normalizedCount =
      normalizedEnabled && row.limit_count !== null && row.limit_count !== undefined
        ? Number(row.limit_count)
        : normalizedEnabled
        ? 0
        : null;

    if (!this.originalSnapshots.has(row.category_id)) {
      this.originalSnapshots.set(row.category_id, {
        limit_enabled: normalizedEnabled,
        limit_count: normalizedCount,
      });
    }

    const pending = this.pendingChanges.get(row.category_id);
    if (pending && !row.is_grouped && !row.read_only) {
      return {
        ...row,
        limit_enabled: pending.limit_enabled,
        limit_count: pending.limit_count,
        is_excluded: pending.limit_enabled && pending.limit_count === 0,
        limit_input: pending.limit_input,
        validation_error: pending.validation_error,
      };
    }

    return {
      ...row,
      limit_enabled: normalizedEnabled,
      limit_count: normalizedCount,
      is_excluded: normalizedEnabled && normalizedCount === 0,
      limit_input: normalizedEnabled && normalizedCount !== null ? String(normalizedCount) : '',
      validation_error: null,
    };
  }

  onSearchInput(event: Event): void {
    const value = (event.target as HTMLInputElement).value ?? '';
    this.searchInput$.next(value);
  }

  onFilterChange(): void {
    this.currentPage = 1;
    this.tableFirst = 0;
    this.loadTrigger$.next();
  }

  onLazyLoad(event: TableLazyLoadEvent): void {
    const rows = event.rows ?? this.rowsPerPage;
    const first = event.first ?? 0;
    const nextPage = Math.floor(first / rows) + 1;

    const allowedSortFields: CategoryLimitSortBy[] = [
      'category_id',
      'en_name',
      'ar_name',
      'limit_count',
      'category_state',
      'limit_enabled',
    ];
    const nextSortBy =
      typeof event.sortField === 'string' &&
      allowedSortFields.includes(event.sortField as CategoryLimitSortBy)
        ? (event.sortField as CategoryLimitSortBy)
        : this.sortBy;
    const nextSortDir: SortDirection = event.sortOrder === -1 ? 'desc' : 'asc';

    const changed =
      nextPage !== this.currentPage ||
      rows !== this.rowsPerPage ||
      nextSortBy !== this.sortBy ||
      nextSortDir !== this.sortDir;

    this.tableFirst = first;
    this.currentPage = nextPage;
    this.rowsPerPage = rows;
    this.sortBy = nextSortBy;
    this.sortDir = nextSortDir;

    if (changed) {
      this.loadTrigger$.next();
    }
  }

  retryLoad(): void {
    this.loadTrigger$.next();
  }

  isRowReadOnly(row: CategoryEditRow): boolean {
    return Boolean(row.is_grouped || row.read_only);
  }

  onToggleLimit(row: CategoryEditRow, enabled: boolean): void {
    if (this.isRowReadOnly(row)) {
      return;
    }

    row.limit_enabled = enabled;
    if (enabled) {
      // Business rule: toggling ON defaults limit_count to 1 (minimum allowed)
      row.limit_count = 1;
      row.limit_input = '1';
      row.is_excluded = false;
      row.validation_error = null;
    } else {
      // Business rule: toggling OFF disables input and resets to Unlimited
      row.limit_count = null;
      row.limit_input = '';
      row.is_excluded = false;
      row.validation_error = null;
    }

    this.syncRowPendingState(row);
  }

  onLimitKeyDown(event: KeyboardEvent): void {
    handlePositiveIntKeyDown(event);
  }

  onLimitInput(event: Event, row: CategoryEditRow): void {
    const input = event.target as HTMLInputElement;
    const sanitized = sanitizePositiveIntInput(input.value);
    if (input.value !== sanitized) {
      input.value = sanitized;
    }
    this.onLimitInputChange(row, sanitized);
  }

  onLimitInputChange(row: CategoryEditRow, rawValue: string): void {
    if (this.isRowReadOnly(row) || !row.limit_enabled) {
      return;
    }

    const sanitized = sanitizePositiveIntInput(rawValue);
    row.limit_input = sanitized;
    const parsed = parseStrictPositiveInt(sanitized);

    if (parsed === null) {
      row.limit_count = null;
      row.is_excluded = false;
      row.validation_error = LIMIT_GREATER_THAN_ZERO_ERROR;
    } else {
      row.limit_count = parsed;
      row.is_excluded = false;
      row.validation_error = null;
    }

    this.syncRowPendingState(row);
  }

  private syncRowPendingState(row: CategoryEditRow): void {
    const original = this.originalSnapshots.get(row.category_id);
    const matchesOriginal =
      original !== undefined &&
      !row.validation_error &&
      original.limit_enabled === row.limit_enabled &&
      original.limit_count === row.limit_count;

    if (matchesOriginal) {
      this.pendingChanges.delete(row.category_id);
    } else {
      this.pendingChanges.set(row.category_id, {
        limit_enabled: row.limit_enabled,
        limit_count: row.limit_count,
        limit_input: row.limit_input,
        validation_error: row.validation_error,
      });
    }
  }

  isRowModified(categoryId: number): boolean {
    return this.pendingChanges.has(categoryId);
  }

  get pendingChangesCount(): number {
    return this.pendingChanges.size;
  }

  get hasInvalidPendingRows(): boolean {
    for (const change of this.pendingChanges.values()) {
      if (change.validation_error) {
        return true;
      }
      if (change.limit_enabled && change.limit_count === null) {
        return true;
      }
    }
    return false;
  }

  get applyToTypeLabel(): string {
    return `Apply to all ${formatComboTypeLabel(this.combo?.type)} combos`;
  }

  discardChanges(): void {
    this.pendingChanges.clear();
    this.rows = this.rows.map((row) => {
      const original = this.originalSnapshots.get(row.category_id);
      if (!original || this.isRowReadOnly(row)) {
        return row;
      }
      return {
        ...row,
        limit_enabled: original.limit_enabled,
        limit_count: original.limit_count,
        is_excluded: original.limit_enabled && original.limit_count === 0,
        limit_input:
          original.limit_enabled && original.limit_count !== null
            ? String(original.limit_count)
            : '',
        validation_error: null,
      };
    });
  }

  saveChanges(): void {
    if (this.isSaving) {
      return;
    }

    if (this.hasInvalidPendingRows) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Please fix invalid category limit values before saving.',
      });
      return;
    }

    const limits: ICategoryLimitSyncItem[] = [];

    if (this.pendingChanges.size > 0) {
      for (const [categoryId, change] of this.pendingChanges.entries()) {
        limits.push({
          category_id: categoryId,
          limit_enabled: change.limit_enabled,
          limit_count: change.limit_enabled ? change.limit_count : null,
        });
      }
    } else if (this.applyToType) {
      // Allow re-applying current editable page settings across combo type
      for (const row of this.rows) {
        if (!this.isRowReadOnly(row)) {
          limits.push({
            category_id: row.category_id,
            limit_enabled: row.limit_enabled,
            limit_count: row.limit_enabled ? row.limit_count : null,
          });
        }
      }
    }

    if (limits.length === 0) {
      this.messageService.add({
        severity: 'info',
        summary: 'No Changes',
        detail: 'There are no modified category limits to save.',
      });
      return;
    }

    this.isSaving = true;
    this.ngxSpinnerService.show('actionsLoader');

    this.comboService
      .syncCategoryLimits(this.comboId, {
        apply_to_type: this.applyToType ? normalizeComboType(this.combo?.type) : null,
        limits,
      })
      .pipe(
        finalize(() => {
          this.isSaving = false;
          timer(150).subscribe(() => this.ngxSpinnerService.hide('actionsLoader'));
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (res) => {
          this.pendingChanges.clear();
          this.originalSnapshots.clear();
          this.messageService.add({
            severity: 'success',
            summary: 'Saved',
            detail: res?.message || 'Category limits saved successfully.',
          });
          this.loadTrigger$.next();
        },
        error: (err) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Save Failed',
            detail: extractApiErrorMessage(err, 'Failed to save category limits.'),
          });
        },
      });
  }

  handleNavigateRequest(url: string): void {
    if (this.pendingChanges.size === 0) {
      this.router.navigateByUrl(url);
      return;
    }

    this.confirmationService.confirm({
      header: 'Unsaved Changes',
      message: `You have ${this.pendingChanges.size} unsaved category limit change(s). Leave without saving?`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Leave',
      rejectLabel: 'Stay',
      acceptButtonStyleClass: 'p-button-danger mx-2',
      accept: () => {
        this.pendingChanges.clear();
        this.router.navigateByUrl(url);
      },
    });
  }

  openGroupLimits(): void {
    this.handleNavigateRequest(`/dashboard/offers/combos/${this.comboId}/group-limits`);
  }

  trackByCategoryId(_index: number, row: CategoryEditRow): number {
    return row.category_id;
  }
}
