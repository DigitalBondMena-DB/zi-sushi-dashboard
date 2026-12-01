import { CommonModule } from '@angular/common';
import { Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { NgxSpinnerService } from 'ngx-spinner';
import { ConfirmationService, MessageService } from 'primeng/api';
import { ButtonModule } from 'primeng/button';
import { ConfirmDialogModule } from 'primeng/confirmdialog';
import { DropdownModule } from 'primeng/dropdown';
import { InputSwitchModule } from 'primeng/inputswitch';
import { InputTextModule } from 'primeng/inputtext';
import { Table, TableModule } from 'primeng/table';
import { TagModule } from 'primeng/tag';
import { ToastModule } from 'primeng/toast';
import { TooltipModule } from 'primeng/tooltip';
import { finalize, timer } from 'rxjs';
import { ISelectOptions } from '../../../../../../core/Interfaces/core/ISelectOptions';
import {
  ICustomOffer,
  ICustomOfferCategory,
} from '../../../../../../core/Interfaces/u-custom-offers/ICustomOffers';
import { CustomOffersService } from '../../../../../../core/services/u-custom-offers/custom-offers.service';
import { LoadingDataBannerComponent } from '../../../../../../shared/components/loading-data-banner/loading-data-banner.component';
import { NoDataFoundBannerComponent } from '../../../../../../shared/components/no-data-found-banner/no-data-found-banner.component';

const WEEKDAY_SHORT: Record<number, string> = {
  0: 'Sun',
  1: 'Mon',
  2: 'Tue',
  3: 'Wed',
  4: 'Thu',
  5: 'Fri',
  6: 'Sat',
};

@Component({
  selector: 'app-a-custom-offers-all',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    ButtonModule,
    TableModule,
    InputSwitchModule,
    InputTextModule,
    DropdownModule,
    TagModule,
    ToastModule,
    ConfirmDialogModule,
    TooltipModule,
    LoadingDataBannerComponent,
    NoDataFoundBannerComponent,
  ],
  templateUrl: './a-custom-offers-all.component.html',
  styleUrl: './a-custom-offers-all.component.scss',
  providers: [MessageService, ConfirmationService],
})
export class ACustomOffersAllComponent implements OnInit {
  private customOffersService = inject(CustomOffersService);
  private ngxSpinnerService = inject(NgxSpinnerService);
  private messageService = inject(MessageService);
  private confirmationService = inject(ConfirmationService);

  offers: ICustomOffer[] = [];
  filteredOffers: ICustomOffer[] = [];
  isSystemEnabled = false;
  isLoading = true;
  isTogglingSystem = false;
  private togglingOfferIds = new Set<number>();

  selectedStatus: string | null = null;
  searchTerm = '';
  statusOptions: ISelectOptions[] = [
    { label: 'Active', value: 'true' },
    { label: 'Inactive', value: 'false' },
  ];

  ngOnInit(): void {
    this.loadOffers();
  }

  loadOffers(): void {
    this.isLoading = true;
    this.customOffersService.getOffers().subscribe({
      next: (res) => {
        this.offers = res.offers || [];
        this.isSystemEnabled = Boolean(res.is_enabled);
        this.applyFilters();
        this.isLoading = false;
      },
      error: (err) => {
        this.isLoading = false;
        this.messageService.add({
          severity: 'error',
          summary: 'Error',
          detail: err?.error?.message || 'Failed to load custom offers.',
        });
      },
    });
  }

  applyFilters(table?: Table): void {
    const query = this.searchTerm.trim().toLowerCase();
    this.filteredOffers = this.offers.filter((offer) => {
      const matchesStatus =
        this.selectedStatus === null ||
        String(offer.is_active) === this.selectedStatus;

      if (!matchesStatus) return false;
      if (!query) return true;

      return (
        String(offer.id).includes(query) ||
        offer.title_en.toLowerCase().includes(query) ||
        offer.title_ar.toLowerCase().includes(query) ||
        String(offer.discount_percentage).includes(query)
      );
    });

    if (table) {
      table.first = 0;
    }
  }

  onSearchInput(event: Event, table: Table): void {
    this.searchTerm = (event.target as HTMLInputElement).value || '';
    this.applyFilters(table);
  }

  onStatusFilterChange(value: string | null, table: Table): void {
    this.selectedStatus = value;
    this.applyFilters(table);
  }

  onMasterToggleClick(): void {
    if (this.isTogglingSystem) return;
    const nextState = !this.isSystemEnabled;

    this.confirmationService.confirm({
      header: 'Zi Exclusive System',
      message: `Are you sure you want to ${nextState ? 'enable' : 'disable'
        } the Zi Exclusive discount system?`,
      icon: 'pi pi-exclamation-triangle',
      acceptLabel: nextState ? 'Enable' : 'Disable',
      rejectLabel: 'Cancel',
      acceptButtonStyleClass: nextState
        ? 'p-button-success mx-2'
        : 'p-button-danger mx-2',
      accept: () => {
        this.toggleMasterSystem();
      },
    });
  }

  private toggleMasterSystem(): void {
    this.isTogglingSystem = true;
    this.ngxSpinnerService.show('actionsLoader');

    this.customOffersService
      .toggleMasterStatus()
      .pipe(
        finalize(() => {
          this.isTogglingSystem = false;
          timer(200).subscribe(() =>
            this.ngxSpinnerService.hide('actionsLoader')
          );
        })
      )
      .subscribe({
        next: (res) => {
          this.isSystemEnabled = Boolean(res.is_enabled);
          this.messageService.add({
            severity: 'success',
            summary: 'Updated',
            detail:
              res.message ||
              `Zi Exclusive system ${this.isSystemEnabled ? 'enabled' : 'disabled'
              }.`,
          });
        },
        error: (err) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err?.error?.message || 'Failed to update system status.',
          });
        },
      });
  }

  isOfferToggling(offerId: number): boolean {
    return this.togglingOfferIds.has(offerId);
  }

  onToggleOffer(offer: ICustomOffer): void {
    if (this.togglingOfferIds.has(offer.id)) return;
    this.togglingOfferIds.add(offer.id);
    this.ngxSpinnerService.show('actionsLoader');

    this.customOffersService
      .toggleOfferStatus(offer.id)
      .pipe(
        finalize(() => {
          this.togglingOfferIds.delete(offer.id);
          timer(200).subscribe(() =>
            this.ngxSpinnerService.hide('actionsLoader')
          );
        })
      )
      .subscribe({
        next: (res) => {
          offer.is_active = Boolean(res.is_active);
          this.applyFilters();
          this.messageService.add({
            severity: 'success',
            summary: 'Updated',
            detail:
              res.message ||
              `Offer ${offer.is_active ? 'activated' : 'deactivated'}.`,
          });
        },
        error: (err) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err?.error?.message || 'Failed to toggle offer status.',
          });
        },
      });
  }



  private deleteOffer(offer: ICustomOffer): void {
    this.ngxSpinnerService.show('actionsLoader');
    this.customOffersService
      .deleteOffer(offer.id)
      .pipe(
        finalize(() => {
          timer(200).subscribe(() =>
            this.ngxSpinnerService.hide('actionsLoader')
          );
        })
      )
      .subscribe({
        next: (res) => {
          this.offers = this.offers.filter((item) => item.id !== offer.id);
          this.applyFilters();
          this.messageService.add({
            severity: 'success',
            summary: 'Deleted',
            detail: res.message || 'Offer deleted successfully.',
          });
        },
        error: (err) => {
          this.messageService.add({
            severity: 'error',
            summary: 'Error',
            detail: err?.error?.message || 'Failed to delete offer.',
          });
        },
      });
  }

  formatTime(time: string | null | undefined): string {
    if (!time) return '--:--';
    const parts = time.split(':');
    return parts.length >= 2 ? `${parts[0]}:${parts[1]}` : time;
  }

  getVisibleCategories(offer: ICustomOffer): ICustomOfferCategory[] {
    return (offer.categories || []).slice(0, 2);
  }

  formatScheduleSummary(offer: ICustomOffer): string {
    switch (offer.schedule_type) {
      case 'weekdays': {
        const days = (offer.days || [])
          .slice()
          .sort((a, b) => a - b)
          .map((d) => WEEKDAY_SHORT[d] ?? String(d));
        return days.length ? `Weekdays: ${days.join(', ')}` : 'Weekdays';
      }
      case 'month_day':
        return offer.day_of_month
          ? `Monthly: Day ${offer.day_of_month}`
          : 'Monthly';
      case 'date':
        return offer.start_date ? `Date: ${offer.start_date}` : 'Single Date';
      case 'range':
        return offer.start_date && offer.end_date
          ? `${offer.start_date} → ${offer.end_date}`
          : 'Date Range';
      default:
        return offer.schedule_type;
    }
  }
}
