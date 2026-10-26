import { CommonModule, CurrencyPipe } from "@angular/common";
import { Component, inject, OnInit } from "@angular/core";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { ButtonModule } from "primeng/button";
import { CardModule } from "primeng/card";
import { TagModule } from "primeng/tag";
import { IGetProductById } from "../../../../../../core/Interfaces/d-products/IGetProductById";
import { WEB_SITE_IMG_URL } from "../../../../../../core/constants/WEB_SITE_BASE_UTL";
import { LimitedTimeOffersService } from "../../../../../../core/services/t-limited-time-offers/limited-time-offers.service";

@Component({
  selector: "app-d-limited-products-details",
  standalone: true,
  imports: [TagModule, CommonModule, CardModule, ButtonModule, RouterLink, CurrencyPipe],
  templateUrl: "./d-limited-products-details.component.html",
  styleUrl: "./d-limited-products-details.component.scss",
})
export class DLimitedProductsDetailsComponent implements OnInit {
  private ActivatedRoute = inject(ActivatedRoute);
  private limitedOffersService = inject(LimitedTimeOffersService);
  readonly imgUrl = WEB_SITE_IMG_URL;
  productData!: IGetProductById;

  ngOnInit(): void {
    if (this.ActivatedRoute.snapshot.data["products"]?.product) {
      this.productData = this.ActivatedRoute.snapshot.data["products"];
    } else {
      const id = this.ActivatedRoute.snapshot.paramMap.get("id");
      if (id) {
        this.limitedOffersService.getProductById(id).subscribe({
          next: (res) => {
            this.productData = res;
          },
        });
      }
    }
  }
}
