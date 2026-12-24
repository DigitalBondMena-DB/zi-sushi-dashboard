import { CommonModule, CurrencyPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, EventEmitter, Input, Output } from '@angular/core';
import { ButtonModule } from 'primeng/button';
import { IComboSummary } from '../../../../../../../core/Interfaces/b-combo/IDynamicComboLimits';
import { formatComboTypeLabel } from '../combo-limits-utils';

export type ActiveLimitTab = 'category' | 'item' | 'group';

@Component({
  selector: 'app-combo-limits-header',
  standalone: true,
  imports: [CommonModule, ButtonModule, CurrencyPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="combo-limits-header mb-4 pb-3 border-b border-gray-200">
      <div class="flex flex-wrap justify-between items-center gap-3">
        <div class="flex flex-col gap-1.5">
          <div class="flex items-center gap-2 text-sm text-gray-500">
            <button
              pButton
              type="button"
              icon="pi pi-arrow-left"
              label="Combos"
              class="p-button-text p-button-sm text-gray-600 px-1 py-0"
              (click)="onNavigate('/dashboard/offers/combos')">
            </button>
            <span>/</span>
            <span class="font-medium text-gray-700">{{ currentTabLabel }}</span>
          </div>

          <div class="flex flex-wrap items-center gap-3">
            <h2 class="text-2xl font-semibold m-0">
              {{ combo?.en_name || ('Combo ' + comboId) }}
            </h2>
            @if (combo?.ar_name) {
              <span class="text-base text-gray-500 font-medium" dir="rtl">({{ combo?.ar_name }})</span>
            }
          </div>

          @if (combo) {
            <div class="flex flex-wrap items-center gap-3 text-sm text-gray-600">
              <span><strong>ID:</strong> {{ combo.id }}</span>
              <span>&middot;</span>
              <span><strong>Pieces:</strong> {{ combo.pieces }}</span>
              @if (combo.prices !== undefined && combo.prices !== null) {
                <span>&middot;</span>
                <span><strong>Price:</strong> {{ combo.prices | currency: ' EGP ' }}</span>
              }
              @if (combo.type) {
                <span>&middot;</span>
                <span><strong>Type:</strong> {{ getComboTypeLabel(combo.type) }}</span>
              }
            </div>
          }
        </div>

        <!-- Tab switcher for the 3 dynamic limit modes -->
        <div class="flex flex-wrap items-center gap-2 bg-gray-100 p-1.5 rounded-xl border border-gray-200">
          <button
            type="button"
            class="limit-tab-btn"
            [class.limit-tab-active]="activeTab === 'category'"
            (click)="onNavigate('/dashboard/offers/combos/' + comboId + '/category-limits')">
            <i class="pi pi-list text-sm"></i>
            <span>Category Limits</span>
          </button>
          <button
            type="button"
            class="limit-tab-btn"
            [class.limit-tab-active]="activeTab === 'item'"
            (click)="onNavigate('/dashboard/offers/combos/' + comboId + '/item-limits')">
            <i class="pi pi-box text-sm"></i>
            <span>Item Limits</span>
          </button>
          <button
            type="button"
            class="limit-tab-btn"
            [class.limit-tab-active]="activeTab === 'group'"
            (click)="onNavigate('/dashboard/offers/combos/' + comboId + '/group-limits')">
            <i class="pi pi-sitemap text-sm"></i>
            <span>Group Limits</span>
          </button>
        </div>
      </div>
    </div>
  `,
  styles: [
    `
      .limit-tab-btn {
        display: inline-flex;
        align-items: center;
        gap: 0.5rem;
        padding: 0.5rem 0.95rem;
        border-radius: 0.65rem;
        font-size: 0.9rem;
        font-weight: 500;
        color: #4b5563;
        background: transparent;
        cursor: pointer;
        transition: all 0.18s ease;
        border: none !important;
      }

      .limit-tab-btn:hover {
        color: #111827;
        background: rgba(255, 255, 255, 0.7);
      }

      .limit-tab-btn.limit-tab-active {
        background: #e34b23;
        color: #ffffff;
        box-shadow: 0 2px 6px rgba(227, 75, 35, 0.28);
      }
    `,
  ],
})
export class ComboLimitsHeaderComponent {
  @Input({ required: true }) comboId!: string;
  @Input({ required: true }) activeTab!: ActiveLimitTab;
  @Input() combo: IComboSummary | null = null;
  @Output() navigateRequest = new EventEmitter<string>();

  get currentTabLabel(): string {
    switch (this.activeTab) {
      case 'category':
        return 'Category Limits';
      case 'item':
        return 'Item Limits';
      case 'group':
        return 'Group Limits';
    }
  }

  getComboTypeLabel(type?: string | null): string {
    return formatComboTypeLabel(type);
  }

  onNavigate(url: string): void {
    this.navigateRequest.emit(url);
  }
}
