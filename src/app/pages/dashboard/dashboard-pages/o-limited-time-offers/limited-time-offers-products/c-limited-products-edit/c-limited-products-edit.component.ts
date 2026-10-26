import { CommonModule } from "@angular/common";
import { HttpErrorResponse } from "@angular/common/http";
import { Component, inject, OnInit } from "@angular/core";
import { FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { NgxJoditComponent } from "ngx-jodit";
import { NgxSpinnerService } from "ngx-spinner";
import { MessageService } from "primeng/api";
import { ButtonModule } from "primeng/button";
import { CardModule } from "primeng/card";
import { DialogModule } from "primeng/dialog";
import { DropdownModule } from "primeng/dropdown";
import { FileUploadModule } from "primeng/fileupload";
import { InputSwitchModule } from "primeng/inputswitch";
import { timer } from "rxjs";
import { WEB_SITE_IMG_URL } from "../../../../../../core/constants/WEB_SITE_BASE_UTL";
import { Category } from "../../../../../../core/Interfaces/h-category/ICategoryById";
import { LimitedTimeOffersService } from "../../../../../../core/services/t-limited-time-offers/limited-time-offers.service";
import { OnlyNumberDirective } from "../../../../../../only-number.directive";

@Component({
  selector: "app-c-limited-products-edit",
  standalone: true,
  imports: [
    ButtonModule,
    FileUploadModule,
    CardModule,
    InputSwitchModule,
    DialogModule,
    FormsModule,
    ReactiveFormsModule,
    RouterLink,
    DropdownModule,
    NgxJoditComponent,
    CommonModule,
    OnlyNumberDirective,
  ],
  templateUrl: "./c-limited-products-edit.component.html",
  styleUrl: "./c-limited-products-edit.component.scss",
  providers: [MessageService],
})
export class CLimitedProductsEditComponent implements OnInit {
  submitForm!: FormGroup;

  categories: Category[] = [];
  readonly imgUrl = WEB_SITE_IMG_URL;
  productId: string | null = null;

  private fb = inject(FormBuilder);
  private limitedOffersService = inject(LimitedTimeOffersService);
  private ngxSpinnerService = inject(NgxSpinnerService);
  private router = inject(Router);
  private messageService = inject(MessageService);
  private activatedRoute = inject(ActivatedRoute);

  errorMessage: string = "";
  isBaseImage = "";

  private initializeForm() {
    this.submitForm = this.fb.group({
      image: [""],
      price: ["", Validators.required],
      category_id: ["", Validators.required],
      en_food_name: ["", Validators.required],
      ar_food_name: ["", Validators.required],
      en_ingredients: [""],
      ar_ingredients: [""],
      piece_price_state: [0, Validators.required],
      product_choice_state: [0, Validators.required],
      status: [1, Validators.required],
    });
  }

  ngOnInit() {
    this.initializeForm();
    if (this.activatedRoute.snapshot.data["categories"]?.categories) {
      this.categories = this.activatedRoute.snapshot.data["categories"].categories;
    } else {
      this.limitedOffersService.getCategories().subscribe({
        next: (res: any) => {
          this.categories = res?.categories || res?.data || [];
        },
      });
    }

    if (this.activatedRoute.snapshot.data["products"]) {
      this.productId = this.activatedRoute.snapshot.data["products"].product.id;
      const product = this.activatedRoute.snapshot.data["products"];
      this.submitForm.patchValue(product.product);

      if (product.product.en_ingredients == null) {
        this.submitForm.get("en_ingredients")?.setValue("");
      }
      if (product.product.ar_ingredients == null) {
        this.submitForm.get("ar_ingredients")?.setValue("");
      }
      this.isBaseImage = product.product.image;
      if (product.product.piece_price_state === 1 || product.product.price === null) {
        this.makePriceOptional();
      }
    } else {
      this.productId = this.activatedRoute.snapshot.paramMap.get("id");
      if (this.productId) {
        this.limitedOffersService.getProductById(this.productId).subscribe({
          next: (res: any) => {
            this.submitForm.patchValue(res.product);
            if (res.product.en_ingredients == null) {
              this.submitForm.get("en_ingredients")?.setValue("");
            }
            if (res.product.ar_ingredients == null) {
              this.submitForm.get("ar_ingredients")?.setValue("");
            }
            this.isBaseImage = res.product.image;
            if (res.product.piece_price_state === 1 || res.product.price === null) {
              this.makePriceOptional();
            }
          },
        });
      }
    }

    this.submitForm.get("piece_price_state")?.valueChanges.subscribe((value) => {
      if (value === 0) {
        this.makePriceRequired();
      } else {
        this.makePriceOptional();
      }
    });
  }

  private makePriceOptional() {
    const priceControl = this.submitForm.get("price");
    priceControl?.clearValidators();
    priceControl?.updateValueAndValidity();
  }

  private makePriceRequired() {
    const priceControl = this.submitForm.get("price");
    priceControl?.setValidators(Validators.required);
    priceControl?.updateValueAndValidity();
  }

  saveForm() {
    this.submitForm.markAllAsTouched();
    this.errorMessage = "";

    const fd = new FormData();
    if (this.submitForm.get("piece_price_state")?.value) {
      this.submitForm.removeControl("price");
    }

    if (this.submitForm.invalid) return;
    this.ngxSpinnerService.show("actionsLoader");
    this.messageService.clear();

    Object.keys(this.submitForm.value).forEach((key) => {
      if (key !== "image") {
        fd.append(key, this.submitForm.value[key]);
      }
    });

    // Backend requires both 'status' and 'state' with the same value
    fd.append("state", this.submitForm.value["status"]);

    // Patch Image
    if (typeof this.submitForm.get("image")?.value === "object") {
      fd.append("image", this.submitForm.get("image")?.value);
    } else {
      fd.delete("image");
    }

    if (this.productId) {
      this.limitedOffersService.updateProduct(this.productId, fd).subscribe({
        next: (response) => {
          this.router.navigate(["/dashboard/limited-time-offers/products"]);
          this.messageService.add({ severity: "success", summary: "Updated", detail: "Product updated successfully" });
          timer(200).subscribe(() => this.ngxSpinnerService.hide("actionsLoader"));
        },
        error: (error: HttpErrorResponse) => {
          this.ngxSpinnerService.hide("actionsLoader");
          if (error.error?.errors?.image) {
            this.errorMessage = error.error.errors.image[0];
          } else if (error.error?.message) {
            this.errorMessage = error.error.message;
          }
        },
      });
    }
  }

  onFileSelect(event: any): void {
    this.isBaseImage = "";
    const files = event.files;
    if (files && files.length > 0) {
      const file = files[0];
      this.submitForm.patchValue({ image: file });
    }
  }

  clearImage(): void {
    if (this.activatedRoute.snapshot.data["products"]?.product) {
      this.isBaseImage = this.activatedRoute.snapshot.data["products"].product.image;
    }
    this.submitForm.patchValue({ image: "" });
  }
}
