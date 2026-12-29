import { Component } from '@angular/core';

/** An error with its way out. Announced by screen readers as soon as it appears. */
@Component({
  selector: 'app-notice',
  host: {
    role: 'alert',
    class:
      'flex flex-wrap items-center gap-x-4 gap-y-2 rounded-2xl border-2 border-alarm bg-milk px-4 py-3 font-medium text-alarm',
  },
  template: '<ng-content />',
})
export class Notice {}
