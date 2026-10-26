import { CommonModule } from "@angular/common";
import { HttpErrorResponse } from "@angular/common/http";
import { Component, inject, OnInit } from "@angular/core";
import { FormArray, FormBuilder, FormGroup, FormsModule, ReactiveFormsModule, Validators } from "@angular/forms";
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
import { Category } from "../../../../../../core/Interfaces/h-category/ICategoryById";
import { LimitedTimeOffersService } from "../../../../../../core/services/t-limited-time-offers/limited-time-offers.service";
import { OnlyNumberDirective } from "../../../../../../only-number.directive";

@Component({
  selector: "app-b-limited-products-add",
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
  templateUrl: "./b-limited-products-add.component.html",
  styleUrl: "./b-limited-products-add.component.scss",
  providers: [MessageService],
})
export class BLimitedProductsAddComponent implements OnInit {
  submitForm!: FormGroup;

  categories: Category[] = [];

  errorMessage: string = "";

  private fb = inject(FormBuilder);

  private limitedOffersService = inject(LimitedTimeOffersService);

  private ngxSpinnerService = inject(NgxSpinnerService);

  private router = inject(Router);

  private messageService = inject(MessageService);

  private activatedRoute = inject(ActivatedRoute);

  private initializeForm() {
    this.submitForm = this.fb.group({
      image: ["", Validators.required],
      price: ["", Validators.required],
      piece_price_array: this.fb.array([]),
      product_choice_array: this.fb.array([]),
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

    this.submitForm.get("piece_price_state")?.valueChanges.subscribe((value) => {
      this.addPiecePrice();

      if (value === 0) {
        this.clearFormArray(this.piecePriceArray);
        this.makePriceRequired();
      } else {
        this.makePriceOptional();
      }
    });

    this.submitForm.get("product_choice_state")?.valueChanges.subscribe((value) => {
      this.addProductChoice();
      if (value === 0) {
        this.clearFormArray(this.productChoiceArray);
      }
    });
  }

  private clearFormArray(formArray: FormArray) {
    while (formArray.length > 0) {
      formArray.removeAt(0);
    }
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
      if (key !== "image" && key !== "piece_price_array" && key !== "product_choice_array") {
        fd.append(key, this.submitForm.value[key]);
      } else if (key === "piece_price_array" || key === "product_choice_array") {
        fd.append(key, JSON.stringify(this.submitForm.value[key]));
      }
    });

    // Backend requires both 'status' and 'state' with the same value
    fd.append("state", this.submitForm.value["status"]);

    if (typeof this.submitForm.get("image")?.value === "object") {
      fd.append("image", this.submitForm.get("image")?.value);
    } else {
      fd.delete("image");
    }

    this.limitedOffersService.createLimitedTimeProduct(fd).subscribe({
      next: (response) => {
        this.router.navigate(["/dashboard/limited-time-offers/products"]);
        this.messageService.add({ severity: "success", summary: "Added", detail: "Product added successfully" });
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

  onFileSelect(event: any): void {
    const files = event.files;
    if (files && files.length > 0) {
      const file = files[0];
      this.submitForm.patchValue({ image: file });
    }
  }

  clearImage(): void {
    this.submitForm.patchValue({ image: "" });
  }

  get piecePriceArray(): any {
    return this.submitForm.get("piece_price_array") as any;
  }

  get productChoiceArray(): any {
    return this.submitForm.get("product_choice_array") as any;
  }

  addPiecePrice(isRequired: boolean = true) {
    if (isRequired) {
      this.piecePriceArray.push(
        this.fb.group({
          pieces: ["", Validators.required],
          prices: ["", Validators.required],
        })
      );
    } else {
      this.piecePriceArray.push(
        this.fb.group({
          pieces: [""],
          prices: [""],
        })
      );
    }
  }

  addProductChoice(isRequired: boolean = true) {
    if (isRequired) {
      this.productChoiceArray.push(
        this.fb.group({
          en_name: ["", Validators.required],
          ar_name: ["", Validators.required],
        })
      );
    } else {
      this.productChoiceArray.push(
        this.fb.group({
          en_name: [""],
          ar_name: [""],
        })
      );
    }
  }

  removePiecePrice(index: number) {
    this.piecePriceArray.removeAt(index);
  }

  removeProductChoice(index: number) {
    this.productChoiceArray.removeAt(index);
  }
}
