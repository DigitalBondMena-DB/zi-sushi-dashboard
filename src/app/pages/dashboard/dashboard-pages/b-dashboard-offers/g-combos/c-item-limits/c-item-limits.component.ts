import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, DestroyRef, inject, OnInit } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { NgxSpinnerService } from 'ngx-spinner';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { CheckboxModule } from 'primeng/checkbox';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DialogModule } from 'primeng/dialog';
import { DropdownModule } from 'primeng/dropdown';
import { InputSwitchModule } from 'primeng/inputswitch';
import { InputTextModule } from 'primeng/inputtext';
import { MultiSelectModule } from 'primeng/multiselect';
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
  IComboSummary,
  IItemLimitQueryParams,
  IItemLimitRow,
  IItemLimitSyncItem,
  ItemLimitFilter,
  ItemLimitSortBy,
  SortDirection,
} from '../../../../../../core/Interfaces/b-combo/IDynamicComboLimits';
import { ComboService } from '../../../../../../core/services/b-combo/combo.service';
import { CategoriesService } from '../../../../../../core/services/h-category/categories.service';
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

interface ItemEditRow extends IItemLimitRow {
  display_pieces: string[];
  limit_input: string;
  validation_error: string | null;
}

interface PendingItemChange {
  limit_enabled: boolean;
  limit_count: number | null;
  limit_input: string;
  validation_error: string | null;
}

interface ProductSelectOption {
  id: number;
  en_food_name: string;
  ar_food_name: string;
  category_name: string;
  searchLabel: string;
}

interface CategoryFilterOption {
  label: string;
  value: number;
}

@Component({
  selector: 'app-c-item-limits',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    ButtonModule,
    CheckboxModule,
    ConfirmDialogModule,
    DialogModule,
    DropdownModule,
    InputSwitchModule,
    InputTextModule,
    MultiSelectModule,
    TableModule,
    TagModule,
    ToastModule,
    TooltipModule,
    LoadingDataBannerComponent,
    NoDataFoundBannerComponent,
    ComboLimitsHeaderComponent,
  ],
  templateUrl: './c-item-limits.component.html',
  styleUrl: './c-item-limits.component.scss',
  providers: [MessageService, ConfirmationService],
})
export class CItemLimitsComponent implements OnInit {
  private readonly comboService = inject(ComboService);
  private readonly categoriesService = inject(CategoriesService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly ngxSpinnerService = inject(NgxSpinnerService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);

  comboId = '';
  combo: IComboSummary | null = null;

  rows: ItemEditRow[] = [];
  totalRecords = 0;

  isInitialLoading = true;
  isTableLoading = false;
  isSaving = false;
  loadError: string | null = null;

  // Query state
  searchTerm = '';
  selectedCategoryId: number | null = null;
  selectedFilter: ItemLimitFilter = 'all';
  sortBy: ItemLimitSortBy = 'product_id';
  sortDir: SortDirection = 'asc';
  currentPage = 1;
  rowsPerPage = 10;
  tableFirst = 0;
  paginationOptions: number[] = [10];

  // Bulk apply checkbox
  applyToType = false;

  // Filter options
  categoryOptions: CategoryFilterOption[] = [];
  filterOptions: { label: string; value: ItemLimitFilter }[] = [
    { label: 'All Items', value: 'all' },
    { label: 'Limit Enabled', value: 'enabled' },
    { label: 'Unlimited (OFF)', value: 'unlimited' },
    { label: 'Excluded (0)', value: 'excluded' },
    { label: 'Limited (>= 1)', value: 'limited' },
  ];

  // Add New Items Popup state
  isAddPopupVisible = false;
  isProductsLoading = false;
  productsLoadError: string | null = null;
  allProductOptions: ProductSelectOption[] = [];
  selectedProductIds: number[] = [];
  popupLimitInput = '1';
  popupApplyToType = false;
  popupError: string | null = null;
  isSubmittingPopup = false;

  // Dirty tracking across pages
  private readonly originalSnapshots = new Map<
    number,
    { limit_enabled: boolean; limit_count: number | null }
  >();
  private readonly pendingChanges = new Map<number, PendingItemChange>();

  private readonly searchInput$ = new Subject<string>();
  private readonly loadTrigger$ = new Subject<void>();

  ngOnInit(): void {
    this.setupReactiveStreams();
    this.loadCategoriesForFilter();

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
    this.selectedCategoryId = null;
    this.selectedFilter = 'all';
    this.sortBy = 'product_id';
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
            .getItemLimits(this.comboId, this.buildQueryParams())
            .pipe(
              catchError((err) => {
                this.loadError = extractApiErrorMessage(
                  err,
                  'Failed to load item limits. Please try again.'
                );
                this.isInitialLoading = false;
                this.isTableLoading = false;
                this.messageService.add({
                  severity: 'error',
                  summary: 'Error',
                  detail: this.loadError,
                });
                this.cdr.markForCheck();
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
          response.items ?? response.products ?? response.limits ?? response.data ?? [];
        const apiTotal = Number(response.pagination?.total ?? response.total);
        this.totalRecords =
          Number.isFinite(apiTotal) && apiTotal >= 0
            ? Math.floor(apiTotal)
            : rawRows.length;

        const apiCurrentPage = Number(response.pagination?.current_page);
        if (Number.isFinite(apiCurrentPage) && apiCurrentPage >= 1) {
          this.currentPage = Math.floor(apiCurrentPage);
        }

        this.updatePaginationOptions();

        this.rows = rawRows.map((row) => this.hydrateRow(row));
        this.cdr.markForCheck();
      });
  }

  private updatePaginationOptions(): void {
    if (this.totalRecords <= 0) {
      this.rowsPerPage = 10;
      this.currentPage = 1;
      this.tableFirst = 0;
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
    this.tableFirst = (this.currentPage - 1) * this.rowsPerPage;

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

  private loadCategoriesForFilter(): void {
    this.categoriesService
      .getAllCategories(1, 500)
      .pipe(
        catchError(() => EMPTY),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe((res) => {
        const categories = res?.categories?.data ?? [];
        this.categoryOptions = categories.map((cat) => ({
          label: cat.ar_name ? `${cat.en_name} (${cat.ar_name})` : cat.en_name,
          value: cat.id,
        }));
      });
  }

  private buildQueryParams(): IItemLimitQueryParams {
    return {
      search: this.searchTerm || undefined,
      category_id: this.selectedCategoryId ?? undefined,
      filter: this.selectedFilter,
      sort_by: this.sortBy,
      sort_dir: this.sortDir,
      page: this.currentPage,
      per_page: this.rowsPerPage,
    };
  }

  private formatPiecesArray(pieces: unknown): string[] {
    if (!Array.isArray(pieces) || pieces.length === 0) {
      return [];
    }

    return pieces
      .map((entry) => {
        if (typeof entry === 'number' || typeof entry === 'string') {
          return String(entry);
        }
        if (entry && typeof entry === 'object') {
          const obj = entry as Record<string, unknown>;
          const val = obj['pieces'] ?? obj['piece'] ?? obj['count'] ?? obj['number_of_pieces'];
          if (val !== undefined && val !== null) {
            return String(val);
          }
        }
        return null;
      })
      .filter((val): val is string => val !== null && val.trim().length > 0);
  }

  private hydrateRow(row: IItemLimitRow): ItemEditRow {
    const normalizedEnabled = Boolean(row.limit_enabled);
    const normalizedCount =
      normalizedEnabled && row.limit_count !== null && row.limit_count !== undefined
        ? Number(row.limit_count)
        : normalizedEnabled
        ? 0
        : null;

    if (!this.originalSnapshots.has(row.product_id)) {
      this.originalSnapshots.set(row.product_id, {
        limit_enabled: normalizedEnabled,
        limit_count: normalizedCount,
      });
    }

    const displayPieces = this.formatPiecesArray(row.pieces);
    const pending = this.pendingChanges.get(row.product_id);

    if (pending) {
      return {
        ...row,
        display_pieces: displayPieces,
        limit_enabled: pending.limit_enabled,
        limit_count: pending.limit_count,
        is_excluded: pending.limit_enabled && pending.limit_count === 0,
        limit_input: pending.limit_input,
        validation_error: pending.validation_error,
      };
    }

    return {
      ...row,
      display_pieces: displayPieces,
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
    this.rowsPerPage = 10;
    this.tableFirst = 0;
    this.paginationOptions = [10];
    this.loadTrigger$.next();
  }

  onLazyLoad(event: TableLazyLoadEvent): void {
    const rows = event.rows ?? this.rowsPerPage;
    const first = event.first ?? 0;
    const nextPage = Math.floor(first / rows) + 1;

    const allowedSortFields: ItemLimitSortBy[] = [
      'product_id',
      'en_food_name',
      'ar_food_name',
      'category_en_name',
      'limit_count',
      'limit_enabled',
    ];
    const nextSortBy =
      typeof event.sortField === 'string' &&
      allowedSortFields.includes(event.sortField as ItemLimitSortBy)
        ? (event.sortField as ItemLimitSortBy)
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

  onToggleLimit(row: ItemEditRow, enabled: boolean): void {
    row.limit_enabled = enabled;
    if (enabled) {
      // Business rule: toggling ON defaults limit_count to 1 (minimum allowed)
      row.limit_count = 1;
      row.limit_input = '1';
      row.is_excluded = false;
      row.validation_error = null;
    } else {
      // Business rule: toggling OFF disables input and clears per-item override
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

  onLimitInput(event: Event, row: ItemEditRow): void {
    const input = event.target as HTMLInputElement;
    const sanitized = sanitizePositiveIntInput(input.value);
    if (input.value !== sanitized) {
      input.value = sanitized;
    }
    this.onLimitInputChange(row, sanitized);
  }

  onLimitInputChange(row: ItemEditRow, rawValue: string): void {
    if (!row.limit_enabled) {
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

  onPopupLimitInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    const sanitized = sanitizePositiveIntInput(input.value);
    if (input.value !== sanitized) {
      input.value = sanitized;
    }
    this.popupLimitInput = sanitized;
    this.popupError = null;
  }

  private syncRowPendingState(row: ItemEditRow): void {
    const original = this.originalSnapshots.get(row.product_id);
    const matchesOriginal =
      original !== undefined &&
      !row.validation_error &&
      original.limit_enabled === row.limit_enabled &&
      original.limit_count === row.limit_count;

    if (matchesOriginal) {
      this.pendingChanges.delete(row.product_id);
    } else {
      this.pendingChanges.set(row.product_id, {
        limit_enabled: row.limit_enabled,
        limit_count: row.limit_count,
        limit_input: row.limit_input,
        validation_error: row.validation_error,
      });
    }
  }

  isRowModified(productId: number): boolean {
    return this.pendingChanges.has(productId);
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
      const original = this.originalSnapshots.get(row.product_id);
      if (!original) {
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
        detail: 'Please fix invalid item limit values before saving.',
      });
      return;
    }

    const limits: IItemLimitSyncItem[] = [];

    if (this.pendingChanges.size > 0) {
      for (const [productId, change] of this.pendingChanges.entries()) {
        limits.push({
          product_id: productId,
          limit_enabled: change.limit_enabled,
          limit_count: change.limit_enabled ? change.limit_count : null,
        });
      }
    } else if (this.applyToType) {
      for (const row of this.rows) {
        limits.push({
          product_id: row.product_id,
          limit_enabled: row.limit_enabled,
          limit_count: row.limit_enabled ? row.limit_count : null,
        });
      }
    }

    if (limits.length === 0) {
      this.messageService.add({
        severity: 'info',
        summary: 'No Changes',
        detail: 'There are no modified item limits to save.',
      });
      return;
    }

    this.isSaving = true;
    this.ngxSpinnerService.show('actionsLoader');

    this.comboService
      .syncItemLimits(this.comboId, {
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
            detail: res?.message || 'Item limits saved successfully.',
          });
          this.loadTrigger$.next();
        },
        error: (err) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Save Failed',
            detail: extractApiErrorMessage(err, 'Failed to save item limits.'),
          });
        },
      });
  }

  // ---------- Add New Items Popup ----------

  openAddItemsPopup(): void {
    this.selectedProductIds = [];
    this.popupLimitInput = '1';
    this.popupApplyToType = this.applyToType;
    this.popupError = null;
    this.isAddPopupVisible = true;

    if (this.allProductOptions.length === 0 && !this.isProductsLoading) {
      this.loadAllProductsForPopup();
    }
  }

  loadAllProductsForPopup(): void {
    this.isProductsLoading = true;
    this.productsLoadError = null;

    this.comboService
      .getItemLimits(this.comboId, { page: 1, per_page: 1000 })
      .pipe(
        finalize(() => {
          this.isProductsLoading = false;
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (res) => {
          const rawItems =
            res?.items ?? res?.products ?? res?.limits ?? res?.data ?? [];
          const items = Array.isArray(rawItems) ? rawItems : [];

          this.allProductOptions = items.map((item) => {
            const catName = item.category_en_name ?? '';
            return {
              id: item.product_id,
              en_food_name: item.en_food_name ?? `Product #${item.product_id}`,
              ar_food_name: item.ar_food_name ?? '',
              category_name: catName,
              searchLabel: `${item.en_food_name ?? ''} ${item.ar_food_name ?? ''} ${catName} ${item.product_id}`.trim(),
            };
          });
        },
        error: (err) => {
          this.productsLoadError = extractApiErrorMessage(
            err,
            'Failed to load items list. Please retry.'
          );
        },
      });
  }

  closeAddItemsPopup(): void {
    if (this.isSubmittingPopup) {
      return;
    }
    this.isAddPopupVisible = false;
    this.popupError = null;
  }

  submitAddItems(): void {
    if (this.isSubmittingPopup) {
      return;
    }

    this.popupError = null;

    if (!this.selectedProductIds || this.selectedProductIds.length === 0) {
      this.popupError = 'Please select at least one item.';
      return;
    }

    const parsedLimit = parseStrictPositiveInt(this.popupLimitInput);
    if (parsedLimit === null) {
      this.popupError = LIMIT_GREATER_THAN_ZERO_ERROR;
      return;
    }

    this.isSubmittingPopup = true;
    this.ngxSpinnerService.show('actionsLoader');

    this.comboService
      .addItemLimits(this.comboId, {
        apply_to_type: this.popupApplyToType ? normalizeComboType(this.combo?.type) : null,
        product_ids: [...this.selectedProductIds],
        limit_count: parsedLimit,
      })
      .pipe(
        finalize(() => {
          this.isSubmittingPopup = false;
          timer(150).subscribe(() => this.ngxSpinnerService.hide('actionsLoader'));
        }),
        takeUntilDestroyed(this.destroyRef)
      )
      .subscribe({
        next: (res) => {
          // Clear any stale pending edits for newly added items
          for (const productId of this.selectedProductIds) {
            this.pendingChanges.delete(productId);
            this.originalSnapshots.delete(productId);
          }

          this.isAddPopupVisible = false;
          this.messageService.add({
            severity: 'success',
            summary: 'Added',
            detail:
              res?.message ||
              `Applied limit (${parsedLimit}) individually to ${this.selectedProductIds.length} item(s).`,
          });
          this.loadTrigger$.next();
        },
        error: (err) => {
          this.popupError = extractApiErrorMessage(
            err,
            'Failed to add item limits. Please try again.'
          );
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
      message: `You have ${this.pendingChanges.size} unsaved item limit change(s). Leave without saving?`,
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

  trackByProductId(_index: number, row: ItemEditRow): number {
    return row.product_id;
  }
}
