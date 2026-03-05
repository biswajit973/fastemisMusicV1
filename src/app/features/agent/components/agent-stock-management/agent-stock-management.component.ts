import { CommonModule } from '@angular/common';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DeviceStock } from '../../../../core/models/device-stock.model';
import { DeviceStockApiService } from '../../../../core/services/device-stock-api.service';

type StockFilter = 'all' | 'active' | 'inactive';

@Component({
  selector: 'app-agent-stock-management',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="max-w-7xl mx-auto px-2 sm:px-4 pb-8 space-y-6">
      <header class="rounded-2xl border border-border bg-surface p-4 sm:p-6 shadow-sm">
        <div class="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h1 class="text-2xl font-bold text-primary">Device Stock Management</h1>
            <p class="text-sm text-secondary mt-1">Manage device list here. A fixed 18% discount is applied to all models.</p>
          </div>
          <button
            type="button"
            (click)="refresh()"
            [disabled]="loading() || actionBusy()"
            class="rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm font-semibold text-primary hover:bg-surface disabled:opacity-60">
            {{ loading() ? 'Refreshing...' : 'Refresh' }}
          </button>
        </div>

        <div class="mt-4 grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div class="rounded-xl border border-border bg-surface-2 px-3 py-3">
            <div class="text-xs uppercase tracking-wide text-muted font-semibold">Total</div>
            <div class="text-xl font-black text-primary mt-1">{{ stocks().length }}</div>
          </div>
          <div class="rounded-xl border border-border bg-surface-2 px-3 py-3">
            <div class="text-xs uppercase tracking-wide text-muted font-semibold">Active</div>
            <div class="text-xl font-black text-primary mt-1">{{ activeCount() }}</div>
          </div>
          <div class="rounded-xl border border-border bg-surface-2 px-3 py-3">
            <div class="text-xs uppercase tracking-wide text-muted font-semibold">In Stock</div>
            <div class="text-xl font-black text-primary mt-1">{{ inStockCount() }}</div>
          </div>
        </div>
      </header>

      <section class="rounded-2xl border border-border bg-surface p-4 sm:p-6 shadow-sm">
        <div class="flex items-center justify-between gap-3">
          <h2 class="text-lg font-bold text-primary">{{ editId() ? 'Edit Stock' : 'Create Stock' }}</h2>
          <button
            *ngIf="editId()"
            type="button"
            (click)="resetForm()"
            class="rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-secondary hover:bg-surface-2">
            Cancel Edit
          </button>
        </div>

        <div class="mt-4 grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-semibold text-primary mb-1">Device Code *</label>
            <input
              [(ngModel)]="form.device_code"
              [disabled]="!!editId()"
              maxlength="6"
              placeholder="Example: 100001"
              class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-primary focus:outline-none focus:border-primary disabled:opacity-60" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-primary mb-1">Category</label>
            <input
              [(ngModel)]="form.category"
              placeholder="Example: ultra_premium_flagships"
              class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-primary focus:outline-none focus:border-primary" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-primary mb-1">Brand *</label>
            <input
              [(ngModel)]="form.brand"
              placeholder="Apple"
              class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-primary focus:outline-none focus:border-primary" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-primary mb-1">Model *</label>
            <input
              [(ngModel)]="form.model"
              placeholder="iPhone 17 Pro"
              class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-primary focus:outline-none focus:border-primary" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-primary mb-1">Variant</label>
            <input
              [(ngModel)]="form.variant"
              placeholder="256GB"
              class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-primary focus:outline-none focus:border-primary" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-primary mb-1">Color</label>
            <input
              [(ngModel)]="form.color"
              placeholder="Deep Blue"
              class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-primary focus:outline-none focus:border-primary" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-primary mb-1">Device Type</label>
            <input
              [(ngModel)]="form.device_type"
              placeholder="Brand New Sealed Pack"
              class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-primary focus:outline-none focus:border-primary" />
          </div>
          <div>
            <label class="block text-xs font-semibold text-primary mb-1">Price (INR) *</label>
            <input
              [(ngModel)]="form.price"
              type="number"
              min="1"
              class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-primary focus:outline-none focus:border-primary" />
          </div>
        </div>

        <div class="mt-4 flex flex-wrap items-center gap-4">
          <label class="inline-flex items-center gap-2 text-sm text-primary font-medium cursor-pointer">
            <input [(ngModel)]="form.in_stock" type="checkbox" class="h-4 w-4 rounded border-border">
            In Stock
          </label>
          <label class="inline-flex items-center gap-2 text-sm text-primary font-medium cursor-pointer">
            <input [(ngModel)]="form.is_active" type="checkbox" class="h-4 w-4 rounded border-border">
            Active
          </label>
        </div>

        <div class="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            (click)="submit()"
            [disabled]="!formValid() || actionBusy()"
            class="rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-white hover:bg-primary-light disabled:opacity-60 disabled:cursor-not-allowed">
            {{ actionBusy() ? 'Saving...' : (editId() ? 'Update Stock' : 'Create Stock') }}
          </button>
          <span *ngIf="successMessage()" class="text-sm text-success">{{ successMessage() }}</span>
          <span *ngIf="actionError()" class="text-sm text-error">{{ actionError() }}</span>
        </div>
      </section>

      <section class="rounded-2xl border border-border bg-surface shadow-sm overflow-hidden">
        <div class="border-b border-border px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h2 class="text-lg font-bold text-primary">Inventory</h2>
          <div class="flex items-center gap-2">
            <input
              [(ngModel)]="searchTerm"
              type="text"
              placeholder="Search code/brand/model"
              class="w-full sm:w-72 rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm text-primary focus:outline-none focus:border-primary" />
            <div class="inline-flex rounded-lg border border-border bg-surface-2 p-1">
              <button type="button" (click)="filterState.set('all')" [class]="filterBtnClass('all')">All</button>
              <button type="button" (click)="filterState.set('active')" [class]="filterBtnClass('active')">Active</button>
              <button type="button" (click)="filterState.set('inactive')" [class]="filterBtnClass('inactive')">Inactive</button>
            </div>
          </div>
        </div>

        <div *ngIf="loading()" class="p-8 text-center text-sm text-secondary">Loading stocks...</div>
        <div *ngIf="!loading() && filteredStocks().length === 0" class="p-8 text-center text-sm text-secondary">
          No stocks found for this filter.
        </div>

        <div *ngIf="!loading()" class="divide-y divide-border">
          <article *ngFor="let stock of filteredStocks(); trackBy: trackByStock" class="p-4 sm:p-5">
            <div class="grid grid-cols-1 lg:grid-cols-[1fr_auto] gap-4 items-start">
              <div class="space-y-2">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="text-lg font-bold text-primary">{{ stock.brand }} {{ stock.model }}</span>
                  <span class="rounded-full px-2 py-0.5 text-[11px] font-semibold bg-primary/10 text-primary">{{ stock.device_code }}</span>
                  <span class="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                    [ngClass]="stock.in_stock ? 'bg-emerald-100 text-emerald-700' : 'bg-rose-100 text-rose-700'">
                    {{ stock.in_stock ? 'In Stock' : 'Out of Stock' }}
                  </span>
                  <span class="rounded-full px-2 py-0.5 text-[11px] font-semibold"
                    [ngClass]="stock.is_active ? 'bg-sky-100 text-sky-700' : 'bg-slate-200 text-slate-700'">
                    {{ stock.is_active ? 'Active' : 'Inactive' }}
                  </span>
                </div>

                <p class="text-sm text-secondary">
                  {{ stock.variant || 'Standard Variant' }} <span *ngIf="stock.color"> • {{ stock.color }}</span>
                  <span *ngIf="stock.device_type"> • {{ stock.device_type }}</span>
                </p>
                <p class="text-xs text-muted">Category: {{ stock.category_label || categoryLabel(stock.category) }}</p>

                <div class="flex items-baseline gap-2">
                  <span class="text-sm line-through text-secondary">{{ formatInr(stock.price) }}</span>
                  <span class="text-xl font-black text-success">{{ formatInr(stock.discounted_price) }}</span>
                  <span class="text-xs font-semibold text-success">{{ stock.discount_percent }}% OFF</span>
                </div>
              </div>

              <div class="flex flex-wrap lg:flex-col gap-2 lg:items-end">
                <button
                  type="button"
                  (click)="copyCode(stock.device_code)"
                  class="rounded-lg border border-border bg-surface-2 px-3 py-2 text-xs font-semibold text-primary hover:bg-surface">
                  {{ copiedCode() === stock.device_code ? 'Copied' : 'Copy Code' }}
                </button>
                <button
                  type="button"
                  (click)="startEdit(stock)"
                  class="rounded-lg border border-blue-300 bg-blue-50 px-3 py-2 text-xs font-semibold text-blue-700 hover:bg-blue-100">
                  Edit
                </button>
                <button
                  type="button"
                  (click)="deleteStock(stock)"
                  class="rounded-lg border border-error/30 bg-error/5 px-3 py-2 text-xs font-semibold text-error hover:bg-error/10">
                  Delete
                </button>
              </div>
            </div>
          </article>
        </div>
      </section>
    </div>
  `
})
export class AgentStockManagementComponent implements OnInit {
  private readonly stockApi = inject(DeviceStockApiService);

  readonly stocks = this.stockApi.agentStocks;
  readonly loading = this.stockApi.loadingAgent;
  readonly actionBusy = this.stockApi.actionBusy;
  readonly actionError = this.stockApi.actionError;

  readonly filterState = signal<StockFilter>('all');
  readonly copiedCode = signal<string>('');
  readonly successMessage = signal<string>('');
  readonly editId = signal<number | null>(null);

  searchTerm = '';

  form = {
    device_code: '',
    category: '',
    brand: '',
    model: '',
    variant: '',
    color: '',
    device_type: '',
    price: 0,
    in_stock: true,
    is_active: true
  };

  readonly filteredStocks = computed(() => {
    const search = this.searchTerm.trim().toLowerCase();
    const filter = this.filterState();
    return this.stocks().filter((stock) => {
      if (filter === 'active' && !stock.is_active) return false;
      if (filter === 'inactive' && stock.is_active) return false;
      if (!search) return true;
      const haystack = `${stock.device_code} ${stock.brand} ${stock.model} ${stock.variant} ${stock.color}`.toLowerCase();
      return haystack.includes(search);
    });
  });

  readonly activeCount = computed(() => this.stocks().filter((item) => item.is_active).length);
  readonly inStockCount = computed(() => this.stocks().filter((item) => item.in_stock).length);

  ngOnInit(): void {
    this.refresh();
  }

  refresh(): void {
    this.stockApi.loadAgentStocks(true).subscribe();
  }

  formValid(): boolean {
    return (
      String(this.form.device_code || '').trim().length === 6 &&
      String(this.form.brand || '').trim().length > 0 &&
      String(this.form.model || '').trim().length > 0 &&
      Number(this.form.price || 0) > 0
    );
  }

  submit(): void {
    if (!this.formValid() || this.actionBusy()) return;
    this.successMessage.set('');

    const payload = {
      device_code: String(this.form.device_code || '').trim().toUpperCase(),
      category: String(this.form.category || '').trim(),
      brand: String(this.form.brand || '').trim(),
      model: String(this.form.model || '').trim(),
      variant: String(this.form.variant || '').trim(),
      color: String(this.form.color || '').trim(),
      device_type: String(this.form.device_type || '').trim(),
      price: Math.max(1, Math.floor(Number(this.form.price || 0))),
      in_stock: Boolean(this.form.in_stock),
      is_active: Boolean(this.form.is_active)
    };

    const id = this.editId();
    if (id) {
      this.stockApi.updateStock(id, payload).subscribe((updated) => {
        if (!updated) return;
        this.successMessage.set('Stock updated successfully.');
        this.resetForm();
        this.refresh();
      });
      return;
    }

    this.stockApi.createStock(payload).subscribe((created) => {
      if (!created) return;
      this.successMessage.set('Stock created successfully.');
      this.resetForm();
      this.refresh();
    });
  }

  startEdit(stock: DeviceStock): void {
    this.editId.set(stock.id);
    this.form = {
      device_code: stock.device_code,
      category: stock.category || '',
      brand: stock.brand || '',
      model: stock.model || '',
      variant: stock.variant || '',
      color: stock.color || '',
      device_type: stock.device_type || '',
      price: Number(stock.price || 0),
      in_stock: Boolean(stock.in_stock),
      is_active: Boolean(stock.is_active)
    };
    this.successMessage.set('');
  }

  deleteStock(stock: DeviceStock): void {
    if (this.actionBusy()) return;
    const ok = window.confirm(`Delete stock ${stock.device_code} (${stock.brand} ${stock.model})?`);
    if (!ok) return;
    this.successMessage.set('');
    this.stockApi.deleteStock(stock.id).subscribe((deleted) => {
      if (!deleted) return;
      if (this.editId() === stock.id) {
        this.resetForm();
      }
      this.successMessage.set('Stock deleted successfully.');
      this.refresh();
    });
  }

  resetForm(): void {
    this.editId.set(null);
    this.form = {
      device_code: '',
      category: '',
      brand: '',
      model: '',
      variant: '',
      color: '',
      device_type: '',
      price: 0,
      in_stock: true,
      is_active: true
    };
  }

  filterBtnClass(filter: StockFilter): string {
    const active = this.filterState() === filter;
    return active
      ? 'rounded-md bg-primary px-2.5 py-1.5 text-xs font-semibold text-white'
      : 'rounded-md px-2.5 py-1.5 text-xs font-semibold text-secondary hover:text-primary';
  }

  trackByStock(_index: number, stock: DeviceStock): number {
    return stock.id;
  }

  formatInr(value: number): string {
    return `INR ${Number(value || 0).toLocaleString('en-IN')}`;
  }

  categoryLabel(category: string): string {
    return String(category || '').replace(/_/g, ' ').trim().replace(/\b\w/g, (ch) => ch.toUpperCase()) || 'General';
  }

  async copyCode(code: string): Promise<void> {
    const safe = String(code || '').trim();
    if (!safe) return;
    try {
      if (navigator?.clipboard?.writeText) {
        await navigator.clipboard.writeText(safe);
      } else {
        const input = document.createElement('input');
        input.value = safe;
        document.body.appendChild(input);
        input.select();
        document.execCommand('copy');
        input.remove();
      }
      this.copiedCode.set(safe);
      window.setTimeout(() => {
        if (this.copiedCode() === safe) this.copiedCode.set('');
      }, 1500);
    } catch {
      // ignore clipboard failures in restricted browsers
    }
  }
}
