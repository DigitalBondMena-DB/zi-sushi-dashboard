import { Component, Input, inject } from '@angular/core';
import { MessageService } from 'primeng/api';
import {
  DisplayOrderPlace,
  DisplayOrderService,
} from '../../../core/services/core/display-order.service';
import { OnlyNumberDirective } from '../../../only-number.directive';

export interface OrderableItem {
  id: number;
  sort_order?: number | null;
}

@Component({
  selector: 'app-order-input',
  standalone: true,
  imports: [OnlyNumberDirective],
  template: `
    <input
      #orderInput
      type="text"
      inputmode="numeric"
      appOnlyNumber
      class="order-input"
      [value]="toDisplayValue(item.sort_order)"
      (focus)="onFocus()"
      (blur)="onBlur(orderInput)"
      (keydown.enter)="orderInput.blur()"
      aria-label="Sort order"
    />
  `,
  styles: [
    `
      .order-input {
        width: 72px;
        margin: 0 auto;
        padding: 6px 8px;
        text-align: center;
        border: 1px solid rgba(0, 0, 0, 0.25);
        border-radius: 8px;
        display: block;
        transition: border-color 0.2s, box-shadow 0.2s;
      }

      .order-input:focus {
        outline: none;
        border-color: #e34b23;
        box-shadow: 0 0 0 0.15rem rgba(227, 75, 35, 0.2);
      }
    `,
  ],
})
export class OrderInputComponent {
  @Input({ required: true }) item!: OrderableItem;
  @Input({ required: true }) place!: DisplayOrderPlace;

  private displayOrderService = inject(DisplayOrderService);
  private messageService = inject(MessageService);

  private focusedValue: number | null = null;
  private baselineValue: number | null = null;
  private inFlightCount = 0;
  private latestRequestToken = 0;

  toDisplayValue(val: number | string | null | undefined): string {
    if (val === null || val === undefined || val === '') {
      return '';
    }
    return String(val);
  }

  private parseOrderValue(val: number | string | null | undefined): number | null {
    if (val === null || val === undefined) {
      return null;
    }
    const trimmed = String(val).trim();
    if (trimmed === '') {
      return null;
    }
    const parsed = Number(trimmed);
    return Number.isInteger(parsed) && parsed >= 0 ? parsed : null;
  }

  onFocus(): void {
    this.focusedValue = this.parseOrderValue(this.item.sort_order);
    if (this.inFlightCount === 0) {
      this.baselineValue = this.focusedValue;
    }
  }

  onBlur(inputEl: HTMLInputElement): void {
    const newValue = this.parseOrderValue(inputEl.value);

    if (newValue === null) {
      inputEl.value = this.toDisplayValue(this.item.sort_order);
      return;
    }

    if (newValue === this.focusedValue) {
      inputEl.value = String(newValue);
      return;
    }

    // Optimistic UI update
    this.item.sort_order = newValue;
    inputEl.value = String(newValue);

    const token = ++this.latestRequestToken;
    this.inFlightCount++;

    this.displayOrderService
      .updateDisplayOrder({
        place: this.place,
        id: this.item.id,
        sort_order: newValue,
      })
      .subscribe({
        next: (response) => {
          this.inFlightCount = Math.max(0, this.inFlightCount - 1);
          if (response?.status === false) {
            this.handleFailure(token, inputEl);
            return;
          }
          this.baselineValue = newValue;
          if (token === this.latestRequestToken) {
            this.messageService.add({
              severity: 'success',
              summary: 'Updated',
              detail: 'Order updated successfully',
            });
          }
        },
        error: () => {
          this.inFlightCount = Math.max(0, this.inFlightCount - 1);
          this.handleFailure(token, inputEl);
        },
      });
  }

  private handleFailure(token: number, inputEl: HTMLInputElement): void {
    if (token !== this.latestRequestToken) {
      return;
    }

    this.item.sort_order = this.baselineValue;
    if (document.activeElement !== inputEl) {
      inputEl.value = this.toDisplayValue(this.baselineValue);
    }

    this.messageService.add({
      severity: 'error',
      summary: 'Error',
      detail: 'Failed to update order',
    });
  }
}
