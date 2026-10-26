import { Component, inject, OnInit } from "@angular/core";
import { FormsModule, ReactiveFormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { NgxSpinnerService } from "ngx-spinner";
import { MessageService } from "primeng/api";
import { ButtonModule } from "primeng/button";
import { DialogModule } from "primeng/dialog";
import { DropdownModule } from "primeng/dropdown";
import { InputSwitchModule } from "primeng/inputswitch";
import { InputTextModule } from "primeng/inputtext";
import { Table, TableModule } from "primeng/table";
import { ToastModule } from "primeng/toast";
import { timer } from "rxjs";
import { WEB_SITE_IMG_URL } from "../../../../../../core/constants/WEB_SITE_BASE_UTL";
import { ISelectOptions } from "../../../../../../core/Interfaces/core/ISelectOptions";
import { productsData } from "../../../../../../core/Interfaces/d-products/IGetAllProducts";
import { IGetProductsCategories } from "../../../../../../core/Interfaces/d-products/IGetProductsCategories";
import { LimitedTimeOffersService } from "../../../../../../core/services/t-limited-time-offers/limited-time-offers.service";
import { LoadingDataBannerComponent } from "../../../../../../shared/components/loading-data-banner/loading-data-banner.component";
import { NoDataFoundBannerComponent } from "../../../../../../shared/components/no-data-found-banner/no-data-found-banner.component";

@Component({
  selector: "app-a-limited-products-all",
  standalone: true,
  imports: [
    ButtonModule,
    DialogModule,
    ReactiveFormsModule,
    TableModule,
    FormsModule,
    DropdownModule,
    ToastModule,
    InputTextModule,
    InputSwitchModule,
    LoadingDataBannerComponent,
    RouterLink,
    NoDataFoundBannerComponent,
  ],
  templateUrl: "./a-limited-products-all.component.html",
  styleUrl: "./a-limited-products-all.component.scss",
  providers: [MessageService],
})
export class ALimitedProductsAllComponent implements OnInit {
  products: productsData[] = [];
  allCategories!: IGetProductsCategories;
  filteredProducts: productsData[] = [];
  categoryData!: {
    value: number;
    label: string;
  }[];
  allProducts: any = null;
  readonly imgUrl = WEB_SITE_IMG_URL;

  private ngxSpinnerService = inject(NgxSpinnerService);
  private messageService = inject(MessageService);
  private limitedOffersService = inject(LimitedTimeOffersService);

  // Dropdown
  selectedStatus: string = "";
  selectOptions: ISelectOptions[] = [];

  onFilterCategoryChange(value: string): void {
    if (value) {
      this.filteredProducts = this.products.filter((ele) => {
        return ele.category?.en_name?.toString().includes(value);
      });
    } else {
      this.filteredProducts = [...this.products];
    }
  }

  onFilterChange(value: string): void {
    if (value) {
      this.filteredProducts = this.products.filter((ele) => {
        const s = String(ele.status ?? (ele as any).state ?? "");
        return s.includes(value);
      });
    } else {
      this.filteredProducts = [...this.products];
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

  ngOnInit(): void {
    this.initDropDownFilter();
    this.initCategories();
    this.fetchData();
  }

  // get all categories
  initCategories(): void {
    this.limitedOffersService.getCategories().subscribe({
      next: (response: any) => {
        this.allCategories = response;
        const cats = response?.categories || response?.data || [];
        this.categoryData = cats.map((category: any) => ({
          value: category.id,
          label: category.en_name,
        }));
      },
      error: () => {},
    });
  }

  // get All Products
  fetchData(): void {
    this.limitedOffersService.getLimitedTimeProducts(this.currentPage, this.rowsPerPage).subscribe({
      next: (response: any) => {
        this.allProducts = response;
        let list: productsData[] = [];
        let total = 0;

        if (response?.products?.data && Array.isArray(response.products.data)) {
          list = response.products.data;
          total = response.products.total ?? list.length;
        } else if (response?.data?.data && Array.isArray(response.data.data)) {
          list = response.data.data;
          total = response.data.total ?? list.length;
        } else if (Array.isArray(response?.data)) {
          list = response.data;
          total = response.total ?? list.length;
        } else if (Array.isArray(response?.products)) {
          list = response.products;
          total = response.total ?? list.length;
        } else if (Array.isArray(response)) {
          list = response;
          total = list.length;
        }

        this.totalRecords = total;
        this.products = list;
        this.filteredProducts = [...this.products];
      },
      error: () => {
        this.messageService.add({ severity: "error", summary: "Error", detail: "Failed to load Product" });
      },
    });
  }

  // Toggle Product
  toggleProductStatus(Product: any): void {
    this.ngxSpinnerService.show("actionsLoader");
    this.messageService.clear();

    const currentStatus = Number(Product.status ?? Product.state ?? 0);
    const updatedStatus = currentStatus ? 0 : 1; // Toggle between 0 and 1

    const req$ = updatedStatus
      ? this.limitedOffersService.enableProduct(Product.id.toString())
      : this.limitedOffersService.destroyProduct(Product.id.toString());

    req$.subscribe({
      next: () => {
        Product.status = updatedStatus; // Update the UI immediately
        Product.state = updatedStatus;
        this.messageService.add({
          severity: "success",
          summary: "Updated",
          detail: `Product ${updatedStatus ? "Enabled" : "Disabled"} successfully`,
        });
        timer(200).subscribe(() => this.ngxSpinnerService.hide("actionsLoader"));
      },
      error: () => {
        this.ngxSpinnerService.hide("actionsLoader");
        this.messageService.add({ severity: "error", summary: "Error", detail: "Failed to update product status" });
      },
    });
  }

  totalRecords: number = 0;
  rowsPerPage = 10;
  currentPage = 1;

  onPageChange(event: any): void {
    this.currentPage = event.first / event.rows + 1; // Convert to 1-based index
    this.rowsPerPage = event.rows;
    this.loadProducts(this.currentPage, this.rowsPerPage);
  }

  loadProducts(page: number, perPage: number): void {
    this.ngxSpinnerService.show("actionsLoader");
    this.limitedOffersService.getLimitedTimeProducts(page, perPage).subscribe({
      next: (response: any) => {
        this.ngxSpinnerService.hide("actionsLoader");
        this.allProducts = response;
        let list: productsData[] = [];
        let total = 0;

        if (response?.products?.data && Array.isArray(response.products.data)) {
          list = response.products.data;
          total = response.products.total ?? list.length;
        } else if (response?.data?.data && Array.isArray(response.data.data)) {
          list = response.data.data;
          total = response.data.total ?? list.length;
        } else if (Array.isArray(response?.data)) {
          list = response.data;
          total = response.total ?? list.length;
        } else if (Array.isArray(response?.products)) {
          list = response.products;
          total = response.total ?? list.length;
        } else if (Array.isArray(response)) {
          list = response;
          total = list.length;
        }

        this.totalRecords = total;
        this.products = list;
        this.filteredProducts = [...this.products];
      },
      error: () => {
        this.ngxSpinnerService.hide("actionsLoader");
        this.messageService.add({ severity: "error", summary: "Error", detail: "Failed to load Product" });
      },
    });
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

  onGlobalFilter(dt: Table, event: any): void {
    const value = event.target.value.toLowerCase();
    this.filteredProducts = this.products.filter((product: any) => {
      const idMatch = product.id?.toString().includes(value);
      const enMatch = product.en_food_name?.toLowerCase().includes(value);
      const arMatch = product.ar_food_name?.toLowerCase().includes(value);
      const statusStr = (product.status === 1 || product.state === 1) ? "active" : "inactive";
      const statusMatch = statusStr.includes(value);
      return idMatch || enMatch || arMatch || statusMatch;
    });
  }

  onSort(event: any): void {
    const field = event.field;
    const order = event.order;

    this.filteredProducts.sort((a: any, b: any) => {
      let valueA: any;
      let valueB: any;

      if (field === "id") {
        valueA = Number(a.id);
        valueB = Number(b.id);
      } else if (field === "en_food_name") {
        valueA = a.en_food_name || "";
        valueB = b.en_food_name || "";
      } else if (field === "ar_food_name") {
        valueA = a.ar_food_name || "";
        valueB = b.ar_food_name || "";
      } else if (field === "status") {
        valueA = a.status ?? a.state ?? 0;
        valueB = b.status ?? b.state ?? 0;
      } else {
        valueA = a[field];
        valueB = b[field];
      }

      if (valueA < valueB) {
        return order === -1 ? -1 : 1;
      } else if (valueA > valueB) {
        return order === -1 ? 1 : -1;
      } else {
        return 0;
      }
    });
  }
}
