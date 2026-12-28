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
  GroupLimitFilter,
  GroupLimitSortBy,
  IComboSummary,
  IGroupCategoryOption,
  IGroupLimitQueryParams,
  IGroupLimitRow,
  IGroupLimitSyncItem,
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

interface NormalizedCategoryOption {
  category_id: number;
  en_name: string;
  ar_name: string;
  searchLabel: string;
}

interface GroupEditRow extends IGroupLimitRow {
  limit_input: string;
  validation_error: string | null;
}

interface PendingGroupChange {
  limit_count: number;
  limit_input: string;
  status: boolean;
  category_ids: number[];
  categories: IGroupCategoryOption[];
  validation_error: string | null;
}

@Component({
  selector: 'app-d-group-limits',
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
  templateUrl: './d-group-limits.component.html',
  styleUrl: './d-group-limits.component.scss',
  providers: [MessageService, ConfirmationService],
})
export class DGroupLimitsComponent implements OnInit {
  private readonly comboService = inject(ComboService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);
  private readonly messageService = inject(MessageService);
  private readonly confirmationService = inject(ConfirmationService);
  private readonly ngxSpinnerService = inject(NgxSpinnerService);
  private readonly destroyRef = inject(DestroyRef);

  comboId = '';
  combo: IComboSummary | null = null;

  rows: GroupEditRow[] = [];
  availableCategories: NormalizedCategoryOption[] = [];
  private readonly categoryDirectory = new Map<number, NormalizedCategoryOption>();
  totalRecords = 0;

  isInitialLoading = true;
  isTableLoading = false;
  isSaving = false;
  loadError: string | null = null;

  // Query state (newest first by default: latest_id desc)
  searchTerm = '';
  selectedFilter: GroupLimitFilter = 'all';
  sortBy: GroupLimitSortBy = 'latest_id';
  sortDir: SortDirection = 'desc';
  currentPage = 1;
  rowsPerPage = 10;
  tableFirst = 0;

  // Bulk apply checkbox
  applyToType = false;

  filterOptions: { label: string; value: GroupLimitFilter }[] = [
    { label: 'All Groups', value: 'all' },
    { label: 'Active', value: 'active' },
    { label: 'Inactive', value: 'inactive' },
  ];

  // Add New Group Popup state
  isAddPopupVisible = false;
  popupCategoryIds: number[] = [];
  popupLimitInput = '1';
  popupApplyToType = false;
  popupError: string | null = null;
  isSubmittingPopup = false;

  // Edit Categories Dialog for an existing group row (preserves 1:many rule cleanly)
  isEditCategoriesDialogVisible = false;
  editingCategoriesGroupName = '';
  editingCategoriesOptions: NormalizedCategoryOption[] = [];
  editingCategoriesSelectedIds: number[] = [];
  editingCategoriesError: string | null = null;

  // Track status changes sent in the latest save so we can warn if the backend ignores them
  private lastSavedStatuses: Map<string, boolean> | null = null;

  // Dirty tracking across pages
  private readonly originalSnapshots = new Map<
    string,
    { limit_count: number; status: boolean; category_ids: number[] }
  >();
  private readonly pendingChanges = new Map<string, PendingGroupChange>();
  // Category IDs selected in unsaved edits; hidden from other groups & Add Group until saved/discarded
  pendingAssignedCategoryIds: number[] = [];

  private readonly searchInput$ = new Subject<string>();
  private readonly loadTrigger$ = new Subject<void>();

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
    this.availableCategories = [];
    this.categoryDirectory.clear();
    this.totalRecords = 0;
    this.currentPage = 1;
    this.tableFirst = 0;
    this.searchTerm = '';
    this.selectedFilter = 'all';
    this.sortBy = 'latest_id';
    this.sortDir = 'desc';
    this.applyToType = false;
    this.originalSnapshots.clear();
    this.pendingChanges.clear();
    this.pendingAssignedCategoryIds = [];
    this.lastSavedStatuses = null;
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
            .getGroupLimits(this.comboId, this.buildQueryParams())
            .pipe(
              catchError((err) => {
                this.loadError = extractApiErrorMessage(
                  err,
                  'Failed to load group limits. Please try again.'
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

        const rawAvailable = response.available_categories ?? [];
        this.availableCategories = rawAvailable
          .map((cat) => this.normalizeCategory(cat))
          .filter((cat): cat is NormalizedCategoryOption => cat !== null);

        for (const cat of this.availableCategories) {
          this.categoryDirectory.set(cat.category_id, cat);
        }

        const rawGroups = response.groups ?? response.data ?? [];
        this.totalRecords =
          response.pagination?.total ?? response.total ?? rawGroups.length;

        if (this.totalRecords > 0 && this.rowsPerPage > this.totalRecords) {
          this.rowsPerPage = this.totalRecords;
          this.currentPage = 1;
          this.tableFirst = 0;
        }

        this.rows = rawGroups.map((group) => this.hydrateGroupRow(group));

        if (this.lastSavedStatuses) {
          const revertedGroups: string[] = [];
          for (const row of this.rows) {
            const expectedStatus = this.lastSavedStatuses.get(row.limit_group);
            if (expectedStatus !== undefined && row.status !== expectedStatus) {
              revertedGroups.push(
                `"${row.limit_group}" (expected ${expectedStatus ? 'Active' : 'Inactive'}, got ${row.status ? 'Active' : 'Inactive'})`
              );
            }
          }
          this.lastSavedStatuses = null;

          if (revertedGroups.length > 0) {
            this.messageService.add({
              severity: 'warn',
              summary: 'Status Not Saved by Server',
              detail: `The server did not persist the status change for ${revertedGroups.join(', ')}.`,
              life: 7000,
            });
          }
        }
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

  private normalizeCategory(cat: IGroupCategoryOption): NormalizedCategoryOption | null {
    const id = Number(cat.category_id ?? cat.id);
    if (!Number.isFinite(id) || id <= 0) {
      return null;
    }
    const en = cat.en_name ?? `Category #${id}`;
    const ar = cat.ar_name ?? '';
    return {
      category_id: id,
      en_name: en,
      ar_name: ar,
      searchLabel: `${en} ${ar} ${id}`.trim(),
    };
  }

  private buildQueryParams(): IGroupLimitQueryParams {
    return {
      search: this.searchTerm || undefined,
      filter: this.selectedFilter,
      sort_by: this.sortBy,
      sort_dir: this.sortDir,
      page: this.currentPage,
      per_page: this.rowsPerPage,
    };
  }

  private hydrateGroupRow(group: IGroupLimitRow): GroupEditRow {
    const normalizedCategories = (group.categories ?? [])
      .map((cat) => this.normalizeCategory(cat))
      .filter((cat): cat is NormalizedCategoryOption => cat !== null);

    for (const cat of normalizedCategories) {
      this.categoryDirectory.set(cat.category_id, cat);
    }

    const categoryIds =
      Array.isArray(group.category_ids) && group.category_ids.length > 0
        ? group.category_ids.map(Number)
        : normalizedCategories.map((c) => c.category_id);

    const status = Boolean(group.status);
    const limitCount = Number(group.limit_count) >= 1 ? Number(group.limit_count) : 1;

    if (!this.originalSnapshots.has(group.limit_group)) {
      this.originalSnapshots.set(group.limit_group, {
        limit_count: limitCount,
        status,
        category_ids: [...categoryIds].sort((a, b) => a - b),
      });
    }

    const pending = this.pendingChanges.get(group.limit_group);
    if (pending) {
      return {
        ...group,
        status: pending.status,
        limit_count: pending.limit_count,
        limit_input: pending.limit_input,
        category_ids: [...pending.category_ids],
        categories: [...pending.categories],
        validation_error: pending.validation_error,
      };
    }

    return {
      ...group,
      status,
      limit_count: limitCount,
      limit_input: String(limitCount),
      category_ids: categoryIds,
      categories: normalizedCategories,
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

    const allowedSortFields: GroupLimitSortBy[] = [
      'latest_id',
      'limit_group',
      'limit_count',
      'status',
    ];
    const nextSortBy =
      typeof event.sortField === 'string' &&
      allowedSortFields.includes(event.sortField as GroupLimitSortBy)
        ? (event.sortField as GroupLimitSortBy)
        : this.sortBy;
    const nextSortDir: SortDirection = event.sortOrder === 1 ? 'asc' : 'desc';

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

  onToggleStatus(row: GroupEditRow, active: boolean): void {
    row.status = active;
    if (active) {
      const parsed = parseStrictPositiveInt(row.limit_input);
      if (parsed === null) {
        row.limit_count = 1;
        row.limit_input = '1';
      } else {
        row.limit_count = parsed;
      }
      row.validation_error = null;
    } else {
      row.validation_error = null;
    }

    this.syncRowPendingState(row);
  }

  onLimitKeyDown(event: KeyboardEvent): void {
    handlePositiveIntKeyDown(event);
  }

  onLimitInput(event: Event, row: GroupEditRow): void {
    const input = event.target as HTMLInputElement;
    const sanitized = sanitizePositiveIntInput(input.value);
    if (input.value !== sanitized) {
      input.value = sanitized;
    }
    this.onLimitInputChange(row, sanitized);
  }

  onLimitInputChange(row: GroupEditRow, rawValue: string): void {
    if (!row.status) {
      return;
    }

    const sanitized = sanitizePositiveIntInput(rawValue);
    row.limit_input = sanitized;
    const parsed = parseStrictPositiveInt(sanitized);

    if (parsed === null) {
      row.validation_error = LIMIT_GREATER_THAN_ZERO_ERROR;
    } else {
      row.limit_count = parsed;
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

  openEditCategoriesDialog(row: GroupEditRow): void {
    this.editingCategoriesGroupName = row.limit_group;
    this.editingCategoriesError = null;
    this.editingCategoriesSelectedIds = [...row.category_ids];

    // Enforce 1:many rule: disallow categories currently assigned to any OTHER group
    // (including categories held in pendingAssignedCategoryIds from unsaved edits)
    const assignedToOtherGroups = new Set<number>();
    const ownCurrentIds = new Set<number>(row.category_ids);
    for (const catId of this.pendingAssignedCategoryIds) {
      if (!ownCurrentIds.has(catId)) {
        assignedToOtherGroups.add(catId);
      }
    }
    for (const other of this.rows) {
      if (other.limit_group !== row.limit_group) {
        for (const catId of other.category_ids) {
          assignedToOtherGroups.add(catId);
        }
      }
    }
    for (const [groupName, pending] of this.pendingChanges.entries()) {
      if (groupName !== row.limit_group) {
        for (const catId of pending.category_ids) {
          assignedToOtherGroups.add(catId);
        }
      }
    }

    // Selectable pool = unassigned available categories + this group's current/original categories
    // + categories removed from other groups in local pending edits (never dump full categoryDirectory,
    // which may contain categories assigned to groups on other paginated/filtered pages).
    const optionsMap = new Map<number, NormalizedCategoryOption>();
    for (const cat of this.availableCategories) {
      if (!assignedToOtherGroups.has(cat.category_id)) {
        optionsMap.set(cat.category_id, cat);
      }
    }
    for (const cat of row.categories) {
      const normalized = this.normalizeCategory(cat);
      if (normalized && !assignedToOtherGroups.has(normalized.category_id)) {
        optionsMap.set(normalized.category_id, normalized);
      }
    }
    const ownOriginal = this.originalSnapshots.get(row.limit_group);
    if (ownOriginal) {
      for (const catId of ownOriginal.category_ids) {
        if (!assignedToOtherGroups.has(catId)) {
          const cached = this.categoryDirectory.get(catId);
          if (cached) {
            optionsMap.set(catId, cached);
          }
        }
      }
    }
    for (const [groupName, pending] of this.pendingChanges.entries()) {
      if (groupName === row.limit_group) {
        continue;
      }
      const otherOriginal = this.originalSnapshots.get(groupName);
      if (!otherOriginal) {
        continue;
      }
      for (const catId of otherOriginal.category_ids) {
        if (!pending.category_ids.includes(catId) && !assignedToOtherGroups.has(catId)) {
          const cached = this.categoryDirectory.get(catId);
          if (cached) {
            optionsMap.set(catId, cached);
          }
        }
      }
    }

    this.editingCategoriesOptions = Array.from(optionsMap.values()).sort((a, b) =>
      a.en_name.localeCompare(b.en_name)
    );
    this.isEditCategoriesDialogVisible = true;
  }

  applyEditedCategories(): void {
    if (!this.editingCategoriesSelectedIds || this.editingCategoriesSelectedIds.length < 1) {
      this.editingCategoriesError = 'A group must have at least 1 category.';
      return;
    }

    const row = this.rows.find((r) => r.limit_group === this.editingCategoriesGroupName);
    if (!row) {
      this.isEditCategoriesDialogVisible = false;
      return;
    }

    const uniqueIds = Array.from(new Set(this.editingCategoriesSelectedIds));
    row.category_ids = uniqueIds;
    row.categories = uniqueIds.map((id) => {
      const found = this.categoryDirectory.get(id);
      return found
        ? { category_id: found.category_id, en_name: found.en_name, ar_name: found.ar_name }
        : { category_id: id, en_name: `Category #${id}`, ar_name: '' };
    });

    this.syncRowPendingState(row);
    this.isEditCategoriesDialogVisible = false;
  }

  private syncRowPendingState(row: GroupEditRow): void {
    const original = this.originalSnapshots.get(row.limit_group);
    const currentSortedIds = [...row.category_ids].sort((a, b) => a - b);

    const sameIds =
      original !== undefined &&
      original.category_ids.length === currentSortedIds.length &&
      original.category_ids.every((id, idx) => id === currentSortedIds[idx]);

    const matchesOriginal =
      original !== undefined &&
      !row.validation_error &&
      original.status === row.status &&
      original.limit_count === row.limit_count &&
      sameIds;

    if (matchesOriginal) {
      this.pendingChanges.delete(row.limit_group);
    } else {
      this.pendingChanges.set(row.limit_group, {
        limit_count: row.limit_count,
        limit_input: row.limit_input,
        status: row.status,
        category_ids: [...row.category_ids],
        categories: [...row.categories],
        validation_error: row.validation_error,
      });
    }

    this.refreshPendingAssignedCategoryIds();
  }

  private refreshPendingAssignedCategoryIds(): void {
    const ids = new Set<number>();
    for (const pending of this.pendingChanges.values()) {
      for (const catId of pending.category_ids) {
        ids.add(catId);
      }
    }
    this.pendingAssignedCategoryIds = Array.from(ids);
  }

  get addGroupAvailableCategories(): NormalizedCategoryOption[] {
    if (this.pendingAssignedCategoryIds.length === 0) {
      return this.availableCategories;
    }
    const reserved = new Set<number>(this.pendingAssignedCategoryIds);
    return this.availableCategories.filter((cat) => !reserved.has(cat.category_id));
  }

  isRowModified(limitGroup: string): boolean {
    return this.pendingChanges.has(limitGroup);
  }

  get pendingChangesCount(): number {
    return this.pendingChanges.size;
  }

  get hasInvalidPendingRows(): boolean {
    for (const change of this.pendingChanges.values()) {
      if (change.validation_error) {
        return true;
      }
      if (change.status && (change.limit_count < 1 || change.category_ids.length === 0)) {
        return true;
      }
    }
    return false;
  }

  get rowsPerPageOptions(): number[] {
    const total = this.totalRecords;
    if (total <= 0) {
      return [10];
    }

    const options: number[] = [];
    const standardSteps = [10, 50, 100, 200, 500, 1000];
    for (const step of standardSteps) {
      if (step < total) {
        options.push(step);
      }
    }

    // Add extra powers-of-10/5000 steps if total is very large
    let nextStep = 2000;
    while (nextStep < total) {
      options.push(nextStep);
      nextStep = nextStep === 2000 ? 5000 : nextStep * 2;
    }

    if (!options.includes(total)) {
      options.push(total);
    }

    return options;
  }

  get applyToTypeLabel(): string {
    return `Apply to all ${formatComboTypeLabel(this.combo?.type)} combos`;
  }

  discardChanges(): void {
    this.pendingChanges.clear();
    this.originalSnapshots.clear();
    this.pendingAssignedCategoryIds = [];
    this.loadTrigger$.next();
  }

  saveChanges(): void {
    if (this.isSaving) {
      return;
    }

    if (this.hasInvalidPendingRows) {
      this.messageService.add({
        severity: 'warn',
        summary: 'Validation Error',
        detail: 'Please fix invalid group limits (must be >= 1) before saving.',
      });
      return;
    }

    const changedGroups: IGroupLimitSyncItem[] = [];
    const usedCategoryIds = new Set<number>();

    if (this.pendingChanges.size > 0) {
      for (const [limitGroup, pending] of this.pendingChanges.entries()) {
        if (pending.status && pending.limit_count < 1) {
          this.messageService.add({
            severity: 'error',
            summary: 'Save Failed',
            detail: `Group "${limitGroup}" limit must be at least 1.`,
          });
          return;
        }

        for (const catId of pending.category_ids) {
          if (usedCategoryIds.has(catId)) {
            this.messageService.add({
              severity: 'error',
              summary: 'Save Failed',
              detail:
                'A category cannot belong to more than one group (1:many rule violated).',
            });
            return;
          }
          usedCategoryIds.add(catId);
        }

        changedGroups.push({
          limit_group: limitGroup,
          limit_count: pending.limit_count,
          category_ids: [...pending.category_ids],
          status: pending.status,
        });
      }
    } else if (this.applyToType) {
      for (const row of this.rows) {
        const categoryIds =
          Array.isArray(row.category_ids) && row.category_ids.length > 0
            ? row.category_ids.map(Number)
            : (row.categories ?? []).map((c) => Number(c.category_id ?? c.id));

        if (row.status && row.limit_count < 1) {
          this.messageService.add({
            severity: 'error',
            summary: 'Save Failed',
            detail: `Group "${row.limit_group}" limit must be at least 1.`,
          });
          return;
        }

        for (const catId of categoryIds) {
          if (usedCategoryIds.has(catId)) {
            this.messageService.add({
              severity: 'error',
              summary: 'Save Failed',
              detail:
                'A category cannot belong to more than one group (1:many rule violated).',
            });
            return;
          }
          usedCategoryIds.add(catId);
        }

        changedGroups.push({
          limit_group: row.limit_group,
          limit_count: row.limit_count,
          category_ids: categoryIds,
          status: row.status,
        });
      }
    }

    if (changedGroups.length === 0) {
      this.messageService.add({
        severity: 'info',
        summary: 'No Changes',
        detail: 'There are no modified group limits to save.',
      });
      return;
    }

    const savedStatusSnapshot = new Map<string, boolean>();
    for (const [groupName, pending] of this.pendingChanges.entries()) {
      const orig = this.originalSnapshots.get(groupName);
      if (!orig || orig.status !== pending.status) {
        savedStatusSnapshot.set(groupName, pending.status);
      }
    }

    this.isSaving = true;
    this.ngxSpinnerService.show('actionsLoader');

    this.comboService
      .syncGroupLimits(this.comboId, {
        apply_to_type: this.applyToType ? normalizeComboType(this.combo?.type) : null,
        groups: changedGroups,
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
          this.lastSavedStatuses =
            savedStatusSnapshot.size > 0 ? savedStatusSnapshot : null;
          this.pendingChanges.clear();
          this.originalSnapshots.clear();
          this.pendingAssignedCategoryIds = [];
          this.messageService.add({
            severity: 'success',
            summary: 'Saved',
            detail: res?.message || 'Group limits saved successfully.',
          });
          this.loadTrigger$.next();
        },
        error: (err) => {
          const detail =
            err instanceof Error
              ? err.message
              : extractApiErrorMessage(err, 'Failed to save group limits.');
          this.messageService.add({
            severity: 'error',
            summary: 'Save Failed',
            detail,
          });
        },
      });
  }

  // ---------- Add New Group Popup ----------

  openAddGroupPopup(): void {
    this.popupCategoryIds = [];
    this.popupLimitInput = '1';
    this.popupApplyToType = this.applyToType;
    this.popupError = null;
    this.isAddPopupVisible = true;
  }

  closeAddGroupPopup(): void {
    if (this.isSubmittingPopup) {
      return;
    }
    this.isAddPopupVisible = false;
    this.popupError = null;
  }

  submitAddGroup(): void {
    if (this.isSubmittingPopup) {
      return;
    }

    this.popupError = null;

    if (!this.popupCategoryIds || this.popupCategoryIds.length < 2) {
      this.popupError = 'Please select at least 2 categories for the group.';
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
      .addGroupLimit(this.comboId, {
        apply_to_type: this.popupApplyToType ? normalizeComboType(this.combo?.type) : null,
        limit_count: parsedLimit,
        category_ids: [...this.popupCategoryIds],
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
          this.isAddPopupVisible = false;
          this.originalSnapshots.clear();
          // Ensure newly added group appears at the top (newest first)
          this.sortBy = 'latest_id';
          this.sortDir = 'desc';
          this.currentPage = 1;
          this.tableFirst = 0;

          // Grow per_page by 1 (up to the default limit of 10) so the newly
          // created group doesn't push an existing row onto a second page.
          if (this.rowsPerPage < 10) {
            this.rowsPerPage = Math.min(10, Math.max(this.rowsPerPage, this.totalRecords) + 1);
          }

          this.messageService.add({
            severity: 'success',
            summary: 'Group Created',
            detail: res?.message || 'Group limit added successfully.',
          });
          this.loadTrigger$.next();
        },
        error: (err) => {
          this.popupError = extractApiErrorMessage(
            err,
            'Failed to create group limit. Please check your selection and try again.'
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
      message: `You have ${this.pendingChanges.size} unsaved group limit change(s). Leave without saving?`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: 'Leave',
      rejectLabel: 'Stay',
      acceptButtonStyleClass: 'p-button-danger mx-2',
      accept: () => {
        this.pendingChanges.clear();
        this.pendingAssignedCategoryIds = [];
        this.router.navigateByUrl(url);
      },
    });
  }

  trackByGroupName(_index: number, row: GroupEditRow): string {
    return row.limit_group;
  }
}
