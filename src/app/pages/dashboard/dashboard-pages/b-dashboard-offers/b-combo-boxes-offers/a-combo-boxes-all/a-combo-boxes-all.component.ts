import { CurrencyPipe } from "@angular/common";
import { Component, inject } from "@angular/core";
import { FormsModule, ReactiveFormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { NgxSpinnerService } from "ngx-spinner";
import { MessageService } from "primeng/api";
import { ButtonModule } from "primeng/button";
import { DialogModule } from "primeng/dialog";
import { DropdownModule } from "primeng/dropdown";
import { InputSwitchModule } from "primeng/inputswitch";
import { Table, TableModule } from "primeng/table";
import { ToastModule } from "primeng/toast";
import { timer } from "rxjs";
import { ComboData } from "../../../../../../core/Interfaces/b-combo/IGetAllComboOffers";
import { ComboService } from "../../../../../../core/services/b-combo/combo.service";
import { LoadingDataBannerComponent } from "../../../../../../shared/components/loading-data-banner/loading-data-banner.component";
import { NoDataFoundBannerComponent } from "../../../../../../shared/components/no-data-found-banner/no-data-found-banner.component";
import { OrderInputComponent } from "../../../../../../shared/components/order-input/order-input.component";
import { ISelectOptions } from "../../../../../../core/Interfaces/core/ISelectOptions";

@Component({
  selector: "app-a-combo-boxes-all",
  standalone: true,
  imports: [
    ButtonModule,
    DialogModule,
    ReactiveFormsModule,
    TableModule,
    FormsModule,
    DropdownModule,
    ToastModule,
    InputSwitchModule,
    LoadingDataBannerComponent,
    RouterLink,
    CurrencyPipe,
    NoDataFoundBannerComponent,
    OrderInputComponent,
  ],
  templateUrl: "./a-combo-boxes-all.component.html",
  styleUrl: "./a-combo-boxes-all.component.scss",
  providers: [MessageService],
})
export class AComboBoxesAllComponent {
  comboBoxes: ComboData[] = [];
  filteredComboBoxes: ComboData[] = [];
  allFreeChoiceBoxes: ComboData[] = [];
  loading = false;
  isLoaded = false;

  // Dropdown
  selectedStatus: string = "";
  selectOptions: ISelectOptions[] = [];
  onFilterChange(value: string): void {
    if (value) {
      // Filter the blogs based on the selected category
      this.filteredComboBoxes = this.comboBoxes.filter((ele) => {
        return ele.status.toString().includes(value);
      });
    } else {
      // Reset to original data if no category is selected
      this.filteredComboBoxes = [...this.comboBoxes];
    }
  }

  initDropDownFilter(): void {
    this.selectOptions = [
      {
        label: "Active",
        value: "1",
      },
      {
        label: "Inactive",
        value: "0",
      },
    ];
  }

  private ngxSpinnerService = inject(NgxSpinnerService);
  private messageService = inject(MessageService);
  private comboService = inject(ComboService);

  // Add sorting state
  sortField: string = "";
  sortOrder: number = 1;
  globalFilterValue: string = "";

  totalRecords: number = 0;
  rowsPerPage = 10;
  currentPage = 1;

  ngOnInit() {
    this.initDropDownFilter();
    this.fetchData();
  }

  // get All Product
  fetchData() {
    this.comboService.getAllComboOffers(1, 1000).subscribe({
      next: (response) => {
        this.isLoaded = true;
        const allReturned = response.combos.data || [];
        // Only display items with type: "free_choice"
        this.allFreeChoiceBoxes = allReturned.filter(
          (ele) => ele.type === "free_choice" || (!ele.type && ele.type !== "half_mirror")
        );
        this.totalRecords = this.allFreeChoiceBoxes.length;
        this.comboBoxes = this.allFreeChoiceBoxes.slice(0, this.rowsPerPage);
        this.filteredComboBoxes = [...this.comboBoxes];
      },
      error: () => {
        this.isLoaded = true;
        this.messageService.add({ severity: "error", summary: "Error", detail: "Failed to load Combo Offers" });
      },
    });
  }

  // Toggle Product
  toggleComboOffersStatus(combo: ComboData) {
    this.ngxSpinnerService.show("actionsLoader");
    this.messageService.clear();

    const updatedStatus = combo.status ? 0 : 1; // Toggle between 0 and 1
    if (updatedStatus) {
      this.comboService.enableComboOffer(combo.id.toString()).subscribe(() => {
        combo.status = updatedStatus; // Update the UI immediately
        this.messageService.add({
          severity: "success",
          summary: "Updated",
          detail: `Combo Offer ${updatedStatus ? "Enabled" : "Disabled"} successfully`,
        });
        timer(200).subscribe(() => this.ngxSpinnerService.hide("actionsLoader"));
      });
    } else {
      this.comboService.disableComboOffer(combo.id.toString()).subscribe(() => {
        combo.status = updatedStatus; // Update the UI immediately
        this.messageService.add({
          severity: "success",
          summary: "Updated",
          detail: `Combo Offer ${updatedStatus ? "Enabled" : "Disabled"} successfully`,
        });
        timer(200).subscribe(() => this.ngxSpinnerService.hide("actionsLoader"));
      });
    }
  }

  onPageChange(event: any) {
    this.currentPage = event.first / event.rows + 1;
    this.rowsPerPage = event.rows;
    this.loadProducts(this.currentPage, this.rowsPerPage);
  }

  loadProducts(page: number, perPage: number) {
    if (this.allFreeChoiceBoxes.length > 0) {
      const startIndex = (page - 1) * perPage;
      this.comboBoxes = this.allFreeChoiceBoxes.slice(startIndex, startIndex + perPage);
      this.filteredComboBoxes = [...this.comboBoxes];

      if (this.sortField) {
        this.sortLocally();
      }
      if (this.globalFilterValue) {
        this.filterLocally();
      }
      return;
    }

    this.ngxSpinnerService.show("actionsLoader");
    this.comboService.getAllComboOffers(1, 1000).subscribe({
      next: (response) => {
        this.ngxSpinnerService.hide("actionsLoader");
        const allReturned = response.combos.data || [];
        this.allFreeChoiceBoxes = allReturned.filter(
          (ele) => ele.type === "free_choice" || (!ele.type && ele.type !== "half_mirror")
        );
        this.totalRecords = this.allFreeChoiceBoxes.length;

        const startIndex = (page - 1) * perPage;
        this.comboBoxes = this.allFreeChoiceBoxes.slice(startIndex, startIndex + perPage);
        this.filteredComboBoxes = [...this.comboBoxes];

        if (this.sortField) {
          this.sortLocally();
        }
        if (this.globalFilterValue) {
          this.filterLocally();
        }
      },
      error: () => {
        this.ngxSpinnerService.hide("actionsLoader");
        this.messageService.add({ severity: "error", summary: "Error", detail: "Failed to load Combo Offers" });
      },
    });
  }

  // Add local sorting method
  onSort(event: any) {
    this.sortField = event.field;
    this.sortOrder = event.order;
    this.sortLocally();
  }

  private sortLocally() {
    this.filteredComboBoxes.sort((a: any, b: any) => {
      let valueA = a[this.sortField];
      let valueB = b[this.sortField];

      // Handle numeric values
      if (typeof valueA === "number" && typeof valueB === "number") {
        return this.sortOrder === 1 ? valueA - valueB : valueB - valueA;
      }

      // Handle string values
      if (typeof valueA === "string" && typeof valueB === "string") {
        return this.sortOrder === 1 ? valueA.localeCompare(valueB) : valueB.localeCompare(valueA);
      }

      return 0;
    });
  }

  // Add local filtering method
  onGlobalFilter(dt: Table, event: any) {
    const value = event.target.value;
    this.globalFilterValue = value;
    this.filterLocally();
  }

  private filterLocally() {
    if (!this.globalFilterValue) {
      this.filteredComboBoxes = [...this.comboBoxes];
      return;
    }

    const searchValue = this.globalFilterValue.toLowerCase();
    this.filteredComboBoxes = this.comboBoxes.filter((item) => {
      return (
        item.id.toString().includes(searchValue) ||
        item.en_name.toLowerCase().includes(searchValue) ||
        item.ar_name.toLowerCase().includes(searchValue) ||
        item.pieces.toString().includes(searchValue) ||
        item.prices.toString().includes(searchValue)
      );
    });

    // Re-apply sorting if needed
    if (this.sortField) {
      this.sortLocally();
    }
  }

  getPagination(): number[] {
    if (this.totalRecords === 0) return [0];

    const options = [10, 100, 500, 1000];
    const validOptions = options.filter((opt) => opt <= this.totalRecords);

    if (!validOptions.includes(this.totalRecords)) {
      validOptions.push(this.totalRecords);
    }

    return validOptions.sort((a, b) => a - b);
  }
}
