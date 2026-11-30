import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

let nextLogoUid = 0;

@Component({
  selector: 'app-brand-logo',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="gs-brand" [class.gs-brand-dark]="variant() === 'dark'">
      <svg
        class="gs-brand-mark"
        [attr.width]="size()"
        [attr.height]="size()"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="Green Sync Logo"
      >
        <defs>
          <linearGradient
            [attr.id]="ringId"
            x1="10"
            y1="8"
            x2="54"
            y2="56"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stop-color="#10B981" />
            <stop offset="50%" stop-color="#059669" />
            <stop offset="100%" stop-color="#0F766E" />
          </linearGradient>
          <linearGradient
            [attr.id]="leafId"
            x1="28"
            y1="12"
            x2="54"
            y2="34"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stop-color="#6EE7B7" />
            <stop offset="55%" stop-color="#10B981" />
            <stop offset="100%" stop-color="#047857" />
          </linearGradient>
          <linearGradient
            [attr.id]="innerId"
            x1="16"
            y1="22"
            x2="44"
            y2="48"
            gradientUnits="userSpaceOnUse"
          >
            <stop offset="0%" stop-color="#D1FAE5" />
            <stop offset="100%" stop-color="#ECFDF5" stop-opacity="0.2" />
          </linearGradient>
        </defs>
        <circle cx="32" cy="34" r="22" [attr.fill]="innerFill()" />
        <path
          d="M49.5 34C49.5 43.66 41.66 51.5 32 51.5C22.34 51.5 14.5 43.66 14.5 34C14.5 24.34 22.34 16.5 32 16.5C35.2 16.5 38.2 17.35 40.8 18.85"
          [attr.stroke]="ringStroke()"
          stroke-width="6.5"
          stroke-linecap="round"
        />
        <path
          d="M33 34H49.5"
          [attr.stroke]="ringStroke()"
          stroke-width="6.5"
          stroke-linecap="round"
        />
        <path
          d="M55 9C43 9.5 34.5 16.2 33.5 27.5C44.8 26.8 54.2 19.8 55 9Z"
          [attr.fill]="leafFill()"
        />
        <path
          d="M35.5 25.5C39.8 21.5 44.5 17.8 49.5 14.5"
          stroke="white"
          stroke-opacity="0.85"
          stroke-width="2"
          stroke-linecap="round"
        />
      </svg>

      @if (showText()) {
        <span class="gs-brand-wordmark">
          <span class="gs-brand-title" [style.font-size.px]="textSize()">
            Green<span class="gs-brand-accent">Sync</span>
          </span>
          @if (caption()) {
            <span class="gs-brand-caption">{{ caption() }}</span>
          }
        </span>
      }
    </span>
  `,
  styles: [
    `
      :host {
        display: inline-flex;
        align-items: center;
        flex-shrink: 0;
        line-height: 1;
      }
      .gs-brand {
        display: inline-flex;
        align-items: center;
        gap: 10px;
      }
      .gs-brand-mark {
        display: block;
        flex-shrink: 0;
      }
      .gs-brand-wordmark {
        display: flex;
        flex-direction: column;
        gap: 2px;
      }
      .gs-brand-title {
        font-family: var(--font-sans, 'IBM Plex Sans Thai', sans-serif);
        font-weight: 800;
        letter-spacing: -0.025em;
        color: var(--color-text-main, #0f172a);
        line-height: 1.1;
      }
      .gs-brand-accent {
        color: var(--color-primary, #059669);
      }
      .gs-brand-caption {
        font-size: 0.65rem;
        font-weight: 700;
        letter-spacing: 0.08em;
        text-transform: uppercase;
        color: var(--color-primary, #059669);
      }
      .gs-brand-dark .gs-brand-title {
        color: #ffffff;
      }
      .gs-brand-dark .gs-brand-accent,
      .gs-brand-dark .gs-brand-caption {
        color: #6ee7b7;
      }
    `,
  ],
})
export class BrandLogoComponent {
  readonly size = input<number>(36);
  readonly showText = input<boolean>(false);
  readonly caption = input<string>('');
  readonly variant = input<'light' | 'dark'>('light');

  private readonly uid = ++nextLogoUid;
  protected readonly ringId = `gs-ring-${this.uid}`;
  protected readonly leafId = `gs-leaf-${this.uid}`;
  protected readonly innerId = `gs-inner-${this.uid}`;

  protected readonly ringStroke = computed(() => `url(#${this.ringId})`);
  protected readonly leafFill = computed(() => `url(#${this.leafId})`);
  protected readonly innerFill = computed(() => `url(#${this.innerId})`);
  protected readonly textSize = computed(() => Math.max(15, Math.round(this.size() * 0.48)));
}
