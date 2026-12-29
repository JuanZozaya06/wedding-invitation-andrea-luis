import { inject, Injectable } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import {
  CommercialApiService,
  WeddingDetails,
} from '../../../core/http/commercial-api.service';
import {
  InvitationService,
  InvitationNotFoundError,
} from './invitation.service';
import {
  Invitation,
  Guest,
  GuestWish,
  RsvpDraft,
} from '../models/invitation.model';
import {
  buildRsvpDraft,
  createEmptyInvitation,
} from '../models/invitation-draft';
@Injectable()
export class InvitationState {
  private readonly document = inject(DOCUMENT);
  private readonly invitationService = inject(InvitationService);
  private loadVersion = 0;
  reset() {
    this.isLoadingInvitation = true;
    this.isOpen = false;
    this.answered.clear();
    this.rsvpSaving = false;
    this.missingInvitation = false;
    this.wedding = null;
    this.invitation = createEmptyInvitation();
    this.rsvp = buildRsvpDraft(this.invitation);
    this.guestWish = { message: '', song: '' };
    this.submitted = false;
    this.wishSubmitted = false;
    this.rsvpError = '';
    this.wishError = '';
  }
  destroy() {
    ++this.loadVersion;
  }
  readonly commercialApi = inject(CommercialApiService);


  wedding: WeddingDetails | null = null;
  get event() {
    return this.wedding?.events.find(e => e.kind === 'ceremony');
  }
  get day() {
    const date = this.event?.startsAt;
    return date ? new Intl.DateTimeFormat('sv-SE', { timeZone: this.wedding!.timezone }).format(new Date(date))
      : this.wedding?.settings?.copy?.['date'] || '2027-04-24';
  }
  get weddingDate() {
    return new Intl.DateTimeFormat('es', {dateStyle:'full', timeZone:'UTC'}).format(new Date(this.day));
  }
  get shortDate() {
    return this.day.split('-').reverse().join(' · ');
  }
  get isSingleInvitation() { return this.invitation.guests.length === 1; }
  get invitationSeatsCopy() {
    return this.isSingleInvitation ? 'Hemos reservado un lugar para ti.'
      : 'Hemos reservado ' + this.invitation.guests.length + ' lugares para ustedes.';
  }
  get rsvpBodyCopy() {
    return this.isSingleInvitation ? 'Podrás modificar tu respuesta con este mismo enlace.'
      : 'Podrán modificar su respuesta con este mismo enlace.';
  }
  missingInvitation = false;

  notFoundTitle = 'Bienvenidos a nuestra boda';

  notFoundMessage =
    'Para ver la invitaci\u00f3n necesitamos el c\u00f3digo que les enviamos.';

  invitationAccessCode = '';

  invitation: Invitation = createEmptyInvitation('');


  readonly ceremony = {time:'', name:'', address:''};
  readonly party = {time:'', name:'', address:''};
  answered = new Set<string>();
  get complete() {
    return this.rsvp.guests.length > 0 && this.rsvp.guests.every(g => this.answered.has(g.id));
  }
  answer(guest: Guest, value: boolean) {
    this.answered.add(guest.id);
    guest.attending = value;
    this.submitted = false;
  }
  isOpen = false;

  submitted = false;

  wishSubmitted = false;

  isLoadingInvitation = true;

  invitationError = '';

  rsvp: RsvpDraft = buildRsvpDraft(this.invitation);

  guestWish: GuestWish = {
    message: '',
    song: '',
  };

  rsvpSaving = false;

  wishSaving = false;

  rsvpError = '';

  wishError = '';

  async submitRsvp(): Promise<void> {
    if (this.rsvpSaving || !this.complete) return;
    const version = this.loadVersion;
    this.rsvpSaving = true;
    this.rsvpError = '';
    this.submitted = false;
    try {
      await this.invitationService.saveRsvp(this.invitation.token, this.rsvp);
      if (version !== this.loadVersion) return;
      this.submitted = true;
      this.rsvp.status = this.rsvp.guests.every(g => g.attending) ? 'accepted'
        : this.rsvp.guests.some(g => g.attending) ? 'partial' : 'declined';
    } catch (error) {
      if (version !== this.loadVersion) return;
      this.rsvpError =
        error instanceof Error
          ? error.message
          : 'No pudimos guardar la respuesta.';
    } finally {
      if (version === this.loadVersion) this.rsvpSaving = false;
    }
  }

  async submitWish(): Promise<void> {
    if (this.wishSaving) return;
    this.wishSaving = true;
    this.wishError = '';
    this.wishSubmitted = false;
    try {
      await this.invitationService.saveGuestWish(
        this.invitation.token,
        this.guestWish,
      );
      this.wishSubmitted = true;
    } catch (error) {
      this.wishError =
        error instanceof Error
          ? error.message
          : 'No pudimos guardar el detalle.';
    } finally {
      this.wishSaving = false;
    }
  }

  private applyWedding(wedding: WeddingDetails): void {
    this.wedding = wedding;
    this.document.title = wedding.partnerOne + ' y ' + wedding.partnerTwo;
    for (const [kind, card] of [
      ['ceremony', this.ceremony],
      ['celebration', this.party],
    ] as const) {
      const event = wedding.events.find((e) => e.kind === kind);
      if (!event) {
        card.name = '';
        card.address = '';
        card.time = '';
        continue;
      }
      card.name = event.venue || event.name;
      card.address = event.address;
      card.time = event.startsAt
        ? new Intl.DateTimeFormat('en-US', {
            hour: 'numeric',
            minute: '2-digit',
            hour12: true,
            timeZone: wedding.timezone || 'America/Caracas',
          })
            .format(new Date(event.startsAt))
            .replace(/\s+/g, ' ')
            .toLowerCase()
        : '';
    }
  }

  private applyInvitationNotFoundState(token: string): void {
    this.missingInvitation = true;
    this.notFoundTitle = 'No encontramos ese c\u00f3digo';
    this.notFoundMessage = `Revisa el c\u00f3digo que les enviamos o pídenos ayuda.`;
    this.invitationAccessCode = token;
  }
  async loadInvitation(token: string): Promise<void> {
    const version = ++this.loadVersion;
    this.reset();

    try {
      const invitation =
        await this.invitationService.getInvitationByToken(token);
      const wedding = await this.commercialApi.publicWedding(token);
      if (version !== this.loadVersion) return;
      this.invitation = invitation;
      this.applyWedding(wedding);
      if (invitation.rsvpStatus !== 'pending') {
        this.answered = new Set(invitation.guests.map(g => g.id));
      }
      this.rsvp = buildRsvpDraft(this.invitation);
      this.guestWish = {
        message: this.invitation.message,
        song: this.invitation.song,
      };
    } catch (error) {
      if (version !== this.loadVersion) return;
      if (error instanceof InvitationNotFoundError) {
        this.applyInvitationNotFoundState(token);
        return;
      }

      this.missingInvitation = true;
      this.notFoundTitle = 'No pudimos cargar la invitación';
      this.notFoundMessage =
        error instanceof Error
          ? error.message
          : 'Intenta nuevamente en unos segundos.';
      this.invitationAccessCode = token;
    } finally {
      if (version === this.loadVersion) this.isLoadingInvitation = false;
    }
  }
}
