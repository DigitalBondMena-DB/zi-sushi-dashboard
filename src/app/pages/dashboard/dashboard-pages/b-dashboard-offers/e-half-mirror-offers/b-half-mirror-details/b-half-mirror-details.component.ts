import { CommonModule, CurrencyPipe } from "@angular/common";
import { Component, inject } from "@angular/core";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { ButtonModule } from "primeng/button";
import { CardModule } from "primeng/card";
import { TagModule } from "primeng/tag";
import { IGetComboOfferById } from "../../../../../../core/Interfaces/b-combo/IGetComboOfferById";

@Component({
  selector: "app-b-half-mirror-details",
  standalone: true,
  imports: [TagModule, CommonModule, CardModule, ButtonModule, RouterLink, CurrencyPipe],
  templateUrl: "./b-half-mirror-details.component.html",
  styleUrl: "./b-half-mirror-details.component.scss",
})
export class BHalfMirrorDetailsComponent {
  private activatedRoute = inject(ActivatedRoute);

  comboOffers!: IGetComboOfferById;

  ngOnInit(): void {
    this.comboOffers = this.activatedRoute.snapshot.data["comboOffers"];
  }
}
