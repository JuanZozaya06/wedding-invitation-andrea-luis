import { Component, DestroyRef, inject, NgZone, OnDestroy, OnInit, signal } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { InvitationService } from './services/invitation.service';
import { InvitationState } from './services/invitation.state';
import { NotFoundComponent } from '../not-found/not-found.component';

@Component({
  selector: 'app-invitation-page',
  standalone: true,
  imports: [NotFoundComponent, FormsModule],
  providers: [InvitationState],
  templateUrl: './invitation-page.component.html',
  styleUrls: ['./styles/base.scss', './styles/invitation.scss'],
})
export class InvitationPageComponent implements OnInit, OnDestroy {
  readonly vm = inject(InvitationState);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private readonly document = inject(DOCUMENT);
  private readonly invitationService = inject(InvitationService);
  private readonly previousTitle = this.document.title;
  private readonly zone = inject(NgZone);
  private timer?: number;
  private transition?: number;
  readonly remaining = signal<string[]>([]);
  readonly units = ['Días', 'Horas', 'Minutos', 'Segundos'];
  readonly gifts = ['Zelle', 'Mercantil Panamá', 'Facebank'];
  readonly colors = [
    ['Blanco / Marfil', 'linear-gradient(90deg,white 50%,#fff6dc 50%)'],
    ['Beige','#c8b6a4'], ['Café','#67452f'], ['Burgundy','#5e222a'], ['Pistacho','#c2c995']
  ];

  ngOnInit() {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      this.stop();
      void this.vm.loadInvitation(params.get('token') ?? '');
    });
  }

  private stop() {
    window.clearInterval(this.timer);
    window.clearTimeout(this.transition);
    this.remaining.set([]);
  }

  ngOnDestroy() {
    this.stop();
    this.vm.destroy();
    this.document.title = this.previousTitle;
  }

  openInvitation() {
    if (this.vm.isOpen) return this.go('bienvenida');
    this.vm.isOpen = true;
    void this.invitationService.markInvitationOpened(this.vm.invitation.token).catch(() => {});
    // Until the ceremony time is confirmed, count down to the day in Caracas.
    const target = Date.parse(this.vm.event?.startsAt || this.vm.day + 'T00:00:00-04:00');
    const tick = () => {
      const s = Math.floor((target - Date.now()) / 1000);
      this.remaining.set(s > 0 ? [s / 86400, s / 3600 % 24, s / 60 % 60, s % 60]
        .map(n => String(Math.floor(n)).padStart(2, '0')) : []);
      if (s <= 0) window.clearInterval(this.timer);
    };
    tick();
    this.zone.runOutsideAngular(() => {
      if (this.remaining().length) this.timer = window.setInterval(tick, 1000);
      this.transition = window.setTimeout(() => this.go('bienvenida'),
        matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1500);
    });
  }

  go(id: string) {
    window.clearTimeout(this.transition);
    this.document.getElementById(id)?.scrollIntoView({behavior:
      matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
  }

  saveDate() {
    const stamp = (d: Date) => d.toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    const data = ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//LA Boda//ES','BEGIN:VEVENT',
      'UID:andrea-y-luis-2027@labodadelsiglo.app','DTSTAMP:' + stamp(new Date()),
      'DTSTART;VALUE=DATE:' + this.vm.day.replaceAll('-', ''),
      'SUMMARY:Boda de Andrea y Luis','LOCATION:Casa Samambaya',
      'END:VEVENT','END:VCALENDAR',''].join('\r\n');
    const link = this.document.createElement('a');
    link.href = URL.createObjectURL(new Blob([data], {type:'text/calendar;charset=utf-8'}));
    link.download = 'boda-andrea-luis.ics';
    link.click();
    window.setTimeout(() => URL.revokeObjectURL(link.href), 5000);
  }
}
