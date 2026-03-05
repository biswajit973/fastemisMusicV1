import { CommonModule } from '@angular/common';
import { Component, OnInit, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AgentUserSummary } from '../../core/models/agent-user.model';
import { AgreementApiService } from '../../core/services/agreement-api.service';
import { AgentUserApiService } from '../../core/services/agent-user-api.service';
import { AgentBookingAgreementConfigInput, AgreementLegalSettings, BookingAgreementConfig } from '../../core/models/agreement.model';

interface EditableQuestionRow {
  questionId: number;
  description: string;
}

type AgreementTab = 'questions' | 'user-agree' | 'agreement2';

@Component({
  selector: 'app-agent-agreements',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <div class="px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto pb-10">
      <div class="mb-6">
        <h1 class="text-2xl md:text-3xl font-display font-bold text-primary mb-1">Agreements Management</h1>
        <p class="text-secondary text-sm">Manage Agreement 1 (questions) and Agreement 2 (Booking & Purchase contract).</p>
      </div>

      <section class="mb-6">
        <div class="inline-flex rounded-xl border border-border bg-surface-2 p-1">
          <button type="button" (click)="setTab('questions')" class="px-3 py-2 rounded-lg text-xs font-semibold transition-standard"
            [ngClass]="activeTab() === 'questions' ? 'bg-primary text-white' : 'text-secondary hover:bg-surface'">Agreement 1 Questions</button>
          <button type="button" (click)="setTab('user-agree')" class="px-3 py-2 rounded-lg text-xs font-semibold transition-standard"
            [ngClass]="activeTab() === 'user-agree' ? 'bg-primary text-white' : 'text-secondary hover:bg-surface'">User Access + Reset</button>
          <button type="button" (click)="setTab('agreement2')" class="px-3 py-2 rounded-lg text-xs font-semibold transition-standard"
            [ngClass]="activeTab() === 'agreement2' ? 'bg-primary text-white' : 'text-secondary hover:bg-surface'">Agreement 2 Setup</button>
        </div>
      </section>

      <ng-container *ngIf="activeTab() === 'questions'">
        <section class="bg-surface border border-border rounded-xl shadow-sm p-5 mb-6">
          <div class="flex items-center justify-between gap-3 mb-3">
            <h2 class="text-lg font-semibold text-primary">Manage Questions</h2>
            <div class="text-xs text-secondary">{{ questionRows().length }}/20</div>
          </div>

          <p class="text-xs text-secondary mb-4">
            If you update a question description for the same ID, it reflects on user side automatically.
            If user already answered that ID, it stays readonly for that user.
          </p>

          <div class="space-y-3">
            <div *ngFor="let row of questionRows(); let i = index" class="grid grid-cols-1 md:grid-cols-[110px_1fr_auto] gap-2 items-start">
              <div>
                <label class="block text-xs text-secondary mb-1">Question ID</label>
                <div class="h-[42px] rounded-lg border border-border bg-surface-2 px-3 flex items-center text-sm font-semibold text-primary">
                  {{ row.questionId }}
                </div>
              </div>
              <div>
                <label class="block text-xs text-secondary mb-1">Description</label>
                <textarea
                  rows="2"
                  [(ngModel)]="row.description"
                  placeholder="Enter agreement question text"
                  class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm focus:outline-none focus:border-primary"></textarea>
              </div>
              <button
                type="button"
                (click)="removeRow(i)"
                class="mt-6 md:mt-7 px-3 py-2 rounded border border-error text-error hover:bg-error/10 text-xs font-medium">
                Remove
              </button>
            </div>
          </div>

          <div class="mt-4 flex flex-wrap items-center gap-2">
            <button
              type="button"
              (click)="addRow()"
              [disabled]="questionRows().length >= 20"
              class="px-3 py-2 rounded border border-border text-sm text-primary hover:bg-surface-2 disabled:opacity-50">
              Add Question
            </button>

            <button
              type="button"
              (click)="saveQuestionSet()"
              [disabled]="saving()"
              class="px-4 py-2 rounded bg-primary text-white text-sm font-medium hover:bg-primary-light disabled:opacity-60">
              {{ saving() ? 'Saving...' : 'Save Question Set' }}
            </button>

            <button
              type="button"
              (click)="reloadQuestions()"
              [disabled]="loading()"
              class="px-3 py-2 rounded border border-border text-sm text-primary hover:bg-surface-2 disabled:opacity-50">
              Reload
            </button>
          </div>

          <p *ngIf="message()" class="mt-3 text-sm" [ngClass]="messageError() ? 'text-error' : 'text-success'">{{ message() }}</p>
        </section>
      </ng-container>

      <ng-container *ngIf="activeTab() === 'user-agree'">
        <section class="bg-surface border border-border rounded-xl shadow-sm p-5 mb-6">
          <h2 class="text-lg font-semibold text-primary mb-2">Agreement 1 Access + Reset</h2>
          <p class="text-xs text-secondary mb-4">Enable/disable agreement tab per user. Reset clears submitted answers and uploaded signature/video.</p>

          <div class="grid grid-cols-1 md:grid-cols-[1fr_auto] gap-3 items-end">
            <div>
              <label class="block text-xs text-secondary mb-1">Select User</label>
              <select [(ngModel)]="selectedUserId" class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm focus:outline-none focus:border-primary">
                <option value="">Select user</option>
                <option *ngFor="let user of users()" [value]="user.id">
                  {{ displayName(user) }} ({{ user.id }})
                </option>
              </select>
            </div>

            <button
              type="button"
              (click)="resetUserAgreements()"
              [disabled]="resetting() || !selectedUserId"
              class="px-4 py-2 rounded border border-error text-error hover:bg-error/10 text-sm font-medium disabled:opacity-50">
              {{ resetting() ? 'Resetting...' : 'Reset Agreement 1' }}
            </button>
          </div>

          <div class="mt-4 rounded-lg border border-border bg-surface-2 p-3 flex flex-wrap items-center justify-between gap-3">
            <div>
              <p class="text-xs text-secondary">Agreement Tab Visibility</p>
              <p class="text-sm font-semibold" [ngClass]="selectedUserAgreementEnabled() ? 'text-success' : 'text-warning'">
                {{ selectedUserAgreementEnabled() ? 'Enabled for this user' : 'Disabled for this user' }}
              </p>
            </div>
            <button
              type="button"
              (click)="toggleUserAgreementVisibility()"
              [disabled]="visibilitySaving() || !selectedUserId"
              class="px-4 py-2 rounded border text-sm font-medium disabled:opacity-50"
              [ngClass]="selectedUserAgreementEnabled()
                ? 'border-warning text-warning hover:bg-warning/10'
                : 'border-success text-success hover:bg-success/10'">
              {{ visibilitySaving()
                ? 'Saving...'
                : (selectedUserAgreementEnabled() ? 'Disable Agreement Tab' : 'Enable Agreement Tab') }}
            </button>
          </div>
        </section>
      </ng-container>

      <ng-container *ngIf="activeTab() === 'agreement2'">
        <section class="bg-surface border border-border rounded-xl shadow-sm p-5 mb-6">
          <div class="flex items-center justify-between gap-3 mb-3">
            <h2 class="text-lg font-semibold text-primary">Global Legal Settings</h2>
            <button
              type="button"
              (click)="saveLegalSettings()"
              [disabled]="legalSaving()"
              class="px-4 py-2 rounded bg-primary text-white text-sm font-medium hover:bg-primary-light disabled:opacity-60">
              {{ legalSaving() ? 'Saving...' : 'Save Legal Settings' }}
            </button>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div>
              <label class="block text-xs text-secondary mb-1">Seller Legal Name</label>
              <input [(ngModel)]="legalSettings.seller_legal_name" type="text" class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm">
            </div>
            <div>
              <label class="block text-xs text-secondary mb-1">Seller Brand Name</label>
              <input [(ngModel)]="legalSettings.seller_brand_name" type="text" class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm">
            </div>
            <div class="md:col-span-2">
              <label class="block text-xs text-secondary mb-1">Office Address</label>
              <input [(ngModel)]="legalSettings.office_address" type="text" class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm">
            </div>
            <div>
              <label class="block text-xs text-secondary mb-1">Jurisdiction City</label>
              <input [(ngModel)]="legalSettings.jurisdiction_city" type="text" class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm">
            </div>
            <div>
              <label class="block text-xs text-secondary mb-1">Jurisdiction State</label>
              <input [(ngModel)]="legalSettings.jurisdiction_state" type="text" class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm">
            </div>
            <div>
              <label class="block text-xs text-secondary mb-1">Support Email</label>
              <input [(ngModel)]="legalSettings.support_email" type="email" class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm">
            </div>
            <div>
              <label class="block text-xs text-secondary mb-1">Payments Email</label>
              <input [(ngModel)]="legalSettings.payments_email" type="email" class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm">
            </div>
            <div>
              <label class="block text-xs text-secondary mb-1">Agreement Version</label>
              <input [(ngModel)]="legalSettings.version" type="text" class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm">
            </div>
          </div>
        </section>

        <section class="bg-surface border border-border rounded-xl shadow-sm p-5 mb-6">
          <div class="flex items-center justify-between gap-3 mb-3">
            <h2 class="text-lg font-semibold text-primary">Agreement 2 Config (Per User)</h2>
            <div class="flex items-center gap-2">
              <button type="button" (click)="loadBookingConfigs()" class="px-3 py-2 rounded border border-border text-sm text-primary hover:bg-surface-2">Refresh</button>
              <button
                type="button"
                (click)="submitBookingConfig()"
                [disabled]="bookingSaving() || !selectedUserId"
                class="px-4 py-2 rounded bg-primary text-white text-sm font-medium hover:bg-primary-light disabled:opacity-60">
                {{ bookingSaving() ? 'Saving...' : (editingBookingConfigId() ? 'Update Draft' : 'Create Draft') }}
              </button>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-3 mb-3">
            <div>
              <label class="block text-xs text-secondary mb-1">Select User</label>
              <select [(ngModel)]="selectedUserId" (ngModelChange)="onUserChanged()" class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm">
                <option value="">Select user</option>
                <option *ngFor="let user of users()" [value]="user.id">{{ displayName(user) }} ({{ user.id }})</option>
              </select>
            </div>
            <div>
              <label class="block text-xs text-secondary mb-1">Reservation Start</label>
              <input [(ngModel)]="bookingForm.reservation_starts_at" type="datetime-local" class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm">
            </div>
            <div>
              <label class="block text-xs text-secondary mb-1">Product Name</label>
              <input [(ngModel)]="bookingForm.product_name" type="text" class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm">
            </div>
            <div>
              <label class="block text-xs text-secondary mb-1">Product Category</label>
              <input [(ngModel)]="bookingForm.product_category" type="text" class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm">
            </div>
            <div>
              <label class="block text-xs text-secondary mb-1">Brand/Model/Variant</label>
              <input [(ngModel)]="bookingForm.brand_model_variant" type="text" class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm">
            </div>
            <div>
              <label class="block text-xs text-secondary mb-1">Unique ID (IMEI/Serial)</label>
              <input [(ngModel)]="bookingForm.product_unique_id" type="text" class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm">
            </div>
            <div>
              <label class="block text-xs text-secondary mb-1">Product Condition</label>
              <input [(ngModel)]="bookingForm.product_condition" type="text" class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm">
            </div>
            <div>
              <label class="block text-xs text-secondary mb-1">Reservation Period (days)</label>
              <input [(ngModel)]="bookingForm.reservation_period_days" type="number" min="1" max="180" class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm">
            </div>
            <div>
              <label class="block text-xs text-secondary mb-1">Total Product Value (INR)</label>
              <input [(ngModel)]="bookingForm.total_product_value_inr" type="number" min="1" class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm">
            </div>
            <div>
              <label class="block text-xs text-secondary mb-1">Booking Amount (INR)</label>
              <input [(ngModel)]="bookingForm.booking_amount_inr" type="number" min="1" class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm">
            </div>
            <div>
              <label class="block text-xs text-secondary mb-1">Balance Amount (INR)</label>
              <input [(ngModel)]="bookingForm.balance_amount_inr" type="number" min="0" class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm">
            </div>
            <div class="md:col-span-2">
              <label class="block text-xs text-secondary mb-1">Delivery Notes (optional)</label>
              <textarea [(ngModel)]="bookingForm.delivery_notes" rows="2" class="w-full rounded-lg border border-border bg-surface-2 px-3 py-2 text-sm"></textarea>
            </div>
          </div>

          <div class="flex flex-wrap items-center gap-2">
            <button type="button" (click)="resetBookingForm()" class="px-3 py-2 rounded border border-border text-sm text-secondary hover:bg-surface-2">Clear Form</button>
            <button
              type="button"
              (click)="resetUserAgreement2()"
              [disabled]="!selectedUserId || bookingSaving()"
              class="px-3 py-2 rounded border border-warning text-warning text-sm hover:bg-warning/10">
              Reset Agreement 2 (Selected User)
            </button>
          </div>
        </section>

        <section class="bg-surface border border-border rounded-xl shadow-sm p-5">
          <h2 class="text-lg font-semibold text-primary mb-3">Agreement 2 Config List</h2>
          <div *ngIf="!selectedUserId" class="text-sm text-secondary">Select a user to view Agreement 2 config history for that user only.</div>
          <div *ngIf="selectedUserId && bookingConfigs().length === 0" class="text-sm text-secondary">No booking configs found for selected user.</div>
          <div class="space-y-3">
            <article *ngFor="let cfg of bookingConfigs()" class="rounded-lg border border-border bg-surface-2 p-3">
              <div class="flex flex-wrap items-start justify-between gap-3 mb-2">
                <div>
                  <p class="text-sm font-semibold text-primary">{{ cfg.product_name }}</p>
                  <p class="text-xs text-secondary">User {{ cfg.user?.full_name || cfg.user_id }} · Status: {{ cfg.status }}</p>
                </div>
                <div class="flex items-center gap-2">
                  <button type="button" (click)="loadConfigForEdit(cfg)" class="px-2.5 py-1.5 rounded border border-border text-xs text-primary hover:bg-surface">Edit</button>
                  <button
                    type="button"
                    *ngIf="cfg.status !== 'published' && cfg.status !== 'signed'"
                    (click)="publishConfig(cfg.id)"
                    class="px-2.5 py-1.5 rounded border border-success text-success text-xs hover:bg-success/10">Publish</button>
                  <button
                    type="button"
                    *ngIf="cfg.status === 'published'"
                    (click)="cancelConfig(cfg.id)"
                    class="px-2.5 py-1.5 rounded border border-error text-error text-xs hover:bg-error/10">Cancel</button>
                </div>
              </div>
              <div class="grid grid-cols-2 md:grid-cols-4 gap-2 text-xs text-secondary">
                <div>Total: INR {{ cfg.total_product_value_inr }}</div>
                <div>Booking: INR {{ cfg.booking_amount_inr }}</div>
                <div>Balance: INR {{ cfg.balance_amount_inr }}</div>
                <div>Start: {{ formatDateTime(cfg.reservation_starts_at) }}</div>
              </div>
            </article>
          </div>
        </section>
      </ng-container>

      <p *ngIf="message()" class="mt-4 text-sm" [ngClass]="messageError() ? 'text-error' : 'text-success'">{{ message() }}</p>
    </div>
  `
})
export class AgentAgreementsComponent implements OnInit {
  activeTab = signal<AgreementTab>('questions');

  questionRows = signal<EditableQuestionRow[]>([]);
  users = signal<AgentUserSummary[]>([]);
  bookingConfigs = signal<BookingAgreementConfig[]>([]);
  editingBookingConfigId = signal<number | null>(null);

  loading = signal<boolean>(false);
  saving = signal<boolean>(false);
  resetting = signal<boolean>(false);
  visibilitySaving = signal<boolean>(false);
  bookingSaving = signal<boolean>(false);
  legalSaving = signal<boolean>(false);
  message = signal<string>('');
  messageError = signal<boolean>(false);

  selectedUserId = '';

  legalSettings: AgreementLegalSettings = {
    seller_legal_name: '',
    seller_brand_name: '',
    office_address: '',
    jurisdiction_city: '',
    jurisdiction_state: '',
    support_email: '',
    payments_email: '',
    version: 'booking-v1'
  };

  bookingForm: {
    product_name: string;
    product_category: string;
    brand_model_variant: string;
    product_unique_id: string;
    product_condition: string;
    total_product_value_inr: number;
    booking_amount_inr: number;
    balance_amount_inr: number;
    reservation_period_days: number;
    reservation_starts_at: string;
    delivery_notes: string;
  } = {
    product_name: '',
    product_category: '',
    brand_model_variant: '',
    product_unique_id: '',
    product_condition: '',
    total_product_value_inr: 0,
    booking_amount_inr: 7500,
    balance_amount_inr: 0,
    reservation_period_days: 7,
    reservation_starts_at: '',
    delivery_notes: ''
  };

  constructor(
    private agreementApi: AgreementApiService,
    private agentUsersApi: AgentUserApiService,
    private route: ActivatedRoute
  ) { }

  ngOnInit(): void {
    this.route.queryParamMap.subscribe((params) => {
      const tab = String(params.get('tab') || '').trim();
      if (tab === 'user-agree') {
        this.activeTab.set('user-agree');
      } else if (tab === 'agreement2') {
        this.activeTab.set('agreement2');
      } else {
        this.activeTab.set('questions');
      }
    });

    this.reloadQuestions();
    this.loadLegalSettings();
    this.agentUsersApi.loadUsers(true).subscribe((users) => {
      this.users.set(users);
      this.bookingConfigs.set([]);
    });
  }

  setTab(tab: AgreementTab): void {
    this.activeTab.set(tab);
    if (tab === 'agreement2') {
      this.loadLegalSettings();
      this.loadBookingConfigs();
    }
  }

  addRow(): void {
    const current = [...this.questionRows()];
    if (current.length >= 20) {
      return;
    }

    const usedIds = new Set(current.map(item => Number(item.questionId)));
    let nextId = 1;
    while (usedIds.has(nextId) && nextId <= 20) {
      nextId += 1;
    }

    current.push({ questionId: Math.min(nextId, 20), description: '' });
    this.questionRows.set(current);
  }

  removeRow(index: number): void {
    const current = [...this.questionRows()];
    current.splice(index, 1);
    this.questionRows.set(current);
  }

  reloadQuestions(): void {
    this.loading.set(true);
    this.agreementApi.getAgentQuestions().subscribe((questions) => {
      this.questionRows.set(questions.map(item => ({
        questionId: Number(item.questionId),
        description: String(item.description || '')
      })));
      this.loading.set(false);
    });
  }

  saveQuestionSet(): void {
    this.message.set('');
    this.messageError.set(false);

    const normalized = this.questionRows().map(item => ({
      questionId: Number(item.questionId),
      description: String(item.description || '').trim()
    })).filter(item => Number.isFinite(item.questionId) && item.questionId >= 1 && item.questionId <= 20);

    if (normalized.length === 0) {
      this.messageError.set(true);
      this.message.set('Add at least one question to save.');
      return;
    }

    if (normalized.length > 20) {
      this.messageError.set(true);
      this.message.set('Maximum 20 questions allowed.');
      return;
    }

    const idSet = new Set<number>();
    for (const row of normalized) {
      if (!row.description) {
        this.messageError.set(true);
        this.message.set(`Question ${row.questionId} description is required.`);
        return;
      }
      if (idSet.has(row.questionId)) {
        this.messageError.set(true);
        this.message.set('Duplicate question IDs are not allowed.');
        return;
      }
      idSet.add(row.questionId);
    }

    this.saving.set(true);
    this.agreementApi.saveAgentQuestions(normalized).subscribe((saved) => {
      this.saving.set(false);
      if (!saved.length) {
        this.messageError.set(true);
        this.message.set('Could not save question set. Please retry.');
        return;
      }

      this.questionRows.set(saved.map(item => ({
        questionId: Number(item.questionId),
        description: String(item.description || '')
      })));
      this.messageError.set(false);
      this.message.set('Agreement question set saved successfully.');
    });
  }

  resetUserAgreements(): void {
    if (!this.selectedUserId) {
      return;
    }

    this.resetting.set(true);
    this.agreementApi.resetUserAgreements(this.selectedUserId).subscribe((ok) => {
      this.resetting.set(false);
      this.messageError.set(!ok);
      this.message.set(ok
        ? `Agreement 1 reset for user ${this.selectedUserId}.`
        : 'Could not reset user agreements.');
    });
  }

  toggleUserAgreementVisibility(): void {
    if (!this.selectedUserId) {
      return;
    }

    const nextValue = !this.selectedUserAgreementEnabled();
    this.visibilitySaving.set(true);
    this.agreementApi.setUserAgreementVisibility(this.selectedUserId, nextValue).subscribe((ok) => {
      this.visibilitySaving.set(false);
      if (!ok) {
        this.messageError.set(true);
        this.message.set('Could not update agreement visibility. Please retry.');
        return;
      }

      this.users.update((rows) => rows.map((row) => {
        if (String(row.id) !== String(this.selectedUserId)) {
          return row;
        }
        return {
          ...row,
          agreement_tab_enabled: nextValue
        };
      }));

      this.messageError.set(false);
      this.message.set(nextValue
        ? `Agreement tab enabled for user ${this.selectedUserId}.`
        : `Agreement tab disabled for user ${this.selectedUserId}.`);
    });
  }

  selectedUserAgreementEnabled(): boolean {
    const target = this.users().find((item) => String(item.id) === String(this.selectedUserId));
    return !!target?.agreement_tab_enabled;
  }

  displayName(user: AgentUserSummary): string {
    const full = String(user.full_name || '').trim();
    return full || 'Not filled yet';
  }

  onUserChanged(): void {
    this.loadBookingConfigs();
  }

  loadLegalSettings(): void {
    this.agreementApi.getAgreementLegalSettings().subscribe((settings) => {
      if (!settings) {
        return;
      }
      this.legalSettings = { ...settings };
    });
  }

  saveLegalSettings(): void {
    this.legalSaving.set(true);
    this.agreementApi.updateAgreementLegalSettings(this.legalSettings).subscribe((saved) => {
      this.legalSaving.set(false);
      if (!saved) {
        this.messageError.set(true);
        this.message.set('Could not save legal settings.');
        return;
      }
      this.legalSettings = { ...saved };
      this.messageError.set(false);
      this.message.set('Legal settings saved.');
    });
  }

  loadBookingConfigs(): void {
    const userId = String(this.selectedUserId || '').trim();
    if (!userId) {
      this.bookingConfigs.set([]);
      return;
    }
    this.agreementApi.getBookingConfigs(userId).subscribe((configs) => {
      this.bookingConfigs.set(configs);
    });
  }

  submitBookingConfig(): void {
    if (!this.selectedUserId) {
      this.messageError.set(true);
      this.message.set('Select a user first.');
      return;
    }
    if (!this.bookingForm.product_name.trim()) {
      this.messageError.set(true);
      this.message.set('Product name is required.');
      return;
    }
    if (!this.bookingForm.reservation_starts_at) {
      this.messageError.set(true);
      this.message.set('Reservation start date/time is required.');
      return;
    }

    this.bookingSaving.set(true);
    this.message.set('');
    this.messageError.set(false);

    const payload: AgentBookingAgreementConfigInput = {
      user_id: this.selectedUserId,
      product_name: this.bookingForm.product_name.trim(),
      product_category: this.bookingForm.product_category.trim(),
      brand_model_variant: this.bookingForm.brand_model_variant.trim(),
      product_unique_id: this.bookingForm.product_unique_id.trim(),
      product_condition: this.bookingForm.product_condition.trim(),
      total_product_value_inr: this.bookingForm.total_product_value_inr,
      booking_amount_inr: this.bookingForm.booking_amount_inr,
      balance_amount_inr: this.bookingForm.balance_amount_inr,
      reservation_period_days: Math.max(1, this.bookingForm.reservation_period_days || 7),
      reservation_starts_at: new Date(this.bookingForm.reservation_starts_at).toISOString(),
      delivery_notes: this.bookingForm.delivery_notes.trim()
    };

    const finalize = (ok: boolean, successMessage: string, failMessage: string) => {
      this.bookingSaving.set(false);
      this.messageError.set(!ok);
      this.message.set(ok ? successMessage : failMessage);
      if (ok) {
        this.resetBookingForm();
        this.loadBookingConfigs();
      }
    };

    const editingId = this.editingBookingConfigId();
    if (editingId) {
      this.agreementApi.updateBookingConfig(editingId, payload).subscribe((updated) => {
        finalize(!!updated, 'Booking agreement draft updated.', 'Could not update booking draft.');
      });
      return;
    }

    this.agreementApi.createBookingConfig(payload).subscribe((created) => {
      finalize(!!created, 'Booking agreement draft created.', 'Could not create booking draft.');
    });
  }

  loadConfigForEdit(cfg: BookingAgreementConfig): void {
    this.editingBookingConfigId.set(cfg.id);
    this.selectedUserId = String(cfg.user_id);
    this.bookingForm = {
      product_name: cfg.product_name || '',
      product_category: cfg.product_category || '',
      brand_model_variant: cfg.brand_model_variant || '',
      product_unique_id: cfg.product_unique_id || '',
      product_condition: cfg.product_condition || '',
      total_product_value_inr: Number(cfg.total_product_value_inr || 0),
      booking_amount_inr: Number(cfg.booking_amount_inr || 0),
      balance_amount_inr: Number(cfg.balance_amount_inr || 0),
      reservation_period_days: Number(cfg.reservation_period_days || 7),
      reservation_starts_at: this.toInputDateTime(cfg.reservation_starts_at),
      delivery_notes: cfg.delivery_notes || ''
    };
  }

  publishConfig(configId: number): void {
    this.bookingSaving.set(true);
    this.agreementApi.publishBookingConfig(configId).subscribe((updated) => {
      this.bookingSaving.set(false);
      if (!updated) {
        this.messageError.set(true);
        this.message.set('Could not publish booking agreement.');
        return;
      }
      this.messageError.set(false);
      this.message.set('Booking agreement published.');
      this.loadBookingConfigs();
    });
  }

  cancelConfig(configId: number): void {
    this.bookingSaving.set(true);
    this.agreementApi.cancelBookingConfig(configId).subscribe((updated) => {
      this.bookingSaving.set(false);
      if (!updated) {
        this.messageError.set(true);
        this.message.set('Could not cancel booking agreement.');
        return;
      }
      this.messageError.set(false);
      this.message.set('Booking agreement cancelled.');
      this.loadBookingConfigs();
    });
  }

  resetUserAgreement2(): void {
    if (!this.selectedUserId) {
      this.messageError.set(true);
      this.message.set('Select a user first.');
      return;
    }
    this.bookingSaving.set(true);
    this.agreementApi.resetUserBookingAgreement(this.selectedUserId).subscribe((ok) => {
      this.bookingSaving.set(false);
      this.messageError.set(!ok);
      this.message.set(ok ? 'Agreement 2 reset for selected user.' : 'Could not reset Agreement 2 for selected user.');
      if (ok) {
        this.loadBookingConfigs();
      }
    });
  }

  resetBookingForm(): void {
    this.editingBookingConfigId.set(null);
    this.bookingForm = {
      product_name: '',
      product_category: '',
      brand_model_variant: '',
      product_unique_id: '',
      product_condition: '',
      total_product_value_inr: 0,
      booking_amount_inr: 7500,
      balance_amount_inr: 0,
      reservation_period_days: 7,
      reservation_starts_at: '',
      delivery_notes: ''
    };
  }

  formatDateTime(value?: string | null): string {
    if (!value) {
      return '-';
    }
    const dt = new Date(value);
    if (Number.isNaN(dt.getTime())) {
      return '-';
    }
    return dt.toLocaleString();
  }

  private toInputDateTime(value?: string | null): string {
    if (!value) {
      return '';
    }
    const dt = new Date(value);
    if (Number.isNaN(dt.getTime())) {
      return '';
    }
    const pad = (n: number) => String(n).padStart(2, '0');
    const yyyy = dt.getFullYear();
    const mm = pad(dt.getMonth() + 1);
    const dd = pad(dt.getDate());
    const hh = pad(dt.getHours());
    const mi = pad(dt.getMinutes());
    return `${yyyy}-${mm}-${dd}T${hh}:${mi}`;
  }
}
