import { Component, Input } from '@angular/core';
import { RsvpStatus } from '../../../features/invitation/models/invitation.model';

@Component({
  selector: 'app-attendance-status',
  standalone: true,
  template: `<span class="status" [attr.data-status]="status"><span aria-hidden="true">{{ symbols[status] }}</span>{{ labels[status] }}</span>`,
  styleUrl: './attendance-status.component.scss',
})
export class AttendanceStatusComponent {
  @Input() status: RsvpStatus = 'pending';
  readonly labels: Record<RsvpStatus, string> = {
    accepted: 'Asistirá', pending: 'Sin confirmar', declined: 'No asistirá', partial: 'Confirmación parcial',
  };
  readonly symbols: Record<RsvpStatus, string> = {
    accepted: '✓', pending: '◷', declined: '×', partial: '◐',
  };
}
