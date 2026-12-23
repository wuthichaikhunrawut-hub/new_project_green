import { ApplicationConfig, provideZonelessChangeDetection } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeTh from '@angular/common/locales/th';
import { provideRouter, withInMemoryScrolling, withViewTransitions } from '@angular/router';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';

import { routes } from './app.routes';
import { errorInterceptor } from './core/interceptors/error.interceptor';
import { jwtInterceptor } from './core/interceptors/jwt.interceptor';
import { apiInterceptor } from './core/interceptors/api.interceptor';

// Thai locale data for DatePipe & co. ({{ x | date : ... : 'th' }}). Without it the pipe throws
// NG0701 "Missing locale data" and the rest of that view stops rendering. Registered here, at
// module load, because both main.ts (browser) and app.config.server.ts (SSR) import this file.
// 'th-TH' resolves to this same data (Angular falls back from 'th-th' to 'th').
registerLocaleData(localeTh);

export const appConfig: ApplicationConfig = {
  providers: [
    provideZonelessChangeDetection(),
    provideAnimations(),
    provideRouter(
      routes,
      withViewTransitions(),
      withInMemoryScrolling({
        anchorScrolling: 'enabled',
        scrollPositionRestoration: 'enabled',
      }),
    ),
    provideHttpClient(
      withFetch(),
      withInterceptors([apiInterceptor, jwtInterceptor, errorInterceptor]),
    ),
  ],
};
