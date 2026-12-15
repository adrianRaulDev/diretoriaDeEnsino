import { Component, HostListener, input, output, signal } from '@angular/core';
import { CommonModule } from '@angular/common';

export interface ActionMenuItem {
  id: string;
  label: string;
  tone?: 'default' | 'primary' | 'success' | 'warning' | 'danger';
  dividerBefore?: boolean;
  disabled?: boolean;
}

@Component({
  selector: 'app-action-menu',
  standalone: true,
  imports: [CommonModule],
  template: `
    <div class="action-menu-root">
      <button
        type="button"
        [class]="variant() === 'primary' ? 'btn-primary action-menu-trigger action-menu-trigger-primary' : 'btn-xs btn-ghost action-menu-trigger'"
        [class.is-open]="open()"
        [disabled]="disabled() || items().length === 0"
        (click)="toggle($event)"
        [attr.aria-expanded]="open()"
        aria-haspopup="menu"
      >
        <span>{{ label() }}</span>
        <svg viewBox="0 0 20 20" class="chevron-ico" aria-hidden="true">
          <path d="M5.23 7.21a.75.75 0 0 1 1.06.02L10 11.168l3.71-3.938a.75.75 0 1 1 1.08 1.04l-4.25 4.5a.75.75 0 0 1-1.08 0l-4.25-4.5a.75.75 0 0 1 .02-1.06z"/>
        </svg>
      </button>

      @if (open()) {
        <div class="action-menu-backdrop" (click)="close()"></div>
        <div
          class="action-menu-panel"
          role="menu"
          [style.top.px]="menuTop()"
          [style.left.px]="menuLeft()"
          (click)="$event.stopPropagation()"
        >
          @for (item of items(); track item.id) {
            @if (item.dividerBefore) {
              <div class="action-menu-divider" role="separator"></div>
            }
            <button
              type="button"
              role="menuitem"
              class="action-menu-item"
              [attr.data-tone]="item.tone || 'default'"
              [disabled]="!!item.disabled"
              (click)="selectItem(item)"
            >
              {{ item.label }}
            </button>
          }
        </div>
      }
    </div>
  `
})
export class ActionMenuComponent {
  items = input.required<ActionMenuItem[]>();
  label = input<string>('Ações');
  variant = input<'compact' | 'primary'>('compact');
  disabled = input<boolean>(false);
  action = output<string>();

  open = signal(false);
  menuTop = signal(0);
  menuLeft = signal(0);

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.open()) this.open.set(false);
  }

  @HostListener('window:resize')
  @HostListener('window:scroll')
  onViewportChange(): void {
    if (this.open()) this.open.set(false);
  }

  toggle(event: MouseEvent): void {
    event.stopPropagation();
    if (this.disabled() || this.items().length === 0) return;

    if (this.open()) {
      this.open.set(false);
      return;
    }

    const trigger = event.currentTarget as HTMLElement;
    const rect = trigger.getBoundingClientRect();
    const menuWidth = 224;
    const dividers = this.items().filter((i) => i.dividerBefore).length;
    const estimatedHeight = Math.min(360, this.items().length * 38 + dividers * 9 + 16);
    const spaceBelow = window.innerHeight - rect.bottom;

    const top =
      spaceBelow >= estimatedHeight + 12
        ? rect.bottom + 6
        : Math.max(12, rect.top - estimatedHeight - 6);
    const left = Math.max(
      12,
      Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 12)
    );

    this.menuTop.set(top);
    this.menuLeft.set(left);
    this.open.set(true);
  }

  close(): void {
    this.open.set(false);
  }

  selectItem(item: ActionMenuItem): void {
    if (item.disabled) return;
    this.open.set(false);
    this.action.emit(item.id);
  }
}
